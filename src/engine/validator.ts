import { IScheduleValidatorContract, IMetricsCalculatorContract } from './validator.interface';
import { ScheduleValidationResult, ScheduleQualityMetrics, ReplanDiffMetrics } from '../types/metrics';
import { Interview, ScheduleChange, ChangeType } from '../types/domain';
import { ScheduleMetricsCalculator } from '../lib/scheduling/metrics';
import { placementRepository } from '../db/repository';
import { ScheduledInterview, SchedulingCompany, SchedulingConflict } from '../lib/scheduling/types';
import { deterministicScheduler } from '../lib/scheduling/scheduler';

export class ScheduleValidator implements IScheduleValidatorContract {
  async validate(schedule: Interview[]): Promise<ScheduleValidationResult> {
    const studentIntervals = new Map<string, Map<number, Array<{ id: string; start: number; end: number }>>>();
    const roomIntervals = new Map<string, Map<number, Array<{ id: string; start: number; end: number }>>>();
    const panelIntervals = new Map<string, Map<number, Array<{ id: string; start: number; end: number }>>>();
    const violations: any[] = [];

    for (const interview of schedule) {
      const start = new Date(interview.startTime).getUTCHours() * 60 + new Date(interview.startTime).getUTCMinutes();
      const end = new Date(interview.endTime).getUTCHours() * 60 + new Date(interview.endTime).getUTCMinutes();
      const day = interview.day;

      const checkOverlap = (
        map: Map<string, Map<number, Array<{ id: string; start: number; end: number }>>>,
        key: string,
        type: string
      ) => {
        if (!key) return;
        if (!map.has(key)) map.set(key, new Map());
        const days = map.get(key)!;
        if (!days.has(day)) days.set(day, []);
        const list = days.get(day)!;

        for (const item of list) {
          if (Math.max(start, item.start) < Math.min(end, item.end)) {
            violations.push({
              interviewId: interview.id,
              type,
              message: `${type}: Interview ${interview.id} overlaps with ${item.id} on Day ${day} (${start}-${end} vs ${item.start}-${item.end}).`,
            });
          }
        }
        list.push({ id: interview.id, start, end });
      };

      if (interview.studentId) checkOverlap(studentIntervals, interview.studentId, 'STUDENT_OVERLAP');
      if (interview.roomId) checkOverlap(roomIntervals, interview.roomId, 'ROOM_OVERLAP');
      if (interview.panelId) checkOverlap(panelIntervals, interview.panelId, 'PANEL_OVERLAP');
    }

    return {
      isValid: violations.length === 0,
      totalViolations: violations.length,
      violations,
      validationTimestamp: new Date(),
    };
  }
}

export class MetricsCalculator implements IMetricsCalculatorContract {
  async calculateScheduleMetrics(schedule: Interview[]): Promise<ScheduleQualityMetrics> {
    const repoRooms = await placementRepository.getRooms();
    const repoPanels = await placementRepository.getPanels();
    const repoCompanies = await placementRepository.getCompanies();
    const repoConflicts = await placementRepository.getConflicts();
    const repoUnscheduled = deterministicScheduler.getUnscheduledInterviews();

    const companyMap = new Map<string, SchedulingCompany>();
    for (const c of repoCompanies) {
      companyMap.set(c.id, {
        id: c.id,
        name: c.name,
        priorityTier: c.tier === 'TIER_1' ? 1 : c.tier === 'TIER_2' ? 2 : 3,
        cgpaCutoff: c.minCgpa,
        interviewDuration: c.interviewDurationMinutes,
        panelsCount: c.maxPanels,
        day: c.placementDay,
        startTime: c.operatingWindowStart,
        endTime: c.operatingWindowEnd,
        status: 'ACTIVE',
      });
    }

    const scheduledEngineInterviews: ScheduledInterview[] = schedule.map((inv) => ({
      id: inv.id,
      studentId: inv.studentId,
      companyId: inv.companyId,
      panelId: inv.panelId || '',
      roomId: inv.roomId || '',
      day: inv.day,
      startTime: typeof inv.startTime === 'string' ? new Date(inv.startTime) : inv.startTime,
      endTime: typeof inv.endTime === 'string' ? new Date(inv.endTime) : inv.endTime,
      status: inv.status as any,
    }));

    const rooms = repoRooms.map((r) => ({
      id: r.id,
      name: r.roomNumber,
      capacity: r.capacity,
      available: r.isAvailable,
    }));

    const panels = repoPanels.map((p) => ({
      id: p.id,
      name: p.name || `Panel ${p.panelNumber}`,
      companyId: p.companyId,
      active: p.isAvailable,
    }));

    const conflicts: SchedulingConflict[] = repoConflicts.map((c) => ({
      id: c.id,
      type: c.type as any,
      severity: c.severity as any,
      status: c.status as any,
      day: 1,
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      description: c.description,
      affectedInterviews: c.interviewId ? [c.interviewId] : [],
      recommendedAction: '',
      createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
    }));

    const calculated = ScheduleMetricsCalculator.calculate({
      scheduled: scheduledEngineInterviews,
      unscheduled: repoUnscheduled as any,
      conflicts,
      rooms,
      panels,
      companies: companyMap,
    });

    return {
      totalShortlistedSlots: calculated.totalRequiredInterviews,
      totalScheduledInterviews: calculated.scheduledInterviews,
      totalUnscheduledInterviews: calculated.unscheduledInterviews,
      schedulingFulfillmentRate: calculated.schedulingSuccessRate,
      roomUtilizationRate: calculated.overallRoomUtilization,
      panelUtilizationRate: calculated.overallPanelUtilization,
      studentConflictRate: calculated.activeConflictsCount,
      averageInterviewsPerStudent: calculated.averageStudentWaitingTimeMinutes,
      dayWiseDistribution: [1, 2, 3, 4].map((day) => ({
        day,
        scheduledCount: calculated.interviewsByDay[day] || 0,
        roomOccupancyRate: calculated.overallRoomUtilization,
        panelOccupancyRate: calculated.overallPanelUtilization,
      })),
    };
  }

  async calculateReplanDiff(
    before: Interview[],
    after: Interview[],
    changes: ScheduleChange[]
  ): Promise<ReplanDiffMetrics> {
    return {
      totalInterviewsBefore: before.length,
      totalInterviewsAfter: after.length,
      unaffectedCount: before.length - changes.length,
      timeShiftedCount: changes.filter((c) => c.changeType === ChangeType.MOVED_TIME).length,
      roomReassignedCount: changes.filter((c) => c.changeType === ChangeType.MOVED_ROOM).length,
      panelReassignedCount: changes.filter((c) => c.changeType === ChangeType.MOVED_PANEL).length,
      cancelledCount: changes.filter((c) => c.changeType === ChangeType.CANCELLED).length,
      stabilityIndex: before.length > 0 ? (before.length - changes.length) / before.length : 1.0,
      changes,
    };
  }
}
