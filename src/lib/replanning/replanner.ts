import {
  ScheduledInterview,
  SchedulingStudent,
  SchedulingCompany,
  SchedulingRoom,
  SchedulingPanel,
} from '../scheduling/types';
import { DisruptionInput, ReplanResult, ReplanChange, ReplanAuditEntry } from './types';
import { ImpactAnalyzer } from './impact-analyzer';
import { CandidateMover } from './candidate-mover';
import { ConflictDetector } from '../scheduling/conflict-detector';

export class Replanner {
  private auditLog: ReplanAuditEntry[] = [];
  private currentSchedule: ScheduledInterview[] = [];
  private unaffectedInterviews: ScheduledInterview[] = [];
  private affectedInterviews: ScheduledInterview[] = [];
  private movedInterviews: ScheduledInterview[] = [];
  private unscheduledInterviews: ScheduledInterview[] = [];
  private changes: ReplanChange[] = [];

  constructor(
    private allInterviews: ScheduledInterview[],
    private allStudents: Map<string, SchedulingStudent>,
    private allCompanies: Map<string, SchedulingCompany>,
    private allRooms: SchedulingRoom[],
    private allPanels: SchedulingPanel[],
    private shortlistSet: Set<string>
  ) {
    this.currentSchedule = [...allInterviews];
  }

  private addAudit(message: string, level: 'INFO' | 'WARNING' | 'ERROR' | 'SUCCESS' = 'INFO', details?: any) {
    this.auditLog.push({
      timestamp: new Date().toLocaleTimeString(),
      message,
      level,
      details,
    });
  }

