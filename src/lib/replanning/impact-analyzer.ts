import { ScheduledInterview } from '../scheduling/types';
import { DisruptionInput, ImpactAnalysis } from './types';
import { DisruptionAnalyzer } from './disruption';

export class ImpactAnalyzer {
  static analyze(
    interviews: ScheduledInterview[],
    disruption: DisruptionInput
  ): ImpactAnalysis {
    return DisruptionAnalyzer.identifyAffectedInterviews(interviews, disruption);
  }

  static getSummary(impact: ImpactAnalysis) {
    return {
      totalInterviews: impact.totalAffectedInterviews,
      totalStudents: impact.totalAffectedStudents,
      totalRooms: impact.affectedRoomIds.length,
      totalPanels: impact.affectedPanelIds.length,
      totalCompanies: impact.affectedCompanyIds.length,
    };
  }
}
