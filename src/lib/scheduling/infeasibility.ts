/**
 * Infeasibility Analysis and Tracker for Placement Week Scheduling Engine
 * Explains and audits exactly why an interview could not be scheduled.
 */

import {
  SchedulingStudent,
  SchedulingCompany,
  UnscheduledInterview,
  ConstraintResult,
  AttemptedSlotAudit,
} from './types';

export interface InfeasibilityRecordParams {
  student: SchedulingStudent;
  company: SchedulingCompany;
  attemptedSlots: number;
  failedConstraintResults: ConstraintResult[];
  primaryReason?: string;
  slotAudits?: AttemptedSlotAudit[];
}

export interface InfeasibilitySummary {
  totalUnscheduled: number;
  cgpaFailures: number;
  withdrawnFailures: number;
  panelExhaustionFailures: number;
  roomExhaustionFailures: number;
  studentOverlapFailures: number;
  operatingWindowFailures: number;
  primaryBottlenecks: Record<string, number>;
}

export class InfeasibilityTracker {
  private unscheduledList: UnscheduledInterview[] = [];

  /**
   * Records an interview that could not be placed due to constraint violations or resource exhaustion.
   */
  recordInfeasibility(params: InfeasibilityRecordParams): UnscheduledInterview {
    const {
      student,
      company,
      attemptedSlots,
      failedConstraintResults,
      primaryReason,
      slotAudits,
    } = params;

    // Collect distinct failed constraint types and messages
    const distinctReasons = Array.from(
      new Set(
        failedConstraintResults
          .map((c) => c.reason || c.constraintType)
          .filter(Boolean)
      )
    );

    const isWithdrawn = student.status === 'WITHDRAWN';
    const isCgpaViolated = student.cgpa < company.cgpaCutoff;
    const hasPanelOverlap = failedConstraintResults.some((r) => r.constraintType === 'PANEL_OVERLAP');
    const hasRoomOverlap = failedConstraintResults.some((r) => r.constraintType === 'ROOM_OVERLAP');
    const hasStudentOverlap = failedConstraintResults.some((r) => r.constraintType === 'STUDENT_OVERLAP');
    const hasPanelInactive = failedConstraintResults.some(
      (r) => r.constraintType === 'PANEL_INACTIVE' || r.constraintType === 'INACTIVE_PANEL' || r.constraintType === 'NO_ACTIVE_PANELS'
    );
    const hasRoomUnavailable = failedConstraintResults.some(
      (r) => r.constraintType === 'ROOM_UNAVAILABLE' || r.constraintType === 'UNAVAILABLE_ROOM' || r.constraintType === 'NO_AVAILABLE_ROOMS'
    );
    const hasWindowViolation = failedConstraintResults.some(
      (r) => r.constraintType === 'COMPANY_WINDOW_VIOLATION' || r.constraintType === 'OPERATING_WINDOW_EMPTY'
    );

    // Determine primary blocking constraint & bottleneck
    let primaryBlocking = 'RESOURCE_CONTENTION';
    let primaryBottleneck = 'PANEL_CAPACITY';
    const secondaryBottlenecks: string[] = [];

    if (isWithdrawn) {
      primaryBlocking = 'WITHDRAWN_STUDENT';
      primaryBottleneck = 'STUDENT_WITHDRAWAL';
    } else if (isCgpaViolated) {
      primaryBlocking = 'CGPA_CUTOFF';
      primaryBottleneck = 'ACADEMIC_CRITERIA';
    } else if (hasPanelInactive) {
      primaryBlocking = 'INACTIVE_PANEL';
      primaryBottleneck = 'PANEL_UNAVAILABLE';
    } else if (hasRoomUnavailable) {
      primaryBlocking = 'UNAVAILABLE_ROOM';
      primaryBottleneck = 'VENUE_ROOM_UNAVAILABLE';
    } else if (hasWindowViolation || attemptedSlots === 0) {
      primaryBlocking = 'COMPANY_WINDOW';
      primaryBottleneck = 'OPERATING_HOURS_EXHAUSTION';
    } else if (hasStudentOverlap && !hasPanelOverlap && !hasRoomOverlap) {
      primaryBlocking = 'STUDENT_OVERLAP';
      primaryBottleneck = 'STUDENT_SCHEDULE_CONTENTION';
    } else if (hasPanelOverlap && !hasRoomOverlap) {
      primaryBlocking = 'PANEL_OVERLAP';
      primaryBottleneck = 'PANEL_CAPACITY';
    } else if (hasRoomOverlap && !hasPanelOverlap) {
      primaryBlocking = 'ROOM_OVERLAP';
      primaryBottleneck = 'ROOM_CAPACITY';
    } else if (hasPanelOverlap && hasRoomOverlap) {
      primaryBlocking = 'CONCURRENT_RESOURCE_EXHAUSTION';
      primaryBottleneck = 'PANEL_AND_ROOM_CAPACITY';
      secondaryBottlenecks.push('ROOM_CONGESTION', 'PANEL_CONGESTION');
    }

    // Compose user-facing clear reason summary
    let reasonSummary = primaryReason || '';
    if (!reasonSummary) {
      if (isWithdrawn) {
        reasonSummary = `Student is marked WITHDRAWN from placement activities (${student.name})`;
      } else if (isCgpaViolated) {
        reasonSummary = `Student CGPA ${student.cgpa.toFixed(2)} is below ${company.name} required cutoff ${company.cgpaCutoff.toFixed(2)}`;
      } else if (attemptedSlots === 0) {
        reasonSummary = `No valid interview time slots could fit within ${company.name} operating window (${company.startTime}-${company.endTime}) for ${company.interviewDuration}m slots.`;
      } else if (hasPanelInactive) {
        reasonSummary = `All interview panels configured for ${company.name} are inactive or unassigned.`;
      } else if (hasRoomUnavailable) {
        reasonSummary = `All interview rooms in the venue are marked unavailable.`;
      } else if (hasStudentOverlap && !hasPanelOverlap) {
        reasonSummary = `Student ${student.name} has overlapping interviews with higher-priority shortlists on Day ${company.day}.`;
      } else if (hasPanelOverlap && !hasRoomOverlap) {
        reasonSummary = `Company ${company.name} panels are fully booked across all ${attemptedSlots} candidate intervals on Day ${company.day}.`;
      } else if (hasRoomOverlap && !hasPanelOverlap) {
        reasonSummary = `Venue rooms were fully occupied during all ${attemptedSlots} candidate intervals on Day ${company.day}.`;
      } else {
        reasonSummary = `Resource contention across ${attemptedSlots} attempted candidate slots on Day ${company.day}.`;
      }
    }

    const record: UnscheduledInterview = {
      studentId: student.id,
      studentName: student.name,
      studentRoll: student.collegeId,
      companyId: company.id,
      companyName: company.name,
      day: company.day,
      duration: company.interviewDuration,
      reason: reasonSummary,
      failedConstraints: distinctReasons,
      attemptedSlots,
      cgpa: student.cgpa,
      companyCutoff: company.cgpaCutoff,
      operatingWindow: `${company.startTime} - ${company.endTime}`,
      primaryBlockingConstraint: primaryBlocking,
      primaryBottleneck,
      secondaryBottlenecks: secondaryBottlenecks.length > 0 ? secondaryBottlenecks : undefined,
      constraints: {
        cgpaEligibility: !isCgpaViolated,
        shortlisted: true,
        companyDay: true,
        companyOperatingWindow: !hasWindowViolation && attemptedSlots > 0,
        studentAvailability: !hasStudentOverlap,
        roomAvailability: !hasRoomOverlap && !hasRoomUnavailable,
        panelAvailability: !hasPanelOverlap && !hasPanelInactive,
      },
      attemptedSlotsAudit: slotAudits && slotAudits.length > 0 ? slotAudits : undefined,
    };

    this.unscheduledList.push(record);
    return record;
  }

