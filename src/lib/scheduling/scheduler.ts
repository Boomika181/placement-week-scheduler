import {
  SchedulingInput,
  ScheduleResult,
  ScheduledInterview,
  SchedulingStudent,
  SchedulingCompany,
  SchedulingRoom,
  SchedulingPanel,
  SchedulingShortlist,
  TimeSlot,
  CandidateAssignment,
  ScheduleValidationResult,
  ScheduleValidationViolation,
  ConstraintResult,
} from './types';
import { generateCompanyTimeSlots, timeStringToMinutes } from './slot-generator';
import {
  validateStudentEligibility,
  validateCgpaCutoff,
  validateShortlist,
  validatePlacementDay,
  validateOperatingWindow,
  validateStudentAvailability,
  validateRoomAvailability,
  validatePanelAvailability,
  IntervalBooking,
} from './constraints';
import { calculateCandidatePriorityScore, scoreSlotAssignment } from './assignment-scorer';
import { ConflictDetector } from './conflict-detector';
import { InfeasibilityTracker } from './infeasibility';
import { ScheduleMetricsCalculator } from './metrics';

export class DeterministicScheduler {
  /**
   * Generates a fully feasible, deterministic interview schedule from the input dataset.
   */
  async solve(input: SchedulingInput): Promise<ScheduleResult> {
    const startTimeMs = Date.now();

    const students = input.students || [];
    const companies = input.companies || [];
    const rooms = input.rooms || [];
    const panels = input.panels || [];
    const shortlists = input.shortlists || [];
    const targetDays = input.days && input.days.length > 0 ? new Set(input.days) : new Set([1, 2, 3, 4]);

    // 1. Fast Lookup Maps
    const studentMap = new Map<string, SchedulingStudent>();
    for (const s of students) studentMap.set(s.id, s);

    const companyMap = new Map<string, SchedulingCompany>();
    for (const c of companies) companyMap.set(c.id, c);

    const roomMap = new Map<string, SchedulingRoom>();
    for (const r of rooms) roomMap.set(r.id, r);

    const panelMap = new Map<string, SchedulingPanel>();
    for (const p of panels) panelMap.set(p.id, p);

    // Group panels by company
    const companyPanelsMap = new Map<string, SchedulingPanel[]>();
    for (const p of panels) {
      if (!companyPanelsMap.has(p.companyId)) {
        companyPanelsMap.set(p.companyId, []);
      }
      companyPanelsMap.get(p.companyId)!.push(p);
    }

    // Shortlist Set for O(1) checks
    const shortlistSet = new Set<string>();
    const studentShortlistsMap = new Map<string, string[]>();
    const companyShortlistsMap = new Map<string, string[]>();

    for (const sl of shortlists) {
      const key = `${sl.studentId}:${sl.companyId}`;
      shortlistSet.add(key);

      if (!studentShortlistsMap.has(sl.studentId)) studentShortlistsMap.set(sl.studentId, []);
      studentShortlistsMap.get(sl.studentId)!.push(sl.companyId);

      if (!companyShortlistsMap.has(sl.companyId)) companyShortlistsMap.set(sl.companyId, []);
      companyShortlistsMap.get(sl.companyId)!.push(sl.studentId);
    }

    // 2. Active Reservation Schedules (Day -> IntervalBookings[])
    const studentSchedule = new Map<string, Map<number, IntervalBooking[]>>();
    const roomSchedule = new Map<string, Map<number, IntervalBooking[]>>();
    const panelSchedule = new Map<string, Map<number, IntervalBooking[]>>();

    // Helper to get or init day bookings
    const getStudentDayBookings = (studentId: string, day: number): IntervalBooking[] => {
      if (!studentSchedule.has(studentId)) studentSchedule.set(studentId, new Map());
      const studentDays = studentSchedule.get(studentId)!;
      if (!studentDays.has(day)) studentDays.set(day, []);
      return studentDays.get(day)!;
    };

    const getRoomDayBookings = (roomId: string, day: number): IntervalBooking[] => {
      if (!roomSchedule.has(roomId)) roomSchedule.set(roomId, new Map());
      const roomDays = roomSchedule.get(roomId)!;
      if (!roomDays.has(day)) roomDays.set(day, []);
      return roomDays.get(day)!;
    };

    const getPanelDayBookings = (panelId: string, day: number): IntervalBooking[] => {
      if (!panelSchedule.has(panelId)) panelSchedule.set(panelId, new Map());
      const panelDays = panelSchedule.get(panelId)!;
      if (!panelDays.has(day)) panelDays.set(day, []);
      return panelDays.get(day)!;
    };

    // 3. Pre-generate Company Slots for Day
    const companySlotsMap = new Map<string, TimeSlot[]>();
    for (const company of companies) {
      if (targetDays.has(company.day)) {
        companySlotsMap.set(company.id, generateCompanyTimeSlots(company, 15));
      } else {
        companySlotsMap.set(company.id, []);
      }
    }

    // Available active rooms
    const availableRooms = rooms.filter((r) => r.available);

    const infeasibilityTracker = new InfeasibilityTracker();
    const scheduledInterviews: ScheduledInterview[] = [];

    // 4. Filter & Score Candidate Shortlist Pairs
    interface CandidatePair {
      student: SchedulingStudent;
      company: SchedulingCompany;
      shortlist: SchedulingShortlist;
      priorityScore: number;
    }

    const candidatePairs: CandidatePair[] = [];

    for (const sl of shortlists) {
      const student = studentMap.get(sl.studentId);
      const company = companyMap.get(sl.companyId);

      if (!student || !company) {
        continue;
      }

      if (!targetDays.has(company.day)) {
        continue;
      }

      // Check immediate student eligibility & CGPA before queuing
      const eligibility = validateStudentEligibility(student);
      if (!eligibility.passed) {
        infeasibilityTracker.recordInfeasibility({
          student,
          company,
          attemptedSlots: 0,
          failedConstraintResults: [eligibility],
          primaryReason: eligibility.reason,
        });
        continue;
      }

      const cgpaCheck = validateCgpaCutoff(student, company);
      if (!cgpaCheck.passed) {
        infeasibilityTracker.recordInfeasibility({
          student,
          company,
          attemptedSlots: 0,
          failedConstraintResults: [cgpaCheck],
          primaryReason: cgpaCheck.reason,
        });
        continue;
      }

      const companyActivePanels = (companyPanelsMap.get(company.id) || []).filter((p) => p.active);
      const companyShortlistCount = (companyShortlistsMap.get(company.id) || []).length;
      const studentShortlistCount = (studentShortlistsMap.get(student.id) || []).length;

      const priorityScore = calculateCandidatePriorityScore({
        student,
        company,
        companyActivePanelsCount: companyActivePanels.length,
        companyShortlistCount,
        studentShortlistCount,
      });

      candidatePairs.push({
        student,
        company,
        shortlist: sl,
        priorityScore,
      });
    }

    // 5. Sort Candidate Pairs DETERMINISTICALLY
    // Primary: priorityScore (descending)
    // Secondary: company priorityTier (ascending: 1 > 2 > 3)
    // Tertiary: student CGPA (descending)
    // Deterministic Tie-Breaker: student ID + company ID lexicographical comparison
    candidatePairs.sort((a, b) => {
      if (b.priorityScore !== a.priorityScore) {
        return b.priorityScore - a.priorityScore;
      }
      if (a.company.priorityTier !== b.company.priorityTier) {
        return a.company.priorityTier - b.company.priorityTier;
      }
      if (b.student.cgpa !== a.student.cgpa) {
        return b.student.cgpa - a.student.cgpa;
      }
      const cmpStudent = a.student.id.localeCompare(b.student.id);
      if (cmpStudent !== 0) return cmpStudent;
      return a.company.id.localeCompare(b.company.id);
    });

    // 6. Iteratively Assign Slots
    let interviewCounter = 1;

    for (const pair of candidatePairs) {
      const { student, company } = pair;
      const slots = companySlotsMap.get(company.id) || [];
      const companyPanels = (companyPanelsMap.get(company.id) || []).filter((p) => p.active);

      if (slots.length === 0) {
        infeasibilityTracker.recordInfeasibility({
          student,
          company,
          attemptedSlots: 0,
          failedConstraintResults: [
            {
              passed: false,
              constraintType: 'OPERATING_WINDOW_EMPTY',
              reason: `Company ${company.name} operating window (${company.startTime}-${company.endTime}) is too short for ${company.interviewDuration} min interview duration.`,
            },
          ],
        });
        continue;
      }

      if (companyPanels.length === 0) {
        infeasibilityTracker.recordInfeasibility({
          student,
          company,
          attemptedSlots: slots.length,
          failedConstraintResults: [
            {
              passed: false,
              constraintType: 'NO_ACTIVE_PANELS',
              reason: `No active panels registered for company ${company.name}.`,
            },
          ],
        });
        continue;
      }

      if (availableRooms.length === 0) {
        infeasibilityTracker.recordInfeasibility({
          student,
          company,
          attemptedSlots: slots.length,
          failedConstraintResults: [
            {
              passed: false,
              constraintType: 'NO_AVAILABLE_ROOMS',
              reason: `No available rooms configured in the placement venue.`,
            },
          ],
        });
        continue;
      }

      const validAssignments: CandidateAssignment[] = [];
      const slotFailureReasons: ConstraintResult[] = [];
      const slotAudits: { time: string; status: string; passed: boolean; failureReason?: string }[] = [];
      let attemptedSlotsCount = 0;

      // Evaluate candidate slots
      for (const slot of slots) {
        attemptedSlotsCount++;

        // 1. Check Student Availability
        const studentAvail = validateStudentAvailability(student.id, slot, studentSchedule);
        if (!studentAvail.passed) {
          slotFailureReasons.push(studentAvail);
          slotAudits.push({
            time: `${slot.startTime} - ${slot.endTime}`,
            status: 'STUDENT_CONFLICT',
            passed: false,
            failureReason: studentAvail.reason,
          });
          continue;
        }

        // 2. Find available panels for this slot
        const candidatePanels = companyPanels.filter((panel) => {
          const panelAvail = validatePanelAvailability(panel, company, slot, panelSchedule);
          if (!panelAvail.passed) slotFailureReasons.push(panelAvail);
          return panelAvail.passed;
        });

        if (candidatePanels.length === 0) {
          slotAudits.push({
            time: `${slot.startTime} - ${slot.endTime}`,
            status: 'PANEL_UNAVAILABLE',
            passed: false,
            failureReason: `All panels for ${company.name} are occupied or inactive`,
          });
          continue;
        }

        // 3. Find available rooms for this slot
        const candidateRooms = availableRooms.filter((room) => {
          const roomAvail = validateRoomAvailability(room, slot, roomSchedule);
          if (!roomAvail.passed) slotFailureReasons.push(roomAvail);
          return roomAvail.passed;
        });

        if (candidateRooms.length === 0) {
          slotAudits.push({
            time: `${slot.startTime} - ${slot.endTime}`,
            status: 'ROOM_UNAVAILABLE',
            passed: false,
            failureReason: `All venue rooms are occupied`,
          });
          continue;
        }

        slotAudits.push({
          time: `${slot.startTime} - ${slot.endTime}`,
          status: 'FEASIBLE',
          passed: true,
        });

        // Sort candidate rooms by current bookings count ascending, then ID ascending
        candidateRooms.sort((a, b) => {
          const aCount = getRoomDayBookings(a.id, slot.day).length;
          const bCount = getRoomDayBookings(b.id, slot.day).length;
          if (aCount !== bCount) return aCount - bCount;
          return a.id.localeCompare(b.id);
        });

        // Top best candidate room(s) are sufficient to evaluate
        const optimalRooms = candidateRooms.slice(0, 2);

        // For all available (panel, optimal room) pairs in this slot, score the candidate assignment
        const studentDayBookings = getStudentDayBookings(student.id, slot.day);

        for (const panel of candidatePanels) {
          const panelBookingsCount = getPanelDayBookings(panel.id, slot.day).length;

          for (const room of optimalRooms) {
            const roomBookingsCount = getRoomDayBookings(room.id, slot.day).length;

            const scored = scoreSlotAssignment({
              student,
              company,
              room,
              panel,
              slot,
              studentDayBookings,
              roomBookingCount: roomBookingsCount,
              panelBookingCount: panelBookingsCount,
            });

            validAssignments.push(scored);
          }
        }
      }

      // If valid assignments exist, pick the best scored one deterministically
      if (validAssignments.length > 0) {
        // Sort assignments by score (descending), then startMinutes (ascending), then panel ID, then room ID
        validAssignments.sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (a.slot.startMinutes !== b.slot.startMinutes) return a.slot.startMinutes - b.slot.startMinutes;
          const pCmp = a.panel.id.localeCompare(b.panel.id);
          if (pCmp !== 0) return pCmp;
          return a.room.id.localeCompare(b.room.id);
        });

        const chosen = validAssignments[0];
        const interviewId = `INT-${String(interviewCounter++).padStart(4, '0')}`;

        const scheduledItem: ScheduledInterview = {
          id: interviewId,
          studentId: student.id,
          companyId: company.id,
          panelId: chosen.panel.id,
          roomId: chosen.room.id,
          day: chosen.slot.day,
          startTime: chosen.slot.startDate,
          endTime: chosen.slot.endDate,
          status: 'SCHEDULED',
          student,
          company,
          panel: chosen.panel,
          room: chosen.room,
        };

        // Reserve in active schedules
        getStudentDayBookings(student.id, chosen.slot.day).push({
          startMinutes: chosen.slot.startMinutes,
          endMinutes: chosen.slot.endMinutes,
          interviewId,
        });

        getRoomDayBookings(chosen.room.id, chosen.slot.day).push({
          startMinutes: chosen.slot.startMinutes,
          endMinutes: chosen.slot.endMinutes,
          interviewId,
        });

        getPanelDayBookings(chosen.panel.id, chosen.slot.day).push({
          startMinutes: chosen.slot.startMinutes,
          endMinutes: chosen.slot.endMinutes,
          interviewId,
        });

        scheduledInterviews.push(scheduledItem);
      } else {
        // Record infeasibility and proceed to next candidate without halting!
        infeasibilityTracker.recordInfeasibility({
          student,
          company,
          attemptedSlots: attemptedSlotsCount,
          failedConstraintResults: slotFailureReasons,
          slotAudits,
        });
      }
    }

    // 7. Detect Any Residual Conflicts on the Generated Schedule
    const conflicts = ConflictDetector.detectAllConflicts({
      interviews: scheduledInterviews,
      students: studentMap,
      companies: companyMap,
      rooms: roomMap,
      panels: panelMap,
      shortlistSet,
    });

    // 8. Run Complete Final Validation
    const validationResult = this.validateCompleteSchedule({
      interviews: scheduledInterviews,
      students: studentMap,
      companies: companyMap,
      rooms: roomMap,
      panels: panelMap,
      shortlistSet,
    });

    // 9. Calculate Full Metrics
    const unscheduledInterviews = infeasibilityTracker.getUnscheduled();
    this.lastUnscheduled = unscheduledInterviews;
    const metrics = ScheduleMetricsCalculator.calculate({
      scheduled: scheduledInterviews,
      unscheduled: unscheduledInterviews,
      conflicts,
      rooms,
      panels,
      companies: companyMap,
    });

    const executionTimeMs = Date.now() - startTimeMs;

    return {
      scheduledInterviews,
      unscheduledInterviews,
      conflicts,
      metrics,
      isFeasible: validationResult.isValid && conflicts.length === 0,
      solverExecutionTimeMs: executionTimeMs,
      validationResult,
    };
  }

  private lastUnscheduled: any[] = [];

  getUnscheduledInterviews() {
    return this.lastUnscheduled;
  }

  /**
   * Final Schedule Validator:
   * Rigorously checks all hard constraints on every scheduled interview.
   */
  validateCompleteSchedule(params: {
    interviews: ScheduledInterview[];
    students: Map<string, SchedulingStudent>;
    companies: Map<string, SchedulingCompany>;
    rooms: Map<string, SchedulingRoom>;
    panels: Map<string, SchedulingPanel>;
    shortlistSet: Set<string>;
  }): ScheduleValidationResult {
    const { interviews, students, companies, rooms, panels, shortlistSet } = params;
    const violations: ScheduleValidationViolation[] = [];

    const studentIntervals = new Map<string, Map<number, Array<{ id: string; start: number; end: number }>>>();
    const roomIntervals = new Map<string, Map<number, Array<{ id: string; start: number; end: number }>>>();
    const panelIntervals = new Map<string, Map<number, Array<{ id: string; start: number; end: number }>>>();

    for (const interview of interviews) {
      const student = students.get(interview.studentId);
      const company = companies.get(interview.companyId);
      const room = rooms.get(interview.roomId);
      const panel = panels.get(interview.panelId);

      const startMinutes = interview.startTime.getUTCHours() * 60 + interview.startTime.getUTCMinutes();
      const endMinutes = interview.endTime.getUTCHours() * 60 + interview.endTime.getUTCMinutes();
      const day = interview.day;

      // 1. Student existence and eligibility
      if (!student) {
        violations.push({
          interviewId: interview.id,
          studentId: interview.studentId,
          type: 'STUDENT_NOT_FOUND',
          message: `Scheduled interview ${interview.id} references non-existent student ${interview.studentId}.`,
        });
      } else {
        if (student.status === 'WITHDRAWN') {
          violations.push({
            interviewId: interview.id,
            studentId: student.id,
            type: 'STUDENT_WITHDRAWN',
            message: `Student ${student.name} is WITHDRAWN but has scheduled interview ${interview.id}.`,
          });
        }
      }

      // 2. Company existence & day
      if (!company) {
        violations.push({
          interviewId: interview.id,
          companyId: interview.companyId,
          type: 'COMPANY_NOT_FOUND',
          message: `Scheduled interview ${interview.id} references non-existent company ${interview.companyId}.`,
        });
      } else {
        if (company.day !== day) {
          violations.push({
            interviewId: interview.id,
            companyId: company.id,
            type: 'INVALID_PLACEMENT_DAY',
            message: `Scheduled interview ${interview.id} on Day ${day} does not match company placement day ${company.day}.`,
          });
        }

        const compStart = timeStringToMinutes(company.startTime || '09:00');
        const compEnd = timeStringToMinutes(company.endTime || '18:00');
        if (startMinutes < compStart || endMinutes > compEnd) {
          violations.push({
            interviewId: interview.id,
            companyId: company.id,
            type: 'OPERATING_WINDOW_BREACH',
            message: `Scheduled interview ${interview.id} interval (${startMinutes}-${endMinutes}) violates company operating window (${compStart}-${compEnd}).`,
          });
        }

        if (student && student.cgpa < company.cgpaCutoff) {
          violations.push({
            interviewId: interview.id,
            studentId: student.id,
            companyId: company.id,
            type: 'CGPA_BELOW_CUTOFF',
            message: `Student ${student.name} CGPA (${student.cgpa}) violates company ${company.name} cutoff (${company.cgpaCutoff}).`,
          });
        }
      }

      // 3. Shortlist presence
      if (!shortlistSet.has(`${interview.studentId}:${interview.companyId}`)) {
        violations.push({
          interviewId: interview.id,
          studentId: interview.studentId,
          companyId: interview.companyId,
          type: 'NOT_SHORTLISTED',
          message: `Student ${interview.studentId} is scheduled for company ${interview.companyId} without being shortlisted.`,
        });
      }

      // 4. Room existence & availability
      if (!room) {
        violations.push({
          interviewId: interview.id,
          roomId: interview.roomId,
          type: 'ROOM_NOT_FOUND',
          message: `Scheduled interview ${interview.id} references non-existent room ${interview.roomId}.`,
        });
      } else if (!room.available) {
        violations.push({
          interviewId: interview.id,
          roomId: room.id,
          type: 'ROOM_UNAVAILABLE',
          message: `Room ${room.name} is unavailable but assigned to interview ${interview.id}.`,
        });
      }

      // 5. Panel existence, ownership, and active state
      if (!panel) {
        violations.push({
          interviewId: interview.id,
          panelId: interview.panelId,
          type: 'PANEL_NOT_FOUND',
          message: `Scheduled interview ${interview.id} references non-existent panel ${interview.panelId}.`,
        });
      } else {
        if (company && panel.companyId !== company.id) {
          violations.push({
            interviewId: interview.id,
            panelId: panel.id,
            companyId: company.id,
            type: 'PANEL_OWNERSHIP_MISMATCH',
            message: `Panel ${panel.name} does not belong to company ${company.name}.`,
          });
        }
        if (!panel.active) {
          violations.push({
            interviewId: interview.id,
            panelId: panel.id,
            type: 'PANEL_INACTIVE',
            message: `Panel ${panel.name} is inactive but assigned to interview ${interview.id}.`,
          });
        }
      }

      // 6. Overlaps
      const checkOverlap = (
        map: Map<string, Map<number, Array<{ id: string; start: number; end: number }>>>,
        key: string,
        type: string
      ) => {
        if (!map.has(key)) map.set(key, new Map());
        const days = map.get(key)!;
        if (!days.has(day)) days.set(day, []);
        const list = days.get(day)!;

        for (const item of list) {
          if (Math.max(startMinutes, item.start) < Math.min(endMinutes, item.end)) {
            violations.push({
              interviewId: interview.id,
              type,
              message: `${type}: Interview ${interview.id} overlaps with ${item.id} on Day ${day} (${startMinutes}-${endMinutes} vs ${item.start}-${item.end}).`,
            });
          }
        }
        list.push({ id: interview.id, start: startMinutes, end: endMinutes });
      };

      if (student) checkOverlap(studentIntervals, student.id, 'STUDENT_OVERLAP');
      if (room) checkOverlap(roomIntervals, room.id, 'ROOM_OVERLAP');
      if (panel) checkOverlap(panelIntervals, panel.id, 'PANEL_OVERLAP');
    }

    return {
      isValid: violations.length === 0,
      violations,
      totalChecked: interviews.length,
    };
  }
}

export const deterministicScheduler = new DeterministicScheduler();
