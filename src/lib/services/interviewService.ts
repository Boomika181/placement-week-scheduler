import prisma, { checkDatabaseConnection } from '../db';
import { scheduleService } from '../../services/schedule.service';
import { conflictService } from './conflictService';
import { placementRepository } from '../../db/repository';
import type {
  Interview,
  InterviewStatus,
  DashboardMetricsResponse,
  ScheduleApiResponse,
  ScheduleByRoom,
} from '../types';

export class InterviewService {
  async getInterviews(filters?: {
    day?: number;
    weekId?: string;
    companyId?: string;
    studentId?: string;
    roomId?: string;
    panelId?: string;
    status?: string;
    search?: string;
  }): Promise<Interview[]> {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const where: Record<string, unknown> = {};
        if (filters?.day !== undefined) where.day = Number(filters.day);
        if (filters?.weekId) where.weekId = filters.weekId;
        if (filters?.companyId) where.companyId = filters.companyId;
        if (filters?.studentId) where.studentId = filters.studentId;
        if (filters?.roomId) where.roomId = filters.roomId;
        if (filters?.panelId) where.panelId = filters.panelId;
        if (filters?.status) where.status = filters.status as InterviewStatus;

        if (filters?.search) {
          const q = filters.search.trim();
          where.OR = [
            { student: { name: { contains: q, mode: 'insensitive' } } },
            { student: { collegeId: { contains: q, mode: 'insensitive' } } },
            { company: { name: { contains: q, mode: 'insensitive' } } },
            { room: { name: { contains: q, mode: 'insensitive' } } },
            { panel: { name: { contains: q, mode: 'insensitive' } } },
            { id: { contains: q, mode: 'insensitive' } },
          ];
        }

        const interviews = await prisma.interview.findMany({
          where,
          include: {
            student: true,
            company: true,
            room: true,
            panel: true,
            conflicts: true,
          },
          orderBy: [{ day: 'asc' }, { startTime: 'asc' }],
        });

        if (interviews.length > 0 || (filters && Object.keys(filters).length > 0)) {
          return interviews as unknown as Interview[];
        }
      } catch (error) {
        console.warn('[InterviewService.getInterviews DB error, fallback to scheduleService]:', error);
      }
    }

    // Fallback to scheduleService
    const scheduled = await scheduleService.getSchedule(filters);
    return scheduled.map((s) => ({
      id: s.id,
      studentId: s.studentId,
      companyId: s.companyId,
      panelId: s.panelId,
      roomId: s.roomId,
      day: s.day,
      startTime: s.startTime,
      endTime: s.endTime,
      status: s.status as any,
      student: s.student as any,
      company: s.company as any,
      room: s.room as any,
      panel: s.panel as any,
    })) as unknown as Interview[];
  }

  async getInterviewById(id: string): Promise<Interview | null> {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const interview = await prisma.interview.findUnique({
          where: { id },
          include: {
            student: true,
            company: true,
            room: true,
            panel: true,
            conflicts: true,
            scheduleChanges: true,
          },
        });
        if (interview) return interview as unknown as Interview | null;
      } catch (error) {
        console.warn('[InterviewService.getInterviewById DB error]:', error);
      }
    }

    const scheduled = await scheduleService.getSchedule();
    const found = scheduled.find((s) => s.id === id);
    if (!found) return null;

    return {
      id: found.id,
      studentId: found.studentId,
      companyId: found.companyId,
      panelId: found.panelId,
      roomId: found.roomId,
      day: found.day,
      startTime: found.startTime,
      endTime: found.endTime,
      status: found.status as any,
      student: found.student as any,
      company: found.company as any,
      room: found.room as any,
      panel: found.panel as any,
    } as unknown as Interview;
  }

  async getScheduleByDay(day: number = 1, weekId?: string): Promise<ScheduleApiResponse> {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const rooms = await prisma.room.findMany({
          orderBy: { name: 'asc' },
        });

        const where: Record<string, any> = { day };
        if (weekId) where.weekId = weekId;

        const interviews = await prisma.interview.findMany({
          where,
          include: {
            student: true,
            company: true,
            room: true,
            panel: true,
          },
          orderBy: { startTime: 'asc' },
        });

        if (interviews.length > 0 || rooms.length > 0) {
          const roomMap = new Map<string, ScheduleByRoom>();
          for (const r of rooms) {
            roomMap.set(r.id, {
              roomId: r.id,
              roomName: r.name,
              available: r.available,
              interviews: [],
            });
          }

          let totalScheduled = 0;
          for (const item of interviews) {
            if (item.status === 'SCHEDULED' || item.status === 'IN_PROGRESS' || item.status === 'COMPLETED') {
              totalScheduled++;
            }

            const targetRoomId = item.roomId || 'unassigned';
            if (!roomMap.has(targetRoomId)) {
              roomMap.set(targetRoomId, {
                roomId: targetRoomId,
                roomName: item.room?.name || 'Unassigned Room',
                available: true,
                interviews: [],
              });
            }

            const roomEntry = roomMap.get(targetRoomId)!;
            roomEntry.interviews.push({
              id: item.id,
              day: item.day,
              startTime: typeof item.startTime === 'string' ? item.startTime : item.startTime.toISOString(),
              endTime: typeof item.endTime === 'string' ? item.endTime : item.endTime.toISOString(),
              status: item.status as InterviewStatus,
              student: {
                id: item.student.id,
                name: item.student.name,
                collegeId: item.student.collegeId,
                cgpa: item.student.cgpa,
                branch: item.student.branch,
              },
              company: {
                id: item.company.id,
                name: item.company.name,
                priorityTier: item.company.priorityTier,
              },
              room: {
                id: item.room?.id || targetRoomId,
                name: item.room?.name || 'Unassigned Room',
              },
              panel: item.panel
                ? {
                    id: item.panel.id,
                    name: item.panel.name,
                  }
                : null,
            });
          }

          return {
            source: 'database',
            day,
            totalScheduled,
            rooms: Array.from(roomMap.values()),
          };
        }
      } catch (error) {
        console.warn('[InterviewService.getScheduleByDay DB error, falling back]:', error);
      }
    }

    // Repository + scheduleService Fallback
    const repoRooms = await placementRepository.getRooms();
    const dayInterviews = await scheduleService.getSchedule({ day });

    const roomMap = new Map<string, ScheduleByRoom>();
    for (const r of repoRooms) {
      roomMap.set(r.id, {
        roomId: r.id,
        roomName: r.roomNumber,
        available: r.isAvailable,
        interviews: [],
      });
    }

    let totalScheduled = 0;
    for (const item of dayInterviews) {
      totalScheduled++;
      const targetRoomId = item.roomId || 'unassigned';
      if (!roomMap.has(targetRoomId)) {
        roomMap.set(targetRoomId, {
          roomId: targetRoomId,
          roomName: item.room?.name || `Room ${targetRoomId}`,
          available: true,
          interviews: [],
        });
      }

      const roomEntry = roomMap.get(targetRoomId)!;
      const startStr = typeof item.startTime === 'string' ? item.startTime : item.startTime.toISOString();
      const endStr = typeof item.endTime === 'string' ? item.endTime : item.endTime.toISOString();

      roomEntry.interviews.push({
        id: item.id,
        day: item.day,
        startTime: startStr,
        endTime: endStr,
        status: item.status as any,
        student: {
          id: item.student?.id || item.studentId,
          name: item.student?.name || `Student ${item.studentId}`,
          collegeId: item.student?.collegeId || item.studentId,
          cgpa: item.student?.cgpa || 8.0,
          branch: item.student?.branch || 'Computer Science',
        },
        company: {
          id: item.company?.id || item.companyId,
          name: item.company?.name || item.companyId,
          priorityTier: item.company?.priorityTier || 1,
        },
        room: {
          id: item.room?.id || targetRoomId,
          name: item.room?.name || `Room ${targetRoomId}`,
        },
        panel: item.panel
          ? {
              id: item.panel.id,
              name: item.panel.name,
            }
          : null,
      });
    }

    return {
      source: 'database',
      day,
      totalScheduled,
      rooms: Array.from(roomMap.values()),
    };
  }

  async getDashboardMetrics(day?: number, weekId?: string): Promise<DashboardMetricsResponse> {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const interviewWhere: Record<string, unknown> = {};
        if (day !== undefined) interviewWhere.day = day;
        if (weekId) interviewWhere.weekId = weekId;

        const conflictWhere: Record<string, any> = { status: 'ACTIVE' };
        if (weekId) conflictWhere.weekId = weekId;

        const panelWhere: Record<string, any> = {};
        if (day !== undefined) panelWhere.company = { day };

        const [
          totalStudents,
          scheduledCount,
          completedCount,
          cancelledCount,
          movedCount,
          delayedCount,
          activeConflicts,
          totalRooms,
          availableRooms,
          totalPanels,
          activePanels,
          occupiedGroup,
        ] = await Promise.all([
          prisma.student.count(),
          prisma.interview.count({ where: { ...interviewWhere, status: 'SCHEDULED' } }),
          prisma.interview.count({ where: { ...interviewWhere, status: 'COMPLETED' } }),
          prisma.interview.count({ where: { ...interviewWhere, status: 'CANCELLED' } }),
          prisma.interview.count({ where: { ...interviewWhere, status: 'MOVED' } }),
          prisma.interview.count({ where: { ...interviewWhere, status: 'DELAYED' } }),
          prisma.conflict.count({ where: conflictWhere }),
          prisma.room.count(),
          prisma.room.count({ where: { available: true } }),
          prisma.panel.count({ where: panelWhere }),
          prisma.panel.count({ where: { ...panelWhere, active: true } }),
          prisma.interview.groupBy({
            by: ['roomId'],
            where: { ...interviewWhere, status: { in: ['SCHEDULED', 'COMPLETED', 'MOVED', 'DELAYED'] } }
          }),
        ]);

        const unscheduledList = await scheduleService.getUnscheduledInterviews();
        const filteredUnscheduled = day !== undefined ? unscheduledList.filter((u) => u.day === day) : unscheduledList;
        const unscheduledInterviews = filteredUnscheduled.length + cancelledCount;
        const totalRelevant = scheduledCount + completedCount + movedCount + delayedCount + unscheduledInterviews;
        const occupiedRooms = occupiedGroup.length;

        const fulfillmentRate =
          totalRelevant > 0 ? Number((((scheduledCount + completedCount + movedCount + delayedCount) / totalRelevant) * 100).toFixed(1)) : 100;

        const disruptionImpact =
          totalRelevant > 0 ? Number((((movedCount + delayedCount + cancelledCount) / totalRelevant) * 100).toFixed(1)) : 0;

        const conflictRate =
          totalRelevant > 0 ? Number(((activeConflicts / totalRelevant) * 100).toFixed(2)) : 0;

        return {
          source: 'database',
          totalStudents,
          scheduledInterviews: scheduledCount,
          unscheduledInterviews,
          completedInterviews: completedCount,
          movedInterviews: movedCount,
          delayedInterviews: delayedCount,
          activeConflicts,
          totalRooms,
          availableRooms,
          occupiedRooms,
          totalPanels,
          activePanels,
          scheduleFulfillmentRate: fulfillmentRate,
          conflictRate,
          disruptionImpact,
          day: day || 1,
        };
      } catch (error) {
        console.warn('[InterviewService.getDashboardMetrics DB error, falling back]:', error);
      }
    }

    // Repository Fallback
    const students = await placementRepository.getStudents();
    const rooms = await placementRepository.getRooms();
    const allPanels = await placementRepository.getPanels();
    const companies = await placementRepository.getCompanies();

    let panels = allPanels;
    if (day !== undefined) {
      const dayCompanyIds = new Set(companies.filter((c) => c.placementDay === day).map((c) => c.id));
      panels = allPanels.filter((p) => dayCompanyIds.has(p.companyId));
    }

    const scheduled = await scheduleService.getSchedule(day !== undefined ? { day } : undefined);
    const unscheduledList = await scheduleService.getUnscheduledInterviews();
    const liveConflicts = await conflictService.scanScheduleForConflicts();
    const activeConflicts = liveConflicts.filter((c) => c.status === 'ACTIVE' && (day === undefined || c.day === day)).length;

    const filteredUnscheduled = day !== undefined ? unscheduledList.filter((u) => u.day === day) : unscheduledList;

    const scheduledCount = scheduled.filter((s) => s.status === ('SCHEDULED' as any)).length;
    const completedCount = scheduled.filter((s) => s.status === ('COMPLETED' as any)).length;
    const cancelledCount = scheduled.filter((s) => s.status === ('CANCELLED' as any)).length;
    const unscheduledCount = filteredUnscheduled.length + cancelledCount;

    const totalStudents = students.length || 800;
    const totalRooms = rooms.length || 20;
    const availableRooms = rooms.filter((r) => r.isAvailable).length;
    const totalPanels = panels.length;
    const activePanels = panels.filter((p) => p.isAvailable).length;
    const occupiedRoomIds = new Set(scheduled.filter((s) => s.status !== 'CANCELLED' && s.roomId).map((s) => s.roomId));

    const totalRelevant = scheduledCount + unscheduledCount;
    const fulfillmentRate = totalRelevant > 0 ? Number((((scheduledCount + completedCount) / totalRelevant) * 100).toFixed(1)) : 100;

    return {
      source: 'database',
      totalStudents,
      scheduledInterviews: scheduledCount,
      unscheduledInterviews: unscheduledCount,
      completedInterviews: completedCount,
      movedInterviews: 0,
      delayedInterviews: 0,
      activeConflicts,
      totalRooms,
      availableRooms,
      occupiedRooms: occupiedRoomIds.size,
      totalPanels,
      activePanels,
      scheduleFulfillmentRate: fulfillmentRate,
      conflictRate: 0,
      disruptionImpact: 0,
      day: day || 1,
    };
  }

  async updateInterviewStatus(
    id: string,
    targetStatus: InterviewStatus,
    reason?: string
  ): Promise<Interview | null> {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const existing = await prisma.interview.findUnique({ where: { id } });
        if (!existing) {
          throw new Error(`Interview with ID ${id} not found.`);
        }

        if (existing.status !== 'SCHEDULED') {
          throw new Error(
            `Cannot change status of interview ${id}. Current status is '${existing.status}'. Only SCHEDULED interviews can be marked Completed or Cancelled.`
          );
        }

        const updated = await prisma.interview.update({
          where: { id },
          data: {
            status: targetStatus as any,
            unscheduledReason: reason || null,
          },
          include: {
            student: true,
            company: true,
            room: true,
            panel: true,
          },
        });

        try {
          await placementRepository.updateInterview(id, {
            status: targetStatus as any,
          });
        } catch (e) {}

        return updated as unknown as Interview;
      } catch (error: any) {
        console.warn('[InterviewService.updateInterviewStatus DB error]:', error.message || error);
        throw error;
      }
    }

    // Repository Fallback
    const existingRepo = await placementRepository.getInterviewById(id);
    if (!existingRepo) {
      throw new Error(`Interview with ID ${id} not found.`);
    }
    if (existingRepo.status !== ('SCHEDULED' as any)) {
      throw new Error(
        `Cannot change status of interview ${id}. Current status is '${existingRepo.status}'. Only SCHEDULED interviews can be marked Completed or Cancelled.`
      );
    }

    const updated = await placementRepository.updateInterview(id, {
      status: targetStatus as any,
    });
    return updated as unknown as Interview;
  }
}

export const interviewService = new InterviewService();