  async execute(disruption: DisruptionInput): Promise<ReplanResult> {
    const startTime = Date.now();
    const replanId = `REPLAN-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    this.addAudit(`Starting replan process for ${disruption.type}`, 'INFO', disruption);
    this.addAudit(`Reason: ${disruption.reason}`);

    // 1. Identify affected interviews
    const scopedInterviews = (disruption.day !== undefined && disruption.day !== null)
      ? this.allInterviews.filter((inv) => inv.day === Number(disruption.day))
      : this.allInterviews;

    console.log('[DEBUG REPLANNER SCOPE]', { disruptionDay: disruption.day, scopedLength: scopedInterviews.length, allLength: this.allInterviews.length });

    const impact = ImpactAnalyzer.analyze(scopedInterviews, disruption);
    this.affectedInterviews = impact.affectedInterviews;
    this.unaffectedInterviews = scopedInterviews.filter((inv) => !impact.affectedInterviewIds.includes(inv.id));

    this.addAudit(`Identified ${impact.totalAffectedInterviews} affected interviews out of ${scopedInterviews.length} total scheduled.`, 'INFO');
    this.addAudit(`Freezing ${this.unaffectedInterviews.length} unaffected interviews.`, 'SUCCESS');

    const withdrawnSet = new Set(
      disruption.studentIds || (disruption.studentId ? [disruption.studentId] : [])
    );

    // 2. Prepare queue of interviews to re-schedule
    let queue = [...this.affectedInterviews];
    let workingSchedule = [...this.unaffectedInterviews];

    // Sort queue by priority: higher priority companies first
    queue.sort((a, b) => {
      const compA = this.allCompanies.get(a.companyId);
      const compB = this.allCompanies.get(b.companyId);
      return (compA?.priorityTier || 3) - (compB?.priorityTier || 3);
    });

    // 3. Process the queue
    while (queue.length > 0) {
      const interview = queue.shift()!;

      // Handle Student Withdrawal Disruption explicitly
      if (withdrawnSet.has(interview.studentId)) {
        this.addAudit(`Student ${interview.student?.name || interview.studentId} is WITHDRAWN. Cancelling interview requirement ${interview.id}.`, 'WARNING');
        this.unscheduledInterviews.push(interview);
        this.changes.push({
          interviewId: interview.id,
          changeType: 'CANCELLED',
          reason: `Student ${interview.student?.name || interview.studentId} withdrawn from placements: ${disruption.reason}`,
          studentId: interview.studentId,
          companyId: interview.companyId,
          studentName: interview.student?.name || this.allStudents.get(interview.studentId)?.name,
          companyName: interview.company?.name || this.allCompanies.get(interview.companyId)?.name,
          oldRoomId: interview.roomId,
          oldPanelId: interview.panelId,
          oldStartTime: interview.startTime,
          oldEndTime: interview.endTime,
        });
        continue;
      }

      this.addAudit(`Attempting to find alternative for ${interview.student?.name || interview.studentId} (${interview.company?.name || interview.companyId})`);

      const bestMove = CandidateMover.findBestAlternative(
        interview,
        workingSchedule,
        this.allRooms,
        this.allPanels,
        this.allCompanies,
        this.allStudents,
        this.shortlistSet,
        disruption
      );

      if (bestMove) {
        const moveType = this.determineChangeType(interview, bestMove);

        this.addAudit(`Moved to ${bestMove.newSlot.startTime} in ${bestMove.newRoom.name} via ${moveType}`, 'SUCCESS');

        const newInterview: ScheduledInterview = {
          ...interview,
          startTime: bestMove.newSlot.startDate,
          endTime: bestMove.newSlot.endDate,
          roomId: bestMove.newRoom.id,
          panelId: bestMove.newPanel.id,
          room: bestMove.newRoom,
          panel: bestMove.newPanel,
        };

        workingSchedule.push(newInterview);
        this.movedInterviews.push(newInterview);

        this.changes.push({
          interviewId: interview.id,
          changeType: moveType,
          oldRoomId: interview.roomId,
          newRoomId: bestMove.newRoom.id,
          oldPanelId: interview.panelId,
          newPanelId: bestMove.newPanel.id,
          oldStartTime: interview.startTime,
          newStartTime: bestMove.newSlot.startDate,
          oldEndTime: interview.endTime,
          newEndTime: bestMove.newSlot.endDate,
          reason: disruption.reason,
          studentId: interview.studentId,
          companyId: interview.companyId,
          studentName: interview.student?.name || this.allStudents.get(interview.studentId)?.name,
          companyName: interview.company?.name || this.allCompanies.get(interview.companyId)?.name,
          oldRoomName: interview.room?.name || this.allRooms.find((r) => r.id === interview.roomId)?.name,
          newRoomName: bestMove.newRoom.name,
          oldPanelName: interview.panel?.name || this.allPanels.find((p) => p.id === interview.panelId)?.name,
          newPanelName: bestMove.newPanel.name,
        });
      } else {
        this.addAudit(`Failed to find feasible alternative for ${interview.id}. Marking as unscheduled.`, 'ERROR');
        this.unscheduledInterviews.push(interview);
        this.changes.push({
          interviewId: interview.id,
          changeType: 'UNSCHEDULED',
          reason: `No feasible alternative found after disruption: ${disruption.reason}`,
          studentId: interview.studentId,
          companyId: interview.companyId,
          studentName: interview.student?.name || this.allStudents.get(interview.studentId)?.name,
          companyName: interview.company?.name || this.allCompanies.get(interview.companyId)?.name,
        });
      }
    }

    // 4. Validate complete schedule
    const finalInterviews = [...workingSchedule];
    const conflicts = ConflictDetector.detectAllConflicts({
      interviews: finalInterviews,
      students: this.allStudents,
      companies: this.allCompanies,
      rooms: new Map(this.allRooms.map((r) => [r.id, r])),
      panels: new Map(this.allPanels.map((p) => [p.id, p])),
      shortlistSet: this.shortlistSet,
    });

    const isValid = conflicts.length === 0;
    this.addAudit(isValid ? 'Schedule validation PASSED.' : 'Schedule validation FAILED.', isValid ? 'SUCCESS' : 'ERROR', conflicts);

    // 5. Final Result
    const totalScheduled = scopedInterviews.length;
    const movedCount = this.movedInterviews.length;
    const unscheduledCount = this.unscheduledInterviews.length;
    const totalChanges = this.changes.length;
    const churn = totalScheduled > 0 ? (totalChanges / totalScheduled) * 100 : 0;

    const unchangedIds = [
      ...this.unaffectedInterviews.map((i) => i.id),
      ...this.changes.filter((c) => c.changeType === 'UNCHANGED').map((c) => c.interviewId),
    ];

    return {
      replanId,
      trigger: disruption,
      affectedInterviews: impact.affectedInterviewIds,
      unchangedInterviews: unchangedIds,
      movedInterviews: this.changes.filter((c) => c.changeType === 'TIME_SHIFT' || c.changeType === 'ROOM_SWAP' || c.changeType === 'PANEL_REASSIGN').map((c) => c.interviewId),
      cancelledInterviews: this.changes.filter((c) => c.changeType === 'CANCELLED').map((c) => c.interviewId),
      unscheduledInterviews: this.changes.filter((c) => c.changeType === 'UNSCHEDULED').map((c) => c.interviewId),
      totalAffectedInterviews: impact.totalAffectedInterviews,
      totalUnchangedInterviews: unchangedIds.length,
      affectedRoomIds: impact.affectedRoomIds,
      affectedPanelIds: impact.affectedPanelIds,
      affectedStudentIds: impact.affectedStudentIds,
      changes: this.changes,
      totalChanges,
      totalScheduledInterviews: totalScheduled,
      totalDisruptionScore: this.changes.reduce((acc, c) => acc + (c.changeType === 'UNSCHEDULED' ? 500 : 100), 0),
      replanChurnPercentage: churn,
      validation: {
        isValid,
        errors: conflicts.map((c) => c.description),
      },
      auditLog: this.auditLog,
    };
  }

  private determineChangeType(original: ScheduledInterview, move: any): ReplanChange['changeType'] {
    const timeChanged = original.startTime.getTime() !== move.newSlot.startDate.getTime();
    const roomChanged = original.roomId !== move.newRoom.id;
    const panelChanged = original.panelId !== move.newPanel.id;

    if (timeChanged) return 'TIME_SHIFT';
    if (roomChanged) return 'ROOM_SWAP';
    if (panelChanged) return 'PANEL_REASSIGN';
    return 'UNCHANGED';
  }
}
