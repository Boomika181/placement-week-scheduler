/**
 * Validation and Schedule Quality Metrics contracts
 */

import { Interview, Disruption, ScheduleChange } from './domain';

export interface ConstraintViolation {
  code:
    | 'STUDENT_OVERLAP'
    | 'ROOM_OVERLAP'
    | 'PANEL_OVERLAP'
    | 'OPERATING_WINDOW_BREACH'
    | 'PLACEMENT_DAY_MISMATCH'
    | 'CGPA_INELIGIBLE'
    | 'SHORTLIST_MISSING'
    | 'INACTIVE_PANEL'
    | 'UNAVAILABLE_ROOM'
    | 'WITHDRAWN_STUDENT_SCHEDULED'
    | 'COMPLETED_INTERVIEW_MUTATED';
  message: string;
  interviewId?: string;
  entityId?: string;
  details?: Record<string, unknown>;
}

export interface ScheduleValidationResult {
  isValid: boolean;
  totalViolations: number;
  violations: ConstraintViolation[];
  validationTimestamp: string | Date;
}

export interface ScheduleQualityMetrics {
  totalShortlistedSlots: number;
  totalScheduledInterviews: number;
  totalUnscheduledInterviews: number;
  schedulingFulfillmentRate: number; // 0.0 - 1.0 (e.g. 0.94 = 94%)
  roomUtilizationRate: number; // percentage of room capacity used
  panelUtilizationRate: number; // percentage of panel working time used
  studentConflictRate: number; // 0.0 for valid feasible schedule
  averageInterviewsPerStudent: number;
  dayWiseDistribution: {
    day: number;
    scheduledCount: number;
    roomOccupancyRate: number;
    panelOccupancyRate: number;
  }[];
}

export interface ReplanDiffMetrics {
  totalInterviewsBefore: number;
  totalInterviewsAfter: number;
  unaffectedCount: number;
  timeShiftedCount: number;
  roomReassignedCount: number;
  panelReassignedCount: number;
  cancelledCount: number;
  stabilityIndex: number; // higher = better minimal disruption preserved
  changes: ScheduleChange[];
}

export interface IScheduleValidator {
  validate(schedule: Interview[]): Promise<ScheduleValidationResult>;
}

export interface IMetricsCalculator {
  calculateScheduleMetrics(schedule: Interview[]): Promise<ScheduleQualityMetrics>;
  calculateReplanDiff(before: Interview[], after: Interview[], changes: ScheduleChange[]): Promise<ReplanDiffMetrics>;
}
