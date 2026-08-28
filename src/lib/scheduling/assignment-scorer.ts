import {
  SchedulingCompany,
  SchedulingStudent,
  SchedulingRoom,
  SchedulingPanel,
  TimeSlot,
  CandidateAssignment,
} from './types';
import { timeStringToMinutes } from './slot-generator';
import { IntervalBooking } from './constraints';

/**
 * Calculates a deterministic priority score for a student-company candidate pair.
 * Higher score means the pair is more constrained and should be scheduled first.
 * 
 * SCORING RATIONALE & FORMULA:
 * 1. Company Priority Tier (Weight: 1000, 500, 100)
 *    - Tier 1 recruiters have stricter campus SLAs and higher student demand.
 * 2. Resource Scarcity - Available Panels (Weight: (10 - activePanels) * 50)
 *    - Companies with fewer panels have a narrower scheduling bottleneck.
 * 3. Shortlist Demand Pressure (Weight: shortlistCount * 10)
 *    - High-volume shortlists require immediate slot allocation to avoid late-day overflow.
 * 4. Interview Duration Constraint (Weight: duration * 2)
 *    - Longer interviews (e.g. 60 min vs 30 min) are harder to pack into remaining gaps.
 * 5. Operating Window Tightness (Weight: (480 / windowMinutes) * 100)
 *    - A company open for only 4 hours is much more constrained than one open for 9 hours.
 * 6. Student Multi-Shortlist Contention (Weight: studentShortlistCount * 75)
 *    - Students shortlisted by 3+ companies create multi-day/same-day contention across companies.
 */
export function calculateCandidatePriorityScore(params: {
  student: SchedulingStudent;
  company: SchedulingCompany;
  companyActivePanelsCount: number;
  companyShortlistCount: number;
  studentShortlistCount: number;
}): number {
  const { student, company, companyActivePanelsCount, companyShortlistCount, studentShortlistCount } = params;

  // 1. Tier Score
  const tierScore = company.priorityTier === 1 ? 1000 : company.priorityTier === 2 ? 500 : 100;

  // 2. Resource Scarcity (Panels)
  const panelScarcityScore = Math.max(0, 10 - companyActivePanelsCount) * 50;

  // 3. Shortlist Demand
  const demandScore = companyShortlistCount * 10;

  // 4. Duration Constraint
  const durationScore = (company.interviewDuration || 45) * 2;

  // 5. Operating Window Tightness
  const windowStart = timeStringToMinutes(company.startTime || '09:00');
  const windowEnd = timeStringToMinutes(company.endTime || '18:00');
  const windowMinutes = Math.max(60, windowEnd - windowStart);
  const tightnessScore = Math.round((480 / windowMinutes) * 100);

  // 6. Student Contention
  const contentionScore = studentShortlistCount * 75;

  // 7. Student CGPA priority (slight deterministic weight for merit)
  const cgpaScore = Math.round(student.cgpa * 10);

  return tierScore + panelScarcityScore + demandScore + durationScore + tightnessScore + contentionScore + cgpaScore;
}

/**
 * Scores a valid candidate assignment (slot, room, panel) to pick the best option.
 * 
 * SCORING RATIONALE:
 * - Tier Bonus: Higher tier companies receive priority in prime earlier slots.
 * - Waiting Time: Minimizes dead time between a student's interviews on the same day.
 * - Room Utilization Balance: Evenly distributes interviews across available rooms to prevent room wear and bottlenecks.
 * - Panel Utilization Balance: Distributes interviewing burden evenly across panel members.
 * - Early Slot Preference: Gives slight preference to earlier morning/midday slots to preserve afternoon flexibility.
 */
export function scoreSlotAssignment(params: {
  student: SchedulingStudent;
  company: SchedulingCompany;
  room: SchedulingRoom;
  panel: SchedulingPanel;
  slot: TimeSlot;
  studentDayBookings: IntervalBooking[];
  roomBookingCount: number;
  panelBookingCount: number;
}): CandidateAssignment {
  const {
    student,
    company,
    room,
    panel,
    slot,
    studentDayBookings,
    roomBookingCount,
    panelBookingCount,
  } = params;

  // 1. Tier Bonus
  const tierBonus = (4 - company.priorityTier) * 100;

  // 2. Student Waiting Time Optimization
  // If the student has existing interviews on this day, calculate minimum gap to closest interview
  let waitingTimeScore = 50;
  if (studentDayBookings.length > 0) {
    let minGap = Infinity;
    for (const booking of studentDayBookings) {
      if (slot.startMinutes >= booking.endMinutes) {
        minGap = Math.min(minGap, slot.startMinutes - booking.endMinutes);
      } else if (slot.endMinutes <= booking.startMinutes) {
        minGap = Math.min(minGap, booking.startMinutes - slot.endMinutes);
      }
    }

    if (minGap === 0) {
      // Back-to-back is acceptable and compact (+40)
      waitingTimeScore = 40;
    } else if (minGap <= 60) {
      // 15-60 min gap is ideal for rest/preparation (+60)
      waitingTimeScore = 60;
    } else if (minGap <= 180) {
      // 1-3 hour gap (+20)
      waitingTimeScore = 20;
    } else {
      // Long gap (>3 hours) (-20)
      waitingTimeScore = -20;
    }
  }

  // 3. Room Utilization Balance (prefer rooms with fewer bookings)
  const roomBalanceScore = Math.max(0, 100 - roomBookingCount * 10);

  // 4. Panel Utilization Balance (prefer panels with fewer bookings)
  const panelBalanceScore = Math.max(0, 100 - panelBookingCount * 12);

  // 5. Early Slot Preference (earlier in operating window is better)
  // Window starts around 09:00 (540 min). Max slot is 18:00 (1080 min).
  const earlySlotBonus = Math.max(0, Math.round((1080 - slot.startMinutes) / 15));

  const totalScore = tierBonus + waitingTimeScore + roomBalanceScore + panelBalanceScore + earlySlotBonus;

  return {
    student,
    company,
    room,
    panel,
    slot,
    score: totalScore,
    scoreBreakdown: {
      tierBonus,
      waitingTimeScore,
      roomBalanceScore,
      panelBalanceScore,
      earlySlotBonus,
    },
  };
}
