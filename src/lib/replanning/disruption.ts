import { ScheduledInterview } from '../scheduling/types';
import { DisruptionInput, ImpactAnalysis } from './types';

export class DisruptionAnalyzer {
  static identifyAffectedInterviews(
    interviews: ScheduledInterview[],
    disruption: DisruptionInput
  ): ImpactAnalysis {
    const affectedMap = new Map<string, ScheduledInterview>();

    const matchesDay = (inv: ScheduledInterview) =>
      disruption.day === undefined || disruption.day === null || inv.day === disruption.day;

    for (const inv of interviews) {
      // REQUIREMENT 9: Completed or immutable past interviews MUST NOT BE REPLANNED
      if (inv.status === 'COMPLETED' || inv.status === 'CANCELLED') {
        continue;
      }

      if (!matchesDay(inv)) continue;

      let isAffected = false;

      if (disruption.roomId && inv.roomId === disruption.roomId) {
        isAffected = true;
      }
      if (disruption.companyId && inv.companyId === disruption.companyId) {
        isAffected = true;
      }
      if (disruption.panelId && inv.panelId === disruption.panelId) {
        isAffected = true;
      }
      const withdrawnSet = new Set(disruption.studentIds || (disruption.studentId ? [disruption.studentId] : []));
      if (withdrawnSet.has(inv.studentId)) {
        isAffected = true;
      }
      if (disruption.manualInterviewIds && disruption.manualInterviewIds.includes(inv.id)) {
        isAffected = true;
      }

      if (isAffected) {
        affectedMap.set(inv.id, inv);
      }
    }

    const affected = Array.from(affectedMap.values());
    const affectedIds = affected.map((inv) => inv.id);
    const affectedStudentIds = Array.from(new Set(affected.map((inv) => inv.studentId)));
    const affectedRoomIds = Array.from(new Set(affected.map((inv) => inv.roomId).filter(Boolean)));
    const affectedPanelIds = Array.from(new Set(affected.map((inv) => inv.panelId).filter(Boolean)));
    const affectedCompanyIds = Array.from(new Set(affected.map((inv) => inv.companyId)));

    return {
      affectedInterviewIds: affectedIds,
      affectedStudentIds,
      affectedRoomIds,
      affectedPanelIds,
      affectedCompanyIds,
      totalAffectedInterviews: affected.length,
      totalAffectedStudents: affectedStudentIds.length,
      totalAffectedResources: affectedRoomIds.length + affectedPanelIds.length,
      affectedInterviews: affected,
    };
  }
}