  /**
   * Returns all recorded unscheduled interview items.
   */
  getUnscheduled(): UnscheduledInterview[] {
    return [...this.unscheduledList];
  }

  /**
   * Generates summary statistics and bottleneck breakdown.
   */
  getSummary(): InfeasibilitySummary {
    const list = this.unscheduledList;
    const bottleneckCounts: Record<string, number> = {};

    let cgpaFailures = 0;
    let withdrawnFailures = 0;
    let panelExhaustionFailures = 0;
    let roomExhaustionFailures = 0;
    let studentOverlapFailures = 0;
    let operatingWindowFailures = 0;

    for (const item of list) {
      const bn = item.primaryBottleneck || 'UNKNOWN';
      bottleneckCounts[bn] = (bottleneckCounts[bn] || 0) + 1;

      if (item.primaryBlockingConstraint === 'CGPA_CUTOFF') cgpaFailures++;
      else if (item.primaryBlockingConstraint === 'WITHDRAWN_STUDENT') withdrawnFailures++;
      else if (item.primaryBlockingConstraint === 'PANEL_OVERLAP' || item.primaryBlockingConstraint === 'INACTIVE_PANEL') panelExhaustionFailures++;
      else if (item.primaryBlockingConstraint === 'ROOM_OVERLAP' || item.primaryBlockingConstraint === 'UNAVAILABLE_ROOM') roomExhaustionFailures++;
      else if (item.primaryBlockingConstraint === 'STUDENT_OVERLAP') studentOverlapFailures++;
      else if (item.primaryBlockingConstraint === 'COMPANY_WINDOW') operatingWindowFailures++;
    }

    return {
      totalUnscheduled: list.length,
      cgpaFailures,
      withdrawnFailures,
      panelExhaustionFailures,
      roomExhaustionFailures,
      studentOverlapFailures,
      operatingWindowFailures,
      primaryBottlenecks: bottleneckCounts,
    };
  }

  /**
   * Clears all tracked infeasibilities.
   */
  clear(): void {
    this.unscheduledList = [];
  }
}
