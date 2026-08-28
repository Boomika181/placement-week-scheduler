/**
 * Constraint Validator for Placement Week Scheduling Engine
 * Enforces all placement constraints and produces exact violation diagnostics.
 */

import {
  SchedulingStudent,
  SchedulingCompany,
  SchedulingRoom,
  SchedulingPanel,
  TimeSlot,
  ConstraintResult,
} from './types';
import { isOverlapping, timeStringToMinutes } from './slot-generator';

export interface IntervalBooking {
  startMinutes: number;
  endMinutes: number;
  interviewId?: string;
  label?: string;
}

/**
 * Validates student eligibility and non-withdrawn status.
 * If student is WITHDRAWN, returns WITHDRAWN_STUDENT.
 */
export function validateStudentEligibility(student: SchedulingStudent): ConstraintResult {
  if (student.status === 'WITHDRAWN') {
    return {
      passed: false,
      constraintType: 'WITHDRAWN_STUDENT',
      reason: `Student ${student.name} (${student.collegeId}) is withdrawn from placements.`,
    };
  }

  if (student.status !== 'ELIGIBLE' && student.status !== 'SCHEDULED' && student.status !== 'COMPLETED') {
    return {
      passed: false,
      constraintType: 'STUDENT_INELIGIBLE',
      reason: `Student ${student.name} (${student.collegeId}) status is ${student.status}, not eligible for scheduling.`,
    };
  }

  return { passed: true, constraintType: 'STUDENT_ELIGIBILITY' };
}

/**
 * Validates student CGPA against company minimum CGPA cutoff.
 * If student.cgpa < company.cgpaCutoff, returns CGPA_VIOLATION.
 */
export function validateCgpaCutoff(
  student: SchedulingStudent,
  company: SchedulingCompany
): ConstraintResult {
  if (student.cgpa < company.cgpaCutoff) {
    return {
      passed: false,
      constraintType: 'CGPA_VIOLATION',
      reason: `Student ${student.name} CGPA (${student.cgpa.toFixed(2)}) is below company ${company.name} cutoff (${company.cgpaCutoff.toFixed(2)}).`,
    };
  }
  return { passed: true, constraintType: 'CGPA_CUTOFF' };
}

/**
 * Validates that the candidate is present in company shortlist.
 * If not shortlisted, returns SHORTLIST_VIOLATION.
 */
export function validateShortlist(
  studentId: string,
  companyId: string,
  shortlistSet: Set<string>
): ConstraintResult {
  const key = `${studentId}:${companyId}`;
  if (!shortlistSet.has(key)) {
    return {
      passed: false,
      constraintType: 'SHORTLIST_VIOLATION',
      reason: `Student ID ${studentId} is not in the shortlist for Company ID ${companyId}.`,
    };
  }
  return { passed: true, constraintType: 'SHORTLIST_VALIDITY' };
}

/**
 * Validates that the candidate interview occurs on the company's designated placement day.
 * If mismatch, returns WRONG_PLACEMENT_DAY.
 */
export function validatePlacementDay(
  company: SchedulingCompany,
  slotDay: number
): ConstraintResult {
  if (company.day !== slotDay) {
    return {
      passed: false,
      constraintType: 'WRONG_PLACEMENT_DAY',
      reason: `Interview Day ${slotDay} does not match ${company.name} designated placement day (Day ${company.day}).`,
    };
  }
  return { passed: true, constraintType: 'PLACEMENT_DAY' };
}

/**
 * Validates that the interview time interval lies completely within the company operating window.
 * If start < windowStart or end > windowEnd, returns COMPANY_WINDOW_VIOLATION with exact excess minutes.
 */
export function validateOperatingWindow(
  company: SchedulingCompany,
  slot: TimeSlot
): ConstraintResult {
  const windowStart = timeStringToMinutes(company.startTime || '09:00');
  const windowEnd = timeStringToMinutes(company.endTime || '18:00');

  if (slot.startMinutes < windowStart || slot.endMinutes > windowEnd) {
    let excessMinutes = 0;
    if (slot.startMinutes < windowStart) excessMinutes += windowStart - slot.startMinutes;
    if (slot.endMinutes > windowEnd) excessMinutes += slot.endMinutes - windowEnd;

    return {
      passed: false,
      constraintType: 'COMPANY_WINDOW_VIOLATION',
      reason: `Interview (${slot.startTime}-${slot.endTime}) breaches company ${company.name} operating window (${company.startTime}-${company.endTime}) by ${excessMinutes} minutes.`,
    };
  }
  return { passed: true, constraintType: 'COMPANY_WINDOW' };
}

/**
 * Validates student time slot availability.
 * A student cannot have two interviews whose time intervals overlap.
 * Back-to-back interviews (e.g. 09:00-09:45 and 09:45-10:30) are VALID.
 */
