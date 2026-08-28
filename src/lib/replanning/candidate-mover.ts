import {
  ScheduledInterview,
  SchedulingRoom,
  SchedulingPanel,
  SchedulingCompany,
  SchedulingStudent,
  TimeSlot,
} from '../scheduling/types';
import { generateCompanyTimeSlots, timeStringToMinutes, minutesToTimeString } from '../scheduling/slot-generator';
import { validateAllConstraints, IntervalBooking } from '../scheduling/constraint-validator';
import { ReplanScorer } from './replan-scorer';
import { DisruptionInput } from './types';

export interface CandidateMove {
  interview: ScheduledInterview;
  newSlot: TimeSlot;
  newRoom: SchedulingRoom;
  newPanel: SchedulingPanel;
  disruptionScore: number;
}

export class CandidateMover {
  static findBestAlternative(
    interview: ScheduledInterview,
    currentSchedule: ScheduledInterview[],
    allRooms: SchedulingRoom[],
    allPanels: SchedulingPanel[],
    allCompanies: Map<string, SchedulingCompany>,
    allStudents: Map<string, SchedulingStudent>,
    shortlistSet: Set<string>,
    disruption?: DisruptionInput
  ): CandidateMove | null {
    const student = allStudents.get(interview.studentId);
    const originalCompany = allCompanies.get(interview.companyId);
    if (!student || !originalCompany) return null;

    // Clone company object so we can apply company delay operating window shift for candidate slot generation
    let effectiveCompany: SchedulingCompany = { ...originalCompany };

    if (
      disruption &&
      (disruption.type === 'COMPANY_DELAY' || disruption.type === 'COMPANY_LATE') &&
      disruption.companyId === originalCompany.id &&
      disruption.delayMinutes
    ) {
      const origStartM = timeStringToMinutes(originalCompany.startTime || '09:00');
      const delayedStartM = origStartM + disruption.delayMinutes;
      effectiveCompany.startTime = minutesToTimeString(delayedStartM);
    }

    // 1. Generate all candidate slots for this company under effective operating window
    const candidateSlots = generateCompanyTimeSlots(effectiveCompany);

    // 2. Filter available rooms (exclude room undergoing outage)
    const activeRooms = allRooms.filter((r) => {
      if (!r.available) return false;
      if (disruption && disruption.type === 'ROOM_UNAVAILABLE' && disruption.roomId && r.id === disruption.roomId) {
        return false;
      }
      return true;
    });

    // 3. Filter active panels belonging ONLY to this company (exclude panel undergoing outage)
    const companyPanels = allPanels.filter((p) => {
      if (p.companyId !== originalCompany.id) return false;
      if (!p.active) return false;
      if (disruption && disruption.type === 'PANEL_UNAVAILABLE' && disruption.panelId && p.id === disruption.panelId) {
        return false;
      }
      return true;
    });

    // 4. Build schedule maps for constraint validation
    const { studentMap, roomMap, panelMap } = this.buildScheduleMaps(currentSchedule);

    let bestMove: CandidateMove | null = null;
    let minScore = Infinity;

    // 5. Evaluate each candidate slot/room/panel combination
    for (const slot of candidateSlots) {
      for (const room of activeRooms) {
        for (const panel of companyPanels) {
          const validation = validateAllConstraints({
            student,
            company: effectiveCompany,
            room,
            panel,
            slot,
            shortlistSet,
            studentScheduleMap: studentMap,
            roomScheduleMap: roomMap,
            panelScheduleMap: panelMap,
          });

          if (validation.passed) {
            const score = ReplanScorer.calculateDisruptionScore(interview, {
              startTime: slot.startDate,
              endTime: slot.endDate,
              roomId: room.id,
              panelId: panel.id,
            });

            if (score < minScore) {
              minScore = score;
              bestMove = {
                interview,
                newSlot: slot,
                newRoom: room,
                newPanel: panel,
                disruptionScore: score,
              };
            }
          }
        }
      }
    }

    return bestMove;
  }

  private static buildScheduleMaps(interviews: ScheduledInterview[]) {
    const studentMap = new Map<string, Map<number, IntervalBooking[]>>();
    const roomMap = new Map<string, Map<number, IntervalBooking[]>>();
    const panelMap = new Map<string, Map<number, IntervalBooking[]>>();

    const addBooking = (map: Map<string, Map<number, IntervalBooking[]>>, id: string, day: number, booking: IntervalBooking) => {
      if (!map.has(id)) map.set(id, new Map());
      const dayMap = map.get(id)!;
      if (!dayMap.has(day)) dayMap.set(day, []);
      dayMap.get(day)!.push(booking);
    };

    for (const inv of interviews) {
      const startMinutes = inv.startTime.getUTCHours() * 60 + inv.startTime.getUTCMinutes();
      const endMinutes = inv.endTime.getUTCHours() * 60 + inv.endTime.getUTCMinutes();
      const day = inv.day;

      const booking: IntervalBooking = { startMinutes, endMinutes, interviewId: inv.id };

      addBooking(studentMap, inv.studentId, day, booking);
      if (inv.roomId) addBooking(roomMap, inv.roomId, day, booking);
      if (inv.panelId) addBooking(panelMap, inv.panelId, day, booking);
    }

    return { studentMap, roomMap, panelMap };
  }
}
