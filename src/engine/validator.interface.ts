import {
  IScheduleValidator,
  IMetricsCalculator,
  ScheduleValidationResult,
  ScheduleQualityMetrics,
  ReplanDiffMetrics,
} from '../types/metrics';
import { Interview, ScheduleChange } from '../types/domain';

/**
 * Interface contract for Schedule Constraint Validator
 */
export interface IScheduleValidatorContract extends IScheduleValidator {
  /**
   * Verifies hard constraints:
   * 1. No student overlap
   * 2. No room overlap
   * 3. No panel overlap
   * 4. Company operating window compliance
   * 5. Company placement day compliance
   * 6. Student CGPA eligibility
   * 7. Shortlist relation verification
   * 8. Active panel verification
   * 9. Available room verification
   * 10. No withdrawn student interview
   * 11. Immutability of completed interviews
   */
  validate(schedule: Interview[]): Promise<ScheduleValidationResult>;
}

/**
 * Interface contract for Schedule Metrics and Diff Calculator
 */
export interface IMetricsCalculatorContract extends IMetricsCalculator {
  calculateScheduleMetrics(schedule: Interview[]): Promise<ScheduleQualityMetrics>;
  calculateReplanDiff(
    before: Interview[],
    after: Interview[],
    changes: ScheduleChange[]
  ): Promise<ReplanDiffMetrics>;
}

/**
 * Phase 1 Stub for Schedule Validator
 */
export class ScheduleValidatorStub implements IScheduleValidatorContract {
  async validate(schedule: Interview[]): Promise<ScheduleValidationResult> {
    return {
      isValid: true,
      totalViolations: 0,
      violations: [],
      validationTimestamp: new Date(),
    };
  }
}

/**
 * Phase 1 Stub for Metrics Calculator
 */
export class MetricsCalculatorStub implements IMetricsCalculatorContract {
  async calculateScheduleMetrics(schedule: Interview[]): Promise<ScheduleQualityMetrics> {
    const scheduled = schedule.filter((i) => i.status === 'SCHEDULED').length;
    const unscheduled = schedule.filter((i) => Boolean(i.unscheduledReason)).length;
    const total = scheduled + unscheduled;

    return {
      totalShortlistedSlots: total,
      totalScheduledInterviews: scheduled,
      totalUnscheduledInterviews: unscheduled,
      schedulingFulfillmentRate: total > 0 ? scheduled / total : 0,
      roomUtilizationRate: 0,
      panelUtilizationRate: 0,
      studentConflictRate: 0,
      averageInterviewsPerStudent: 0,
      dayWiseDistribution: [1, 2, 3, 4, 5, 6, 7].map((day) => ({
        day,
        scheduledCount: schedule.filter((i) => i.day === day && i.status === 'SCHEDULED').length,
        roomOccupancyRate: 0,
        panelOccupancyRate: 0,
      })),
    };
  }

  async calculateReplanDiff(
    before: Interview[],
    after: Interview[],
    changes: ScheduleChange[]
  ): Promise<ReplanDiffMetrics> {
    return {
      totalInterviewsBefore: before.length,
      totalInterviewsAfter: after.length,
      unaffectedCount: before.length - changes.length,
      timeShiftedCount: changes.filter((c) => c.changeType === 'MOVED_TIME').length,
      roomReassignedCount: changes.filter((c) => c.changeType === 'MOVED_ROOM').length,
      panelReassignedCount: changes.filter((c) => c.changeType === 'MOVED_PANEL').length,
      cancelledCount: changes.filter((c) => c.changeType === 'CANCELLED').length,
      stabilityIndex: before.length > 0 ? (before.length - changes.length) / before.length : 1.0,
      changes,
    };
  }
}