export function validateStudentAvailability(
  studentId: string,
  slot: TimeSlot,
  studentScheduleMap: Map<string, Map<number, IntervalBooking[]>>
): ConstraintResult {
  const dayBookings = studentScheduleMap.get(studentId)?.get(slot.day) || [];

  for (const booking of dayBookings) {
    if (isOverlapping(slot.startMinutes, slot.endMinutes, booking.startMinutes, booking.endMinutes)) {
      return {
        passed: false,
        constraintType: 'STUDENT_OVERLAP',
        reason: `Student ${studentId} is already scheduled during ${booking.startMinutes}-${booking.endMinutes} (overlaps with ${slot.startTime}-${slot.endTime}).`,
      };
    }
  }

  return { passed: true, constraintType: 'STUDENT_AVAILABILITY' };
}

/**
 * Validates room availability and double-booking.
 * Room must be available (isAvailable === true).
 * Room cannot host two interviews simultaneously.
 */
export function validateRoomAvailability(
  room: SchedulingRoom,
  slot: TimeSlot,
  roomScheduleMap: Map<string, Map<number, IntervalBooking[]>>
): ConstraintResult {
  if (!room.available) {
    return {
      passed: false,
      constraintType: 'UNAVAILABLE_ROOM',
      reason: `Room ${room.name} is marked as unavailable.`,
    };
  }

  const dayBookings = roomScheduleMap.get(room.id)?.get(slot.day) || [];

  for (const booking of dayBookings) {
    if (isOverlapping(slot.startMinutes, slot.endMinutes, booking.startMinutes, booking.endMinutes)) {
      return {
        passed: false,
        constraintType: 'ROOM_OVERLAP',
        reason: `Room ${room.name} is already occupied during ${booking.startMinutes}-${booking.endMinutes} (overlaps with ${slot.startTime}-${slot.endTime}).`,
      };
    }
  }

  return { passed: true, constraintType: 'ROOM_AVAILABILITY' };
}

/**
 * Validates interview panel availability, ownership, and active state.
 * Panel must belong to company.
 * Panel must be active (active === true).
 * Panel cannot conduct two interviews simultaneously.
 */
export function validatePanelAvailability(
  panel: SchedulingPanel,
  company: SchedulingCompany,
  slot: TimeSlot,
  panelScheduleMap: Map<string, Map<number, IntervalBooking[]>>
): ConstraintResult {
  if (panel.companyId !== company.id) {
    return {
      passed: false,
      constraintType: 'INACTIVE_PANEL',
      reason: `Panel ${panel.name} belongs to company ID ${panel.companyId}, not ${company.name} (${company.id}).`,
    };
  }

  if (!panel.active) {
    return {
      passed: false,
      constraintType: 'INACTIVE_PANEL',
      reason: `Panel ${panel.name} for ${company.name} is inactive.`,
    };
  }

  const dayBookings = panelScheduleMap.get(panel.id)?.get(slot.day) || [];

  for (const booking of dayBookings) {
    if (isOverlapping(slot.startMinutes, slot.endMinutes, booking.startMinutes, booking.endMinutes)) {
      return {
        passed: false,
        constraintType: 'PANEL_OVERLAP',
        reason: `Panel ${panel.name} is already assigned during ${booking.startMinutes}-${booking.endMinutes} (overlaps with ${slot.startTime}-${slot.endTime}).`,
      };
    }
  }

  return { passed: true, constraintType: 'PANEL_AVAILABILITY' };
}

/**
 * Validates two intervals for overlap.
 * Returns true if [start1, end1) overlaps with [start2, end2).
 * Back-to-back (start1 == end2 or end1 == start2) returns FALSE.
 */
export function validateNoOverlap(
  start1: number,
  end1: number,
  start2: number,
  end2: number
): boolean {
  return !isOverlapping(start1, end1, start2, end2);
}

/**
 * Comprehensive constraint validator running all hard checks on a proposed slot.
 */
export function validateAllConstraints(params: {
  student: SchedulingStudent;
  company: SchedulingCompany;
  room: SchedulingRoom;
  panel: SchedulingPanel;
  slot: TimeSlot;
  shortlistSet: Set<string>;
  studentScheduleMap: Map<string, Map<number, IntervalBooking[]>>;
  roomScheduleMap: Map<string, Map<number, IntervalBooking[]>>;
  panelScheduleMap: Map<string, Map<number, IntervalBooking[]>>;
}): { passed: boolean; failedConstraints: ConstraintResult[] } {
  const checks: ConstraintResult[] = [
    validateStudentEligibility(params.student),
    validateCgpaCutoff(params.student, params.company),
    validateShortlist(params.student.id, params.company.id, params.shortlistSet),
    validatePlacementDay(params.company, params.slot.day),
    validateOperatingWindow(params.company, params.slot),
    validateStudentAvailability(params.student.id, params.slot, params.studentScheduleMap),
    validateRoomAvailability(params.room, params.slot, params.roomScheduleMap),
    validatePanelAvailability(params.panel, params.company, params.slot, params.panelScheduleMap),
  ];

  const failed = checks.filter((c) => !c.passed);

  return {
    passed: failed.length === 0,
    failedConstraints: failed,
  };
}
