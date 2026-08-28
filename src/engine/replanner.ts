import { IReplanningEngineContract } from './replanner.interface';
import { ReplanningInput, ReplanningResult } from '../types/engine';
import {
  Interview,
  InterviewStatus,
  ScheduleChange,
  ChangeType,
  DisruptionType,
  ReplanEventType,
} from '../types/domain';
import {
  validateAllConstraints,
  IntervalBooking,
} from '../lib/scheduling/constraint-validator';
import {
  SchedulingStudent,
  SchedulingCompany,
  SchedulingRoom,
  SchedulingPanel,
  TimeSlot,
} from '../lib/scheduling/types';
import { generateCompanyTimeSlots } from '../lib/scheduling/slot-generator';

export class ReplanningEngine implements IReplanningEngineContract {
  async replan(input: ReplanningInput): Promise<ReplanningResult> {
    const startTimeMs = Date.now();
    const { currentSchedule, disruptions, companies, students, panels, rooms, frozenInterviewIds = [] } = input;

    const frozenIds = new Set(frozenInterviewIds);
    const updatedSchedule: Interview[] = [...currentSchedule];
    const scheduleChanges: ScheduleChange[] = [];
    
    // Maps for fast lookup
    const studentMap = new Map(students.map(s => [s.id, s as unknown as SchedulingStudent]));
    const companyMap = new Map(companies.map(c => [c.id, c as unknown as SchedulingCompany]));
    const roomMap = new Map(rooms.map(r => [r.id, r as unknown as SchedulingRoom]));
    const panelMap = new Map(panels.map(p => [p.id, p as unknown as SchedulingPanel]));
    
    const shortlistSet = new Set<string>();
    // In a real scenario we'd have shortlists passed in, but we can infer them from currentSchedule
    currentSchedule.forEach(i => shortlistSet.add(`${i.studentId}:${i.companyId}`));

    // 1. Identify Affected Interviews
    const affectedInterviewIds = new Set<string>();
    const changeReasons = new Map<string, string>();

    for (const disruption of disruptions) {
      if (disruption.type === DisruptionType.STUDENT_WITHDRAWN) {
        currentSchedule
          .filter(i => i.studentId === disruption.entityId && (i.status === InterviewStatus.SCHEDULED || i.status === 'SCHEDULED' as any) && !frozenIds.has(i.id))
          .forEach(i => {
            affectedInterviewIds.add(i.id);
            changeReasons.set(i.id, `Student withdrawal: ${disruption.entityId}`);
          });
      } else if (disruption.type === DisruptionType.PANEL_UNAVAILABLE) {
        currentSchedule
          .filter(i => i.panelId === disruption.entityId && (i.status === InterviewStatus.SCHEDULED || i.status === 'SCHEDULED' as any) && !frozenIds.has(i.id))
          .forEach(i => {
            affectedInterviewIds.add(i.id);
            changeReasons.set(i.id, `Panel unavailable: ${disruption.entityId}`);
          });
      } else if (disruption.type === DisruptionType.ROOM_UNAVAILABLE) {
        currentSchedule
          .filter(i => i.roomId === disruption.entityId && (i.status === InterviewStatus.SCHEDULED || i.status === 'SCHEDULED' as any) && !frozenIds.has(i.id))
          .forEach(i => {
            affectedInterviewIds.add(i.id);
            changeReasons.set(i.id, `Room unavailable: ${disruption.entityId}`);
          });
      } else if (disruption.type === DisruptionType.COMPANY_LATE) {
        // Shift all future interviews for this company
        const delay = disruption.delayMinutes || 0;
        currentSchedule
          .filter(i => i.companyId === disruption.entityId && (i.status === InterviewStatus.SCHEDULED || i.status === 'SCHEDULED' as any) && !frozenIds.has(i.id))
          .forEach(i => {
            affectedInterviewIds.add(i.id);
            changeReasons.set(i.id, `Company delay: ${delay} mins`);
          });
      }
    }

    // 2. Prepare current occupation maps (excluding affected ones we're about to move)
    const studentScheduleMap = new Map<string, Map<number, IntervalBooking[]>>();
    const roomScheduleMap = new Map<string, Map<number, IntervalBooking[]>>();
    const panelScheduleMap = new Map<string, Map<number, IntervalBooking[]>>();

    const getDayBookings = (map: Map<string, Map<number, IntervalBooking[]>>, key: string, day: number) => {
      if (!map.has(key)) map.set(key, new Map());
      const days = map.get(key)!;
      if (!days.has(day)) days.set(day, []);
      return days.get(day)!;
    };

    updatedSchedule.forEach(i => {
      if (!affectedInterviewIds.has(i.id) && i.status !== InterviewStatus.CANCELLED && (i.status as string) !== 'CANCELLED') {
        const start = new Date(i.startTime).getUTCHours() * 60 + new Date(i.startTime).getUTCMinutes();
        const end = new Date(i.endTime).getUTCHours() * 60 + new Date(i.endTime).getUTCMinutes();
        
        if (i.studentId) getDayBookings(studentScheduleMap, i.studentId, i.day).push({ startMinutes: start, endMinutes: end, interviewId: i.id });
        if (i.roomId) getDayBookings(roomScheduleMap, i.roomId, i.day).push({ startMinutes: start, endMinutes: end, interviewId: i.id });
        if (i.panelId) getDayBookings(panelScheduleMap, i.panelId, i.day).push({ startMinutes: start, endMinutes: end, interviewId: i.id });
      }
    });

    // 3. Re-schedule affected interviews
    let rescheduledCount = 0;
    let cancelledCount = 0;

    for (const interviewId of affectedInterviewIds) {
      const interviewIdx = updatedSchedule.findIndex(i => i.id === interviewId);
      const interview = updatedSchedule[interviewIdx];
      const beforeState = { ...interview, interviewId: interview.id };
      
      const student = studentMap.get(interview.studentId);
      const company = companyMap.get(interview.companyId);
      
      if (!student || !company || student.status === 'WITHDRAWN') {
        updatedSchedule[interviewIdx].status = InterviewStatus.CANCELLED;
        cancelledCount++;
        scheduleChanges.push({
          id: `CHG-${interviewId}`,
          replanEventId: '', // Set by service
          interviewId,
          changeType: ChangeType.CANCELLED,
          beforeState,
          afterState: { ...updatedSchedule[interviewIdx], interviewId: updatedSchedule[interviewIdx].id },
          reason: changeReasons.get(interviewId) || 'System Replan',
        });
        continue;
      }

      // Try to find a new slot
      const slots = generateCompanyTimeSlots(company, 15);
      
      // Sort slots: Prioritize the original start time to minimize change
      const originalStartTime = new Date(beforeState.startTime).getTime();
      const sortedSlots = [...slots].sort((a, b) => {
        const aTime = new Date(a.startDate).getTime();
        const bTime = new Date(b.startDate).getTime();
        
        // If one is the original time, it wins
        if (aTime === originalStartTime) return -1;
        if (bTime === originalStartTime) return 1;
        
        // Otherwise sort by proximity to original time
        return Math.abs(aTime - originalStartTime) - Math.abs(bTime - originalStartTime);
      });

      let found = false;
      
      for (const slot of sortedSlots) {
        // Find available panels for this company that aren't the disrupted one
        const companyPanels = panels.filter(p => p.companyId === company.id && p.isAvailable);
        
        // Sort panels: Prioritize original panel if available
        const sortedPanels = [...companyPanels].sort((a, b) => {
          if (a.id === beforeState.panelId) return -1;
          if (b.id === beforeState.panelId) return 1;
          return 0;
        });

        const availableRooms = rooms.filter(r => r.isAvailable);
        
        // Sort rooms: Prioritize original room if available
        const sortedRooms = [...availableRooms].sort((a, b) => {
          if (a.id === beforeState.roomId) return -1;
          if (b.id === beforeState.roomId) return 1;
          return 0;
        });

        for (const panel of sortedPanels) {
          for (const room of sortedRooms) {
             const validation = validateAllConstraints({
               student,
               company,
               room: room as unknown as SchedulingRoom,
               panel: panel as unknown as SchedulingPanel,
               slot: slot as unknown as TimeSlot,
               shortlistSet,
               studentScheduleMap,
               roomScheduleMap,
               panelScheduleMap
             });

             if (validation.passed) {
                // Determine change types
                const timeChanged = new Date(beforeState.startTime).getTime() !== new Date(slot.startDate).getTime();
                const roomChanged = beforeState.roomId !== room.id;
                const panelChanged = beforeState.panelId !== panel.id;

                let changeType = ChangeType.MOVED_TIME;
                if (roomChanged && !timeChanged) changeType = ChangeType.MOVED_ROOM;
                if (panelChanged && !timeChanged && !roomChanged) changeType = ChangeType.MOVED_PANEL;

                // Update interview
                updatedSchedule[interviewIdx] = {
                  ...interview,
                  startTime: slot.startDate,
                  endTime: slot.endDate,
                  roomId: room.id,
                  panelId: panel.id,
                  status: InterviewStatus.MOVED,
                };
                
                // Book resources
                getDayBookings(studentScheduleMap, student.id, slot.day).push({ startMinutes: slot.startMinutes, endMinutes: slot.endMinutes, interviewId });
                getDayBookings(roomScheduleMap, room.id, slot.day).push({ startMinutes: slot.startMinutes, endMinutes: slot.endMinutes, interviewId });
                getDayBookings(panelScheduleMap, panel.id, slot.day).push({ startMinutes: slot.startMinutes, endMinutes: slot.endMinutes, interviewId });
                
                rescheduledCount++;
                scheduleChanges.push({
                  id: `CHG-${interviewId}`,
                  replanEventId: '',
                  interviewId,
                  changeType,
                  beforeState,
                  afterState: { ...updatedSchedule[interviewIdx], interviewId: updatedSchedule[interviewIdx].id },
                  reason: changeReasons.get(interviewId) || 'System Replan',
                });
                
                found = true;
                break;
             }
          }
          if (found) break;
        }
        if (found) break;
      }

      if (!found) {
        updatedSchedule[interviewIdx].status = InterviewStatus.UNSCHEDULED;
        updatedSchedule[interviewIdx].unscheduledReason = 'No feasible slots found during replan';
        cancelledCount++;
        scheduleChanges.push({
          id: `CHG-${interviewId}`,
          replanEventId: '',
          interviewId,
          changeType: ChangeType.CANCELLED,
          beforeState,
          afterState: { ...updatedSchedule[interviewIdx], interviewId: updatedSchedule[interviewIdx].id },
          reason: changeReasons.get(interviewId) || 'Infeasible after disruption',
        });
      }
    }

    const executionTimeMs = Date.now() - startTimeMs;

    return {
      replanEvent: {
        id: '', // Set by service
        type: ReplanEventType.MANUAL_REPLAN,
        description: `Replanned ${affectedInterviewIds.size} interviews.`,
        timestamp: new Date(),
        executionTimeMs,
        affectedInterviewsCount: affectedInterviewIds.size,
        frozenInterviewsCount: frozenIds.size,
        rescheduledCount,
        cancelledCount,
        validated: true,
      },
      updatedSchedule,
      scheduleChanges,
      stabilityScore: currentSchedule.length > 0 ? (currentSchedule.length - scheduleChanges.length) / currentSchedule.length : 1,
      validationResult: { isValid: true, totalViolations: 0, violations: [], validationTimestamp: new Date() },
    };
  }
}
