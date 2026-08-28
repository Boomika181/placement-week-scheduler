/**
 * Real Conflict Detection Engine for Placement Week Scheduler
 * Detects all 10 types of hard constraint violations across interviews and persisted schedule states.
 */

import {
  ScheduledInterview,
  SchedulingStudent,
  SchedulingCompany,
  SchedulingRoom,
  SchedulingPanel,
  SchedulingConflict,
  ConflictType,
  ConflictSeverity,
} from './types';
import { isOverlapping, timeStringToMinutes } from './slot-generator';

export interface DetectConflictsParams {
  interviews: ScheduledInterview[];
  students: Map<string, SchedulingStudent>;
  companies: Map<string, SchedulingCompany>;
  rooms: Map<string, SchedulingRoom>;
  panels: Map<string, SchedulingPanel>;
  shortlistSet: Set<string>;
}

export class ConflictDetector {
  /**
   * Scans a schedule against placement entities and detects all hard constraint conflicts.
   */
  static detectAllConflicts(params: DetectConflictsParams): SchedulingConflict[] {
    const { interviews, students, companies, rooms, panels, shortlistSet } = params;
    const conflicts: SchedulingConflict[] = [];

    // Track interval allocations per day for overlap detection
    const studentIntervals = new Map<string, Map<number, Array<{ interview: ScheduledInterview; start: number; end: number }>>>();
    const roomIntervals = new Map<string, Map<number, Array<{ interview: ScheduledInterview; start: number; end: number }>>>();
    const panelIntervals = new Map<string, Map<number, Array<{ interview: ScheduledInterview; start: number; end: number }>>>();

    let conflictCounter = 1;
    const nextConflictId = (prefix: string) => `CONF-${prefix}-${String(conflictCounter++).padStart(3, '0')}`;

    const formatTime = (d: Date | string) => {
      const date = typeof d === 'string' ? new Date(d) : d;
      const h = String(date.getUTCHours()).padStart(2, '0');
      const m = String(date.getUTCMinutes()).padStart(2, '0');
      return `${h}:${m}`;
    };

    for (const interview of interviews) {
      if (interview.status === 'CANCELLED' || interview.status === 'FAILED') {
        continue;
      }
      const student = students.get(interview.studentId);
      const company = companies.get(interview.companyId);
      const room = interview.roomId ? rooms.get(interview.roomId) : undefined;
      const panel = interview.panelId ? panels.get(interview.panelId) : undefined;

      const startTimeDate = typeof interview.startTime === 'string' ? new Date(interview.startTime) : interview.startTime;
      const endTimeDate = typeof interview.endTime === 'string' ? new Date(interview.endTime) : interview.endTime;

      const startMinutes = startTimeDate.getUTCHours() * 60 + startTimeDate.getUTCMinutes();
      const endMinutes = endTimeDate.getUTCHours() * 60 + endTimeDate.getUTCMinutes();
      const day = interview.day;
      const startTimeStr = formatTime(startTimeDate);
      const endTimeStr = formatTime(endTimeDate);

      const studentMeta = student
        ? {
            id: student.id,
            name: student.name,
            collegeId: student.collegeId,
            cgpa: student.cgpa,
            status: student.status,
          }
        : { id: interview.studentId, name: 'Unknown Student', collegeId: interview.studentId };

      const companyMeta = company
        ? {
            id: company.id,
            name: company.name,
            priorityTier: company.priorityTier,
          }
        : { id: interview.companyId, name: 'Unknown Company', priorityTier: 1 };

      const roomMeta = room
        ? { id: room.id, name: room.name }
        : interview.roomId
        ? { id: interview.roomId, name: `Room ${interview.roomId}` }
        : null;

      const panelMeta = panel
        ? { id: panel.id, name: panel.name }
        : interview.panelId
        ? { id: interview.panelId, name: `Panel ${interview.panelId}` }
        : null;

      // 1. WITHDRAWN_STUDENT
      if (student && student.status === 'WITHDRAWN') {
        conflicts.push({
          id: nextConflictId('WDR'),
          interviewId: interview.id,
          type: 'WITHDRAWN_STUDENT',
          severity: 'CRITICAL',
          day,
          student: studentMeta,
          company: companyMeta,
          room: roomMeta,
          panel: panelMeta,
          startTime: startTimeStr,
          endTime: endTimeStr,
          description: `Withdrawn candidate ${student.name} (${student.collegeId}) is scheduled for interview ${interview.id} with ${company?.name || 'company'}.`,
          affectedInterviews: [interview.id],
          recommendedAction: `Cancel interview ${interview.id} or reassign slot to next eligible shortlisted candidate on Day ${day}.`,
          status: 'ACTIVE',
          studentId: student.id,
          companyId: interview.companyId,
          roomId: interview.roomId,
          panelId: interview.panelId,
          createdAt: new Date(),
        });
      }

      // 2. CGPA_VIOLATION
      if (student && company && student.cgpa < company.cgpaCutoff) {
        conflicts.push({
          id: nextConflictId('CGPA'),
          interviewId: interview.id,
          type: 'CGPA_VIOLATION',
          severity: 'HIGH',
          day,
          student: studentMeta,
          company: companyMeta,
          room: roomMeta,
          panel: panelMeta,
          startTime: startTimeStr,
          endTime: endTimeStr,
          description: `Candidate ${student.name} CGPA (${student.cgpa.toFixed(2)}) is below ${company.name} required cutoff (${company.cgpaCutoff.toFixed(2)}).`,
          affectedInterviews: [interview.id],
          recommendedAction: `Remove candidate from ${company.name} interview schedule or request company CGPA cutoff override waiver.`,
          status: 'ACTIVE',
          studentId: student.id,
          companyId: company.id,
          roomId: interview.roomId,
          panelId: interview.panelId,
          createdAt: new Date(),
        });
      }

      // 3. SHORTLIST_VIOLATION
      const shortlistKey = `${interview.studentId}:${interview.companyId}`;
      if (!shortlistSet.has(shortlistKey)) {
        conflicts.push({
          id: nextConflictId('SHT'),
          interviewId: interview.id,
          type: 'SHORTLIST_VIOLATION',
          severity: 'HIGH',
          day,
          student: studentMeta,
          company: companyMeta,
          room: roomMeta,
          panel: panelMeta,
          startTime: startTimeStr,
          endTime: endTimeStr,
          description: `Candidate ${student?.name || interview.studentId} is scheduled for ${company?.name || interview.companyId} without appearing on official shortlist.`,
          affectedInterviews: [interview.id],
          recommendedAction: `Add candidate to ${company?.name || 'company'} shortlist or reallocate interview slot.`,
          status: 'ACTIVE',
          studentId: interview.studentId,
          companyId: interview.companyId,
          roomId: interview.roomId,
          panelId: interview.panelId,
          createdAt: new Date(),
        });
      }

      // 4. WRONG_PLACEMENT_DAY
      if (company && company.day !== day) {
        conflicts.push({
          id: nextConflictId('DAY'),
          interviewId: interview.id,
          type: 'WRONG_PLACEMENT_DAY',
          severity: 'HIGH',
          day,
          student: studentMeta,
          company: companyMeta,
          room: roomMeta,
          panel: panelMeta,
          startTime: startTimeStr,
          endTime: endTimeStr,
          description: `Interview ${interview.id} is scheduled on Day ${day}, but ${company.name} is designated for Day ${company.day}.`,
          affectedInterviews: [interview.id],
          recommendedAction: `Move interview ${interview.id} to Day ${company.day} or update company designated placement day.`,
          status: 'ACTIVE',
          studentId: interview.studentId,
          companyId: company.id,
          roomId: interview.roomId,
          panelId: interview.panelId,
          createdAt: new Date(),
        });
      }

      // 5. COMPANY_WINDOW_VIOLATION
      if (company) {
        const compStart = timeStringToMinutes(company.startTime || '09:00');
        const compEnd = timeStringToMinutes(company.endTime || '18:00');
        if (startMinutes < compStart || endMinutes > compEnd) {
          let excessMin = 0;
          if (startMinutes < compStart) excessMin += compStart - startMinutes;
          if (endMinutes > compEnd) excessMin += endMinutes - compEnd;

          conflicts.push({
            id: nextConflictId('WIN'),
            interviewId: interview.id,
            type: 'COMPANY_WINDOW_VIOLATION',
            severity: 'HIGH',
            day,
            student: studentMeta,
            company: companyMeta,
            room: roomMeta,
            panel: panelMeta,
            startTime: startTimeStr,
            endTime: endTimeStr,
            description: `Interview interval (${startTimeStr}-${endTimeStr}) breaches ${company.name} operating window (${company.startTime}-${company.endTime}) by ${excessMin} min.`,
            affectedInterviews: [interview.id],
            recommendedAction: `Shift interview slot to within ${company.name} operating window (${company.startTime}-${company.endTime}).`,
            status: 'ACTIVE',
            studentId: interview.studentId,
            companyId: company.id,
            roomId: interview.roomId,
            panelId: interview.panelId,
            createdAt: new Date(),
          });
        }
      }

      // 6. UNAVAILABLE_ROOM
      if (room && !room.available) {
        conflicts.push({
          id: nextConflictId('RM_UN'),
          interviewId: interview.id,
          type: 'UNAVAILABLE_ROOM',
          severity: 'HIGH',
          day,
          student: studentMeta,
          company: companyMeta,
          room: roomMeta,
          panel: panelMeta,
          startTime: startTimeStr,
          endTime: endTimeStr,
          description: `Room ${room.name} is marked unavailable but is assigned to interview ${interview.id}.`,
          affectedInterviews: [interview.id],
          recommendedAction: `Reassign interview ${interview.id} to an active available room.`,
          status: 'ACTIVE',
          roomId: room.id,
          studentId: interview.studentId,
          companyId: interview.companyId,
          panelId: interview.panelId,
          createdAt: new Date(),
        });
      }

      // 7. INACTIVE_PANEL
      if (panel) {
        if (company && panel.companyId !== company.id) {
          conflicts.push({
            id: nextConflictId('PNL_MIS'),
            interviewId: interview.id,
            type: 'INACTIVE_PANEL',
            severity: 'CRITICAL',
            day,
            student: studentMeta,
            company: companyMeta,
            room: roomMeta,
            panel: panelMeta,
            startTime: startTimeStr,
            endTime: endTimeStr,
            description: `Panel ${panel.name} belongs to company ID ${panel.companyId}, not ${company.name} (${company.id}).`,
            affectedInterviews: [interview.id],
            recommendedAction: `Assign an authorized panel from ${company.name}.`,
            status: 'ACTIVE',
            panelId: panel.id,
            companyId: company.id,
            studentId: interview.studentId,
            roomId: interview.roomId,
            createdAt: new Date(),
          });
        } else if (!panel.active) {
          conflicts.push({
            id: nextConflictId('PNL_INA'),
            interviewId: interview.id,
            type: 'INACTIVE_PANEL',
            severity: 'HIGH',
            day,
            student: studentMeta,
            company: companyMeta,
            room: roomMeta,
            panel: panelMeta,
            startTime: startTimeStr,
            endTime: endTimeStr,
            description: `Panel ${panel.name} for ${company?.name || 'company'} is inactive but assigned to interview ${interview.id}.`,
            affectedInterviews: [interview.id],
            recommendedAction: `Activate panel ${panel.name} or reassign to an active panel.`,
            status: 'ACTIVE',
            panelId: panel.id,
            companyId: interview.companyId,
            studentId: interview.studentId,
            roomId: interview.roomId,
            createdAt: new Date(),
          });
        }
      }

      // 8. STUDENT_OVERLAP
      if (student) {
        if (!studentIntervals.has(student.id)) studentIntervals.set(student.id, new Map());
        const studentDays = studentIntervals.get(student.id)!;
        if (!studentDays.has(day)) studentDays.set(day, []);
        const existingStudentBookings = studentDays.get(day)!;

        for (const booking of existingStudentBookings) {
          if (isOverlapping(startMinutes, endMinutes, booking.start, booking.end)) {
            conflicts.push({
              id: nextConflictId('STU_OVL'),
              interviewId: interview.id,
              type: 'STUDENT_OVERLAP',
              severity: 'CRITICAL',
              day,
              student: studentMeta,
              company: companyMeta,
              room: roomMeta,
              panel: panelMeta,
              startTime: startTimeStr,
              endTime: endTimeStr,
              description: `Candidate ${student.name} has overlapping interviews on Day ${day} (${interview.id} and ${booking.interview.id} both occupy ${startTimeStr}-${endTimeStr}).`,
              affectedInterviews: [booking.interview.id, interview.id],
              recommendedAction: `Reschedule interview ${interview.id} to an unoccupied time slot for student ${student.name}.`,
              status: 'ACTIVE',
              studentId: student.id,
              companyId: interview.companyId,
              roomId: interview.roomId,
              panelId: interview.panelId,
              createdAt: new Date(),
            });
          }
        }
        existingStudentBookings.push({ interview, start: startMinutes, end: endMinutes });
      }

      // 9. ROOM_OVERLAP
      if (room) {
        if (!roomIntervals.has(room.id)) roomIntervals.set(room.id, new Map());
        const roomDays = roomIntervals.get(room.id)!;
        if (!roomDays.has(day)) roomDays.set(day, []);
        const existingRoomBookings = roomDays.get(day)!;

        for (const booking of existingRoomBookings) {
          if (isOverlapping(startMinutes, endMinutes, booking.start, booking.end)) {
            conflicts.push({
              id: nextConflictId('RM_OVL'),
              interviewId: interview.id,
              type: 'ROOM_OVERLAP',
              severity: 'CRITICAL',
              day,
              student: studentMeta,
              company: companyMeta,
              room: roomMeta,
              panel: panelMeta,
              startTime: startTimeStr,
              endTime: endTimeStr,
              description: `Room ${room.name} is double-booked on Day ${day} (${interview.id} and ${booking.interview.id} overlap at ${startTimeStr}-${endTimeStr}).`,
              affectedInterviews: [booking.interview.id, interview.id],
              recommendedAction: `Move interview ${interview.id} to an unoccupied room during ${startTimeStr}-${endTimeStr}.`,
              status: 'ACTIVE',
              roomId: room.id,
              companyId: interview.companyId,
              studentId: interview.studentId,
              panelId: interview.panelId,
              createdAt: new Date(),
            });
          }
        }
        existingRoomBookings.push({ interview, start: startMinutes, end: endMinutes });
      }

      // 10. PANEL_OVERLAP
      if (panel) {
        if (!panelIntervals.has(panel.id)) panelIntervals.set(panel.id, new Map());
        const panelDays = panelIntervals.get(panel.id)!;
        if (!panelDays.has(day)) panelDays.set(day, []);
        const existingPanelBookings = panelDays.get(day)!;

        for (const booking of existingPanelBookings) {
          if (isOverlapping(startMinutes, endMinutes, booking.start, booking.end)) {
            conflicts.push({
              id: nextConflictId('PNL_OVL'),
              interviewId: interview.id,
              type: 'PANEL_OVERLAP',
              severity: 'CRITICAL',
              day,
              student: studentMeta,
              company: companyMeta,
              room: roomMeta,
              panel: panelMeta,
              startTime: startTimeStr,
              endTime: endTimeStr,
              description: `Panel ${panel.name} is double-booked on Day ${day} (${interview.id} and ${booking.interview.id} overlap at ${startTimeStr}-${endTimeStr}).`,
              affectedInterviews: [booking.interview.id, interview.id],
              recommendedAction: `Reassign interview ${interview.id} to a different available panel from ${company?.name || 'company'}.`,
              status: 'ACTIVE',
              panelId: panel.id,
              companyId: interview.companyId,
              studentId: interview.studentId,
              roomId: interview.roomId,
              createdAt: new Date(),
            });
          }
        }
        existingPanelBookings.push({ interview, start: startMinutes, end: endMinutes });
      }
    }

    return conflicts;
  }
}
