/**
 * Replan Service
 * Orchestrates incremental replanning, pre-freeze of completed & unaffected interviews,
 * validation, and transactional persistence with audit diffs.
 */

import { IPlacementRepository, placementRepository } from '../db/repository';
import { IReplanningEngineContract } from '../engine/replanner.interface';
import { ReplanningEngine } from '../engine/replanner';
import { IScheduleValidatorContract } from '../engine/validator.interface';
import { ScheduleValidator } from '../engine/validator';
import { DisruptionStatus, InterviewStatus, ReplanEvent } from '../types/domain';
import { ReplanningResult } from '../types/engine';

export class ReplanService {
  constructor(
    private repository: IPlacementRepository = placementRepository,
    private replanningEngine: IReplanningEngineContract = new ReplanningEngine(),
    private validator: IScheduleValidatorContract = new ScheduleValidator()
  ) {}

  /**
   * Executes replanning transactionally
   */
  async executeReplan(options: {
    disruptionId?: string;
    freezeCompleted?: boolean;
    preserveTimeSlots?: boolean;
  } = {}): Promise<ReplanningResult> {
    const currentSchedule = await this.repository.getInterviews();
    const disruptions = await this.repository.getDisruptions({ status: DisruptionStatus.PENDING });
    const companies = await this.repository.getCompanies();
    const students = await this.repository.getStudents();
    const panels = await this.repository.getPanels();
    const rooms = await this.repository.getRooms();

    if (currentSchedule.length === 0) {
      throw new Error('Cannot replan: No active schedule found in database.');
    }

    // 1 & 2. Past and Completed interviews must be immutable
    const now = new Date();
    // Buffer of 15 minutes for current interviews
    const cutoff = new Date(now.getTime() + 15 * 60000);

    const frozenIds = currentSchedule
      .filter((i) => i.status === InterviewStatus.COMPLETED || new Date(i.startTime) < cutoff)
      .map((i) => i.id);

    // Call isolated replanning engine
    const replanResult = await this.replanningEngine.replan({
      currentSchedule,
      disruptions,
      companies,
      students,
      panels,
      rooms,
      frozenInterviewIds: frozenIds,
    });

    // 14. Validate before persistence
    const validation = await this.validator.validate(replanResult.updatedSchedule);
    if (!validation.isValid) {
      throw new Error(
        `Replanned schedule failed validation: ${validation.violations.map((v) => v.message).join('; ')}`
      );
    }

    // 15. Transactional persistence
    const activeWeek = await this.repository.getActiveWeek();
    const weekId = activeWeek?.id || null;

    await this.repository.saveReplanTransaction(
      {
        weekId,
        type: replanResult.replanEvent.type,
        description: replanResult.replanEvent.description,
        disruptionId: options.disruptionId || null,
        timestamp: new Date(),
        executionTimeMs: replanResult.replanEvent.executionTimeMs,
        affectedInterviewsCount: replanResult.replanEvent.affectedInterviewsCount,
        frozenInterviewsCount: replanResult.replanEvent.frozenInterviewsCount,
        rescheduledCount: replanResult.replanEvent.rescheduledCount,
        cancelledCount: replanResult.replanEvent.cancelledCount,
        validated: true,
        validationErrors: null,
      },
      replanResult.scheduleChanges.map((c) => ({
        interviewId: c.interviewId,
        changeType: c.changeType,
        beforeState: c.beforeState,
        afterState: c.afterState,
        reason: c.reason,
      })),
      replanResult.updatedSchedule
    );

    // Mark pending disruption as applied if applicable
    if (options.disruptionId) {
      await this.repository.updateDisruptionStatus(options.disruptionId, DisruptionStatus.APPLIED);
    }

    return replanResult;
  }

  async getReplanHistory(): Promise<ReplanEvent[]> {
    return this.repository.getReplanEvents();
  }
}

export const replanService = new ReplanService();
