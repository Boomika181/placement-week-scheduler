import prisma, { checkDatabaseConnection } from '../db';
import { placementRepository } from '../../db/repository';
import { ConflictDetector } from '../scheduling/conflict-detector';
import {
  SchedulingStudent,
  SchedulingCompany,
  SchedulingRoom,
  SchedulingPanel,
  ScheduledInterview,
} from '../scheduling/types';
import type {
  Conflict,
  ConflictApiResponseItem,
  ConflictSeverity,
  ConflictStatus,
  ConflictType,
} from '../types';

export class ConflictService {
  /**
   * Scans and returns all conflicts by executing the real Conflict Detection Engine
   * against the current live schedule, students, companies, rooms, panels, and shortlists.
   */
  async scanScheduleForConflicts(): Promise<ConflictApiResponseItem[]> {
    const isConnected = await checkDatabaseConnection();

    let dbStudents: any[] = [];
    let dbCompanies: any[] = [];
    let dbRooms: any[] = [];
    let dbPanels: any[] = [];
    let dbShortlists: any[] = [];
    let dbInterviews: any[] = [];

    if (isConnected) {
      try {
        dbStudents = await prisma.student.findMany();
        dbCompanies = await prisma.company.findMany();
        dbRooms = await prisma.room.findMany();
        dbPanels = await prisma.panel.findMany();
        dbShortlists = await prisma.shortlist.findMany();
        dbInterviews = await prisma.interview.findMany({
          include: {
            student: true,
            company: true,
            room: true,
            panel: true,
          },
        });
      } catch (err) {
        console.warn('[ConflictService] Database query failed, falling back to repository:', err);
      }
    }

    if (dbStudents.length === 0 || dbCompanies.length === 0) {
      const repoStudents = await placementRepository.getStudents();
      const repoCompanies = await placementRepository.getCompanies();
      const repoRooms = await placementRepository.getRooms();
      const repoPanels = await placementRepository.getPanels();
      const repoShortlists = await placementRepository.getShortlists();
      const repoInterviews = await placementRepository.getInterviews();

      dbStudents = repoStudents.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        collegeId: s.rollNumber,
        cgpa: s.cgpa,
        branch: s.department,
        status: s.status,
      }));

      dbCompanies = repoCompanies.map((c) => ({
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
      }));

      dbRooms = repoRooms.map((r) => ({
        id: r.id,
        name: r.roomNumber,
        capacity: r.capacity,
        available: r.isAvailable,
      }));

      dbPanels = repoPanels.map((p) => ({
        id: p.id,
        name: p.name || `Panel ${p.panelNumber}`,
        companyId: p.companyId,
        active: p.isAvailable,
      }));

      dbShortlists = repoShortlists.map((sl) => ({
        id: sl.id,
        studentId: sl.studentId,
        companyId: sl.companyId,
      }));

      dbInterviews = repoInterviews.map((inv) => ({
        id: inv.id,
        studentId: inv.studentId,
        companyId: inv.companyId,
        panelId: inv.panelId,
        roomId: inv.roomId,
        day: inv.day,
        startTime: typeof inv.startTime === 'string' ? new Date(inv.startTime) : inv.startTime,
        endTime: typeof inv.endTime === 'string' ? new Date(inv.endTime) : inv.endTime,
        status: inv.status,
      }));
    }

    const studentMap = new Map<string, SchedulingStudent>();
    for (const s of dbStudents) {
      studentMap.set(s.id, {
        id: s.id,
        name: s.name,
        email: s.email,
        collegeId: s.collegeId,
        cgpa: Number(s.cgpa),
        branch: s.branch,
        status: s.status,
      });
    }

    const companyMap = new Map<string, SchedulingCompany>();
    for (const c of dbCompanies) {
      companyMap.set(c.id, {
        id: c.id,
        name: c.name,
        priorityTier: c.priorityTier,
        cgpaCutoff: Number(c.cgpaCutoff),
        interviewDuration: c.interviewDuration,
        panelsCount: c.panelsCount,
        day: c.day,
        startTime: c.startTime,
        endTime: c.endTime,
        status: c.status,
      });
    }

    const roomMap = new Map<string, SchedulingRoom>();
    for (const r of dbRooms) {
      roomMap.set(r.id, {
        id: r.id,
        name: r.name,
        capacity: r.capacity,
        available: r.available,
      });
    }

    const panelMap = new Map<string, SchedulingPanel>();
    for (const p of dbPanels) {
      panelMap.set(p.id, {
        id: p.id,
        name: p.name,
        companyId: p.companyId,
        active: p.active,
      });
    }

    const shortlistSet = new Set<string>();
    for (const sl of dbShortlists) {
      shortlistSet.add(`${sl.studentId}:${sl.companyId}`);
    }

    const scheduledInterviews: ScheduledInterview[] = dbInterviews.map((inv) => ({
      id: inv.id,
      studentId: inv.studentId,
      companyId: inv.companyId,
      panelId: inv.panelId || '',
      roomId: inv.roomId || '',
      day: inv.day,
      startTime: typeof inv.startTime === 'string' ? new Date(inv.startTime) : inv.startTime,
      endTime: typeof inv.endTime === 'string' ? new Date(inv.endTime) : inv.endTime,
      status: inv.status as any,
      student: studentMap.get(inv.studentId),
      company: companyMap.get(inv.companyId),
      room: inv.roomId ? roomMap.get(inv.roomId) : undefined,
      panel: inv.panelId ? panelMap.get(inv.panelId) : undefined,
    }));

    const detectedConflicts = ConflictDetector.detectAllConflicts({
      interviews: scheduledInterviews,
      students: studentMap,
      companies: companyMap,
      rooms: roomMap,
      panels: panelMap,
      shortlistSet,
    });

    return detectedConflicts.map((c) => ({
      id: c.id,
      type: c.type,
      severity: c.severity,
      status: c.status,
      day: c.day,
      startTime: c.startTime,
      endTime: c.endTime,
      time: `${c.startTime} - ${c.endTime}`,
      description: c.description,
      affectedInterviews: c.affectedInterviews,
      recommendedAction: c.recommendedAction,
      createdAt: c.createdAt.toISOString(),
      student: c.student
        ? {
            id: c.student.id,
            name: c.student.name,
            collegeId: c.student.collegeId,
            cgpa: c.student.cgpa,
            status: c.student.status,
          }
        : null,
      company: c.company
        ? {
            id: c.company.id,
            name: c.company.name,
            priorityTier: c.company.priorityTier ?? 1,
          }
        : null,
      room: c.room
        ? {
            id: c.room.id,
            name: c.room.name,
          }
        : null,
      panel: c.panel
        ? {
            id: c.panel.id,
            name: c.panel.name,
          }
        : null,
    }));
  }

  /**
   * Retrieves conflicts, incorporating both live scan results and persisted database records.
   */
  async getConflicts(filters?: {
    status?: ConflictStatus;
    type?: ConflictType;
    severity?: ConflictSeverity;
  }): Promise<ConflictApiResponseItem[]> {
    // 1. Run live real-time detection on the actual schedule
    const liveConflicts = await this.scanScheduleForConflicts();

    let results = liveConflicts;

    // 2. Also check if there are manually logged or persisted conflicts in DB
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const where: Record<string, unknown> = {};
        if (filters?.status) where.status = filters.status;
        if (filters?.type) where.type = filters.type;
        if (filters?.severity) where.severity = filters.severity;

        const dbConflicts = await prisma.conflict.findMany({
          where,
          include: {
            interview: {
              include: {
                student: true,
                company: true,
                room: true,
                panel: true,
              },
            },
          },
          orderBy: [{ createdAt: 'desc' }],
        });

        if (dbConflicts.length > 0) {
          const dbFormatted: ConflictApiResponseItem[] = dbConflicts.map((c) => {
            const startTimeStr = c.interview ? c.interview.startTime.toISOString().slice(11, 16) : '09:00';
            const endTimeStr = c.interview ? c.interview.endTime.toISOString().slice(11, 16) : '09:45';
            return {
              id: c.id,
              type: c.type as ConflictType,
              severity: c.severity as ConflictSeverity,
              status: c.status as ConflictStatus,
              day: c.interview?.day || 1,
              startTime: startTimeStr,
              endTime: endTimeStr,
              time: c.interview ? c.interview.startTime.toISOString() : undefined,
              description: c.description,
              affectedInterviews: c.interview ? [c.interview.id] : [],
              recommendedAction: 'Review constraint parameters and adjust resource allocation.',
              createdAt: c.createdAt.toISOString(),
              student: c.interview?.student
                ? {
                    id: c.interview.student.id,
                    name: c.interview.student.name,
                    collegeId: c.interview.student.collegeId,
                    cgpa: c.interview.student.cgpa,
                    status: c.interview.student.status,
                  }
                : null,
              company: c.interview?.company
                ? {
                    id: c.interview.company.id,
                    name: c.interview.company.name,
                    priorityTier: c.interview.company.priorityTier,
                  }
                : null,
              room: c.interview?.room
                ? {
                    id: c.interview.room.id,
                    name: c.interview.room.name,
                  }
                : null,
              panel: c.interview?.panel
                ? {
                    id: c.interview.panel.id,
                    name: c.interview.panel.name,
                  }
                : null,
            };
          });

          // Merge without duplicate IDs
          const existingIds = new Set(results.map((r) => r.id));
          for (const item of dbFormatted) {
            if (!existingIds.has(item.id)) {
              results.push(item);
            }
          }
        }
      } catch (error) {
        console.warn('[ConflictService.getConflicts DB error]:', error);
      }
    }

    if (filters?.status) {
      results = results.filter((c) => c.status === filters.status);
    }
    if (filters?.type) {
      results = results.filter((c) => c.type === filters.type);
    }
    if (filters?.severity) {
      results = results.filter((c) => c.severity === filters.severity);
    }

    return results;
  }

  async createConflict(data: {
    interviewId?: string;
    type: ConflictType;
    severity?: ConflictSeverity;
    description: string;
  }): Promise<Conflict> {
    try {
      const conflict = await prisma.conflict.create({
        data: {
          interviewId: data.interviewId,
          type: data.type as any,
          severity: (data.severity ?? 'HIGH') as any,
          description: data.description,
          status: 'ACTIVE',
        },
      });
      return conflict as unknown as Conflict;
    } catch (error) {
      console.error('[ConflictService.createConflict error]:', error);
      throw error;
    }
  }

  async resolveConflict(id: string): Promise<Conflict> {
    try {
      const conflict = await prisma.conflict.update({
        where: { id },
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
        },
      });
      return conflict as unknown as Conflict;
    } catch (error) {
      console.error('[ConflictService.resolveConflict error]:', error);
      throw error;
    }
  }
}

export const conflictService = new ConflictService();
