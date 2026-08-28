import { ScheduledInterview, TimeSlot } from '../scheduling/types';

export class ReplanScorer {
  /**
   * Scoring formula:
   * +100 if interview is moved (any change to assignment)
   * +40 if time changes
   * +25 if room changes
   * +25 if panel changes
   * +10 per additional waiting interval
   * 
   * Lower score is better (less disruption).
   */
  static calculateDisruptionScore(
    original: ScheduledInterview,
    candidate: {
      startTime: Date;
      endTime: Date;
      roomId: string;
      panelId: string;
    },
    originalWaitingIntervals: number = 0,
    newWaitingIntervals: number = 0
  ): number {
    let score = 0;

    const timeChanged = original.startTime.getTime() !== candidate.startTime.getTime();
    const roomChanged = original.roomId !== candidate.roomId;
    const panelChanged = original.panelId !== candidate.panelId;

    if (timeChanged || roomChanged || panelChanged) {
      score += 100; // BASE MOVE PENALTY
    }

    if (timeChanged) {
      score += 40;
    }

    if (roomChanged) {
      score += 25;
    }

    if (panelChanged) {
      score += 25;
    }

    const additionalWaiting = Math.max(0, newWaitingIntervals - originalWaitingIntervals);
    score += additionalWaiting * 10;

    return score;
  }
}
