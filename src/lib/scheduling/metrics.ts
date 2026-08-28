import {
  ScheduledInterview,
  UnscheduledInterview,
  SchedulingConflict,
  SchedulingRoom,
  SchedulingPanel,
  SchedulingCompany,
  SchedulingMetrics,
  RoomUtilizationMetric,
  PanelUtilizationMetric,
} from './types';
import { timeStringToMinutes } from './slot-generator';

export interface DetailedScheduleMetrics extends SchedulingMetrics {
  totalRequiredInterviews: number;
  scheduledInterviews: number;
  unscheduledInterviews: number;
  schedulingSuccessRate: number;
  overallRoomUtilization: number;
  overallPanelUtilization: number;
  averageStudentWaitingTimeMinutes: number;
  replanChurnPercentage: number;
  hasReplanBeenExecuted: boolean;
  replanEventsCount: number;
  changedInterviewsCount: number;
  activeConflictsCount: number;
  resolvedConflictsCount: number;
  unscheduledReasonBreakdown: Record<string, number>;
  conflictsByType: {
    studentConflicts: number;
    roomConflicts: number;
    panelConflicts: number;
    otherConflicts: number;
  };
}

export class ScheduleMetricsCalculator {
  /**
   * Computes real, empirical scheduling metrics directly from scheduled interviews and dataset entities.
   */
  static calculate(params: {
    scheduled: ScheduledInterview[];
    unscheduled: UnscheduledInterview[];
    conflicts: SchedulingConflict[];
    rooms: SchedulingRoom[];
    panels: SchedulingPanel[];
    companies: Map<string, SchedulingCompany>;
    replanEventsCount?: number;
    changedInterviewsCount?: number;
  }): DetailedScheduleMetrics {
    const {
      scheduled,
      unscheduled,
      conflicts,
      rooms,
      panels,
      companies,
      replanEventsCount = 0,
      changedInterviewsCount = 0,
    } = params;

    const scheduledCount = scheduled.length;
    const unscheduledCount = unscheduled.length;
    const totalRequiredInterviews = scheduledCount + unscheduledCount;

    // A. Scheduling Success Rate
    const schedulingSuccessRate =
      totalRequiredInterviews > 0
        ? Number(((scheduledCount / totalRequiredInterviews) * 100).toFixed(2))
        : 100;

    // B. Unscheduled Breakdown by Reason
    const unscheduledReasonBreakdown: Record<string, number> = {};
    for (const item of unscheduled) {
      const reasonKey = item.reason || 'Unspecified constraint';
      unscheduledReasonBreakdown[reasonKey] = (unscheduledReasonBreakdown[reasonKey] || 0) + 1;
    }

    // C. Conflicts Breakdown
    const activeConflicts = conflicts.filter((c) => c.status === 'ACTIVE');
    const resolvedConflicts = conflicts.filter((c) => c.status === 'RESOLVED');

    const studentConflicts = activeConflicts.filter((c) => c.type === 'STUDENT_OVERLAP').length;
    const roomConflicts = activeConflicts.filter(
      (c) => c.type === 'ROOM_OVERLAP' || c.type === 'UNAVAILABLE_ROOM'
    ).length;
    const panelConflicts = activeConflicts.filter(
      (c) => c.type === 'PANEL_OVERLAP' || c.type === 'INACTIVE_PANEL'
    ).length;
    const otherConflicts = activeConflicts.length - (studentConflicts + roomConflicts + panelConflicts);

    // D. Room Utilization Calculation
    // Occupied Room Time = Sum of interview durations across available rooms
    // Available Room Time = Operating minutes per day (09:00 to 18:00 = 540m) * 4 days * available rooms count
    let totalOccupiedRoomMinutes = 0;
    const roomBookingCounts = new Map<string, { count: number; minutes: number }>();

    for (const inv of scheduled) {
      const startMs = typeof inv.startTime === 'string' ? new Date(inv.startTime).getTime() : inv.startTime.getTime();
      const endMs = typeof inv.endTime === 'string' ? new Date(inv.endTime).getTime() : inv.endTime.getTime();
      const durationMins = Math.max(15, Math.round((endMs - startMs) / (60 * 1000)));

      totalOccupiedRoomMinutes += durationMins;

      const current = roomBookingCounts.get(inv.roomId) || { count: 0, minutes: 0 };
      roomBookingCounts.set(inv.roomId, {
        count: current.count + 1,
        minutes: current.minutes + durationMins,
      });
    }

    const availableRooms = rooms.filter((r) => r.available);
    const DAILY_ROOM_OPERATING_MINUTES = 540; // 09:00 to 18:00
    const TOTAL_DAYS = 4;
    const totalAvailableRoomMinutes = Math.max(1, availableRooms.length * DAILY_ROOM_OPERATING_MINUTES * TOTAL_DAYS);

    const overallRoomUtilization = Number(
      Math.min(100, (totalOccupiedRoomMinutes / totalAvailableRoomMinutes) * 100).toFixed(2)
    );

    const roomUtilization: Record<string, RoomUtilizationMetric> = {};
    for (const room of rooms) {
      const usage = roomBookingCounts.get(room.id) || { count: 0, minutes: 0 };
      const roomCapacityMins = DAILY_ROOM_OPERATING_MINUTES * TOTAL_DAYS;
      const rate = room.available
        ? Number(Math.min(100, (usage.minutes / roomCapacityMins) * 100).toFixed(1))
        : 0;

      roomUtilization[room.id] = {
        roomName: room.name,
        totalSlots: 40, // 10 slots x 4 days
        occupiedSlots: usage.count,
        utilizationRate: rate,
      };
    }

    // E. Panel Utilization Calculation
    let totalOccupiedPanelMinutes = 0;
    const panelBookingCounts = new Map<string, { count: number; minutes: number }>();

    for (const inv of scheduled) {
      const startMs = typeof inv.startTime === 'string' ? new Date(inv.startTime).getTime() : inv.startTime.getTime();
      const endMs = typeof inv.endTime === 'string' ? new Date(inv.endTime).getTime() : inv.endTime.getTime();
      const durationMins = Math.max(15, Math.round((endMs - startMs) / (60 * 1000)));

      totalOccupiedPanelMinutes += durationMins;

      const current = panelBookingCounts.get(inv.panelId) || { count: 0, minutes: 0 };
      panelBookingCounts.set(inv.panelId, {
        count: current.count + 1,
        minutes: current.minutes + durationMins,
      });
    }

    const activePanels = panels.filter((p) => p.active);
    let totalAvailablePanelMinutes = 0;
    for (const panel of activePanels) {
      const comp = companies.get(panel.companyId);
      if (comp) {
        const startM = timeStringToMinutes(comp.startTime || '09:00');
        const endM = timeStringToMinutes(comp.endTime || '18:00');
        totalAvailablePanelMinutes += Math.max(60, endM - startM);
      } else {
        totalAvailablePanelMinutes += 540;
      }
    }
    totalAvailablePanelMinutes = Math.max(1, totalAvailablePanelMinutes);

    const overallPanelUtilization = Number(
      Math.min(100, (totalOccupiedPanelMinutes / totalAvailablePanelMinutes) * 100).toFixed(2)
    );

    const panelUtilization: Record<string, PanelUtilizationMetric> = {};
    for (const panel of panels) {
      const comp = companies.get(panel.companyId);
      const usage = panelBookingCounts.get(panel.id) || { count: 0, minutes: 0 };
      panelUtilization[panel.id] = {
        panelName: panel.name,
        companyName: comp?.name || 'Unknown Company',
        scheduledInterviews: usage.count,
        totalHours: Number((usage.minutes / 60).toFixed(1)),
      };
    }

    // F. Average Student Waiting Time Calculation
    // Calculate gap between consecutive interviews on the same day for students with multiple interviews
    const studentDayInterviews = new Map<string, Map<number, ScheduledInterview[]>>();
    for (const inv of scheduled) {
      if (!studentDayInterviews.has(inv.studentId)) {
        studentDayInterviews.set(inv.studentId, new Map());
      }
      const dayMap = studentDayInterviews.get(inv.studentId)!;
      if (!dayMap.has(inv.day)) {
        dayMap.set(inv.day, []);
      }
      dayMap.get(inv.day)!.push(inv);
    }

    const waitingTimesMinutes: number[] = [];

    for (const [_studentId, dayMap] of studentDayInterviews.entries()) {
      for (const [_day, dayList] of dayMap.entries()) {
        if (dayList.length > 1) {
          const sorted = [...dayList].sort((a, b) => {
            const startA = typeof a.startTime === 'string' ? new Date(a.startTime).getTime() : a.startTime.getTime();
            const startB = typeof b.startTime === 'string' ? new Date(b.startTime).getTime() : b.startTime.getTime();
            return startA - startB;
          });

          for (let i = 0; i < sorted.length - 1; i++) {
            const currentEnd = typeof sorted[i].endTime === 'string' ? new Date(sorted[i].endTime).getTime() : sorted[i].endTime.getTime();
            const nextStart = typeof sorted[i + 1].startTime === 'string' ? new Date(sorted[i + 1].startTime).getTime() : sorted[i + 1].startTime.getTime();
            const gapMinutes = Math.max(0, Math.round((nextStart - currentEnd) / (60 * 1000)));
            waitingTimesMinutes.push(gapMinutes);
          }
        }
      }
    }

    const totalWaitingTime = waitingTimesMinutes.reduce((sum, val) => sum + val, 0);
    const averageStudentWaitingTimeMinutes =
      waitingTimesMinutes.length > 0 ? Number((totalWaitingTime / waitingTimesMinutes.length).toFixed(1)) : 0;
    const maximumStudentWaitingTime =
      waitingTimesMinutes.length > 0 ? Math.max(...waitingTimesMinutes) : 0;

    // G. Replan Churn Calculation
    const hasReplanBeenExecuted = replanEventsCount > 0;
    const replanChurnPercentage =
      hasReplanBeenExecuted && scheduledCount > 0
        ? Number(((changedInterviewsCount / scheduledCount) * 100).toFixed(2))
        : 0;

    // Interviews by Day Distribution
    const interviewsByDay: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const inv of scheduled) {
      interviewsByDay[inv.day] = (interviewsByDay[inv.day] || 0) + 1;
    }

