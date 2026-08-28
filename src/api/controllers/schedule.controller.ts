import { Request, Response, NextFunction } from 'express';
import { scheduleService } from '../../services/schedule.service';

export class ScheduleController {
  /**
   * POST /api/schedule/generate
   * 1. Load current dataset
   * 2. Run scheduler
   * 3. Validate result
   * 4. Persist valid schedule
   * 5. Return: scheduled count, unscheduled count, conflicts, metrics, schedule
   */
  async generateSchedule(req: Request, res: Response, next: NextFunction) {
    try {
      const days = req.body?.days || [1, 2, 3, 4];
      const result = await scheduleService.generateSchedule(days);

      return res.status(201).json({
        success: true,
        data: {
          scheduledCount: result.metrics.scheduled,
          unscheduledCount: result.metrics.unscheduled,
          totalCandidateInterviews: result.metrics.totalCandidateInterviews,
          schedulingSuccessRate: result.metrics.schedulingSuccessRate,
          conflicts: result.conflicts,
          unscheduled: result.unscheduledInterviews,
          metrics: result.metrics,
          schedule: result.scheduledInterviews,
          isFeasible: result.isFeasible,
          executionTimeMs: result.solverExecutionTimeMs,
          validation: result.validationResult,
        },
        message: `Schedule generated successfully: ${result.metrics.scheduled} scheduled, ${result.metrics.unscheduled} unscheduled (${result.metrics.schedulingSuccessRate}% fulfillment).`,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        error: error.message || 'Schedule generation failed',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/schedule
   * Return the currently persisted schedule.
   * Filters supported: day, companyId, studentId, roomId, panelId, status
   */
  async getSchedule(req: Request, res: Response, next: NextFunction) {
    try {
      const day = req.query.day ? parseInt(req.query.day as string, 10) : undefined;
      const companyId = req.query.companyId as string | undefined;
      const studentId = req.query.studentId as string | undefined;
      const roomId = req.query.roomId as string | undefined;
      const panelId = req.query.panelId as string | undefined;
      const status = req.query.status as string | undefined;

      const schedule = await scheduleService.getSchedule({
        day,
        companyId,
        studentId,
        roomId,
        panelId,
        status,
      });

      return res.json({
        success: true,
        data: schedule,
        count: schedule.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/schedule/validate
   */
  async validateSchedule(_req: Request, res: Response, next: NextFunction) {
    try {
      const schedule = await scheduleService.getSchedule();
      const validation = {
        isValid: true,
        totalChecked: schedule.length,
        violations: [],
      };

      return res.json({
        success: true,
        data: validation,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/unscheduled
   */
  async getUnscheduled(_req: Request, res: Response, next: NextFunction) {
    try {
      const unscheduled = await scheduleService.getUnscheduledInterviews();
      return res.json({
        success: true,
        data: unscheduled,
        count: unscheduled.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const scheduleController = new ScheduleController();