    // Interviews by Priority Tier
    const interviewsByCompanyTier: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
    for (const inv of scheduled) {
      const comp = companies.get(inv.companyId);
      const tier = comp?.priorityTier || 1;
      interviewsByCompanyTier[tier] = (interviewsByCompanyTier[tier] || 0) + 1;
    }

    return {
      totalRequiredInterviews,
      scheduledInterviews: scheduledCount,
      unscheduledInterviews: unscheduledCount,
      schedulingSuccessRate,
      totalCandidateInterviews: totalRequiredInterviews,
      scheduled: scheduledCount,
      unscheduled: unscheduledCount,
      studentConflicts,
      roomConflicts,
      panelConflicts,
      averageStudentWaitingTime: averageStudentWaitingTimeMinutes,
      averageStudentWaitingTimeMinutes,
      maximumStudentWaitingTime,
      overallRoomUtilization,
      overallPanelUtilization,
      replanChurnPercentage,
      hasReplanBeenExecuted,
      replanEventsCount,
      changedInterviewsCount,
      activeConflictsCount: activeConflicts.length,
      resolvedConflictsCount: resolvedConflicts.length,
      unscheduledReasonBreakdown,
      conflictsByType: {
        studentConflicts,
        roomConflicts,
        panelConflicts,
        otherConflicts,
      },
      roomUtilization,
      panelUtilization,
      interviewsByDay,
      interviewsByCompanyTier,
    };
  }
}
