/**
 * Schedule Service
 * Manages interview schedules and coordinates with the Deterministic Scheduling Engine
 */

import { IPlacementRepository, placementRepository } from '../db/repository';
import { deterministicScheduler } from '../lib/scheduling/scheduler';
import {
  ScheduleResult,
  SchedulingStudent,
  SchedulingCompany,
  SchedulingRoom,
  SchedulingPanel,
  SchedulingShortlist,
  ScheduledInterview,
} from '../lib/scheduling/types';
import prisma, { checkDatabaseConnection } from '../lib/db';
import { placementService } from './placement.service';
import { InterviewStatus as DomainInterviewStatus } from '../types/domain';

export class ScheduleService {
  constructor(private repository: IPlacementRepository = placementRepository) {}

  /**
   * Generates a deterministic schedule, validates it, and transactionally persists it to DB & repository.
   */
  async generateSchedule(days: number[] = [1, 2, 3, 4]): Promise<ScheduleResult> {
    const isConnected = await checkDatabaseConnection();

    // Get active week or create one
    let activeWeek = await this.repository.getActiveWeek();
    if (!activeWeek) {
      activeWeek = await this.repository.createWeek({
        weekNumber: 1,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'ACTIVE'
      });
    }
    const weekId = activeWeek.id;

    let dbStudents: any[] = [];
    let dbCompanies: any[] = [];
    let dbRooms: any[] = [];
    let dbPanels: any[] = [];
    let dbShortlists: any[] = [];

    if (isConnected) {
      dbStudents = await prisma.student.findMany();
      dbCompanies = await prisma.company.findMany();
      dbRooms = await prisma.room.findMany();
      dbPanels = await prisma.panel.findMany();
      dbShortlists = await prisma.shortlist.findMany();
    }

    // Fallback to repository if DB is empty or disconnected
    if (dbCompanies.length === 0 || dbStudents.length === 0) {
      const repoCompanies = await this.repository.getCompanies();
      const repoStudents = await this.repository.getStudents();

      if (repoCompanies.length === 0 || repoStudents.length === 0) {
        // Auto-bootstrap deterministic dataset if completely empty
        await placementService.generateDataset();
      }

      const companies = await this.repository.getCompanies();
      const students = await this.repository.getStudents();
      const panels = await this.repository.getPanels();
      const rooms = await this.repository.getRooms();
      const shortlists = await this.repository.getShortlists();

      dbCompanies = companies.map((c) => ({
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

      dbStudents = students.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        collegeId: s.rollNumber,
        cgpa: s.cgpa,
        branch: s.department,
        status: s.status,
      }));

      dbRooms = rooms.map((r) => ({
        id: r.id,
        name: r.roomNumber,
        capacity: r.capacity,
        available: r.isAvailable,
      }));

      dbPanels = panels.map((p) => ({
        id: p.id,
        name: p.name || `Panel ${p.panelNumber}`,
        companyId: p.companyId,
        active: p.isAvailable,
      }));

      dbShortlists = shortlists.map((sl) => ({
        id: sl.id,
        studentId: sl.studentId,
        companyId: sl.companyId,
      }));
    }

    // Map to Scheduling Engine Domain Types
    const schedulingStudents: SchedulingStudent[] = dbStudents.map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      collegeId: s.collegeId,
      cgpa: Number(s.cgpa),
      branch: s.branch,
      status: s.status,
    }));

    const schedulingCompanies: SchedulingCompany[] = dbCompanies.map((c) => ({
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
    }));

    const schedulingRooms: SchedulingRoom[] = dbRooms.map((r) => ({
      id: r.id,
      name: r.name,
      capacity: r.capacity,
      available: r.available,
    }));

    const schedulingPanels: SchedulingPanel[] = dbPanels.map((p) => ({
      id: p.id,
      name: p.name,
      companyId: p.companyId,
      active: p.active,
    }));

    const schedulingShortlists: SchedulingShortlist[] = dbShortlists.map((sl) => ({
      id: sl.id,
      studentId: sl.studentId,
      companyId: sl.companyId,
    }));

    // Solve via Scheduling Engine
    const result = await deterministicScheduler.solve({
      companies: schedulingCompanies,
      students: schedulingStudents,
      rooms: schedulingRooms,
      panels: schedulingPanels,
      shortlists: schedulingShortlists,
      days,
    });

    // 4. Validate complete schedule
    if (!result.validationResult.isValid) {
      throw new Error(
        `Generated schedule violates hard constraints: ${result.validationResult.violations.map((v) => v.message).join('; ')}`
      );
    }

    // 5. Persist schedule transactionally
    // Update In-Memory Repository
    await this.repository.clearInterviews(weekId);
    await this.repository.saveInterviews(
      result.scheduledInterviews.map((inv) => ({
        id: inv.id,
        weekId: weekId,
        studentId: inv.studentId,
        companyId: inv.companyId,
        panelId: inv.panelId,
        roomId: inv.roomId,
        day: inv.day,
        startTime: inv.startTime,
        endTime: inv.endTime,
        status: DomainInterviewStatus.SCHEDULED,
        replanVersion: 1,
      }))
    );

    // Update Prisma Database if connected
    if (isConnected) {
      try {
        await prisma.$transaction(async (tx) => {
          // Clear previous interviews and conflicts ONLY for this week
          await tx.conflict.deleteMany({ where: { weekId: weekId } });
          await tx.scheduleChange.deleteMany({ 
            where: { 
              interview: { weekId: weekId } 
            } 
          });
          await tx.interview.deleteMany({ where: { weekId: weekId } });

          // Save new interviews
          if (result.scheduledInterviews.length > 0) {
            await tx.interview.createMany({
              data: result.scheduledInterviews.map((inv) => ({
                id: inv.id,
                weekId: weekId,
                studentId: inv.studentId,
                companyId: inv.companyId,
                panelId: inv.panelId,
                roomId: inv.roomId,
                day: inv.day,
                startTime: inv.startTime,
                endTime: inv.endTime,
                status: 'SCHEDULED',
              })),
            });
          }

          // Save any non-blocking active conflicts / alerts if present
          if (result.conflicts.length > 0) {
            await tx.conflict.createMany({
              data: result.conflicts.map((c) => ({
                id: c.id,
                weekId: weekId,
                interviewId: c.interviewId,
                type: c.type as any,
                severity: c.severity as any,
                description: c.description,
                status: c.status as any,
                createdAt: c.createdAt,
              })),
            });
          }
        }, {
          timeout: 45000 // Increase full-schedule persistence timeout to 45s
        });
      } catch (dbErr) {
        console.warn('[Prisma Schedule Persistence Warning]:', dbErr);
      }
    }

    return result;
  }

  /**
   * Retrieves the currently persisted schedule with optional filters.
   */
  async getSchedule(filters?: {
    weekId?: string;
    day?: number;
    companyId?: string;
    studentId?: string;
    roomId?: string;
    panelId?: string;
    status?: string;
    search?: string;
  }): Promise<ScheduledInterview[]> {
    const isConnected = await checkDatabaseConnection();

    if (isConnected) {
      try {
        const totalCount = await prisma.interview.count();
        if (totalCount === 0) {
          await this.generateSchedule([1, 2, 3, 4]);
        }

        const where: Record<string, unknown> = {};
        if (filters?.weekId) where.weekId = filters.weekId;
        if (filters?.day !== undefined) where.day = Number(filters.day);
        if (filters?.companyId) where.companyId = filters.companyId;
        if (filters?.studentId) where.studentId = filters.studentId;
        if (filters?.roomId) where.roomId = filters.roomId;
        if (filters?.panelId) where.panelId = filters.panelId;
        if (filters?.status) where.status = filters.status;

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
          },
          orderBy: [{ day: 'asc' }, { startTime: 'asc' }],
        });

        if (interviews.length > 0 || (filters && Object.keys(filters).length > 0)) {
          return interviews.map((inv) => ({
            id: inv.id,
            studentId: inv.studentId,
            companyId: inv.companyId,
            panelId: inv.panelId || '',
            roomId: inv.roomId || '',
            day: inv.day,
            startTime: inv.startTime,
            endTime: inv.endTime,
            status: inv.status as any,
            student: inv.student
              ? {
                  id: inv.student.id,
                  name: inv.student.name,
                  email: inv.student.email,
                  collegeId: inv.student.collegeId,
                  cgpa: inv.student.cgpa,
                  branch: inv.student.branch,
                  status: inv.student.status as any,
                }
              : undefined,
            company: inv.company
              ? {
                  id: inv.company.id,
                  name: inv.company.name,
                  priorityTier: inv.company.priorityTier,
                  cgpaCutoff: inv.company.cgpaCutoff,
                  interviewDuration: inv.company.interviewDuration,
                  panelsCount: inv.company.panelsCount,
                  day: inv.company.day,
                  startTime: inv.company.startTime,
                  endTime: inv.company.endTime,
                  status: inv.company.status as any,
                }
              : undefined,
            room: inv.room
              ? {
                  id: inv.room.id,
                  name: inv.room.name,
                  capacity: inv.room.capacity,
                  available: inv.room.available,
                }
              : undefined,
            panel: inv.panel
              ? {
                  id: inv.panel.id,
                  name: inv.panel.name,
                  companyId: inv.panel.companyId,
                  active: inv.panel.active,
                }
              : undefined,
          }));
        }
      } catch (err) {
        console.warn('[Prisma getSchedule error, falling back to repository]:', err);
      }
    }

    // In-memory fallback
    let repoInterviews = await this.repository.getInterviews(filters as any);
    if (repoInterviews.length === 0) {
      const allInterviews = await this.repository.getInterviews();
      if (allInterviews.length === 0) {
        await this.generateSchedule([1, 2, 3, 4]);
        repoInterviews = await this.repository.getInterviews(filters as any);
      }
    }

    const students = await this.repository.getStudents();
    const companies = await this.repository.getCompanies();
    const rooms = await this.repository.getRooms();
    const panels = await this.repository.getPanels();

    const studentMap = new Map(students.map((s) => [s.id, s]));
    const companyMap = new Map(companies.map((c) => [c.id, c]));
    const roomMap = new Map(rooms.map((r) => [r.id, r]));
    const panelMap = new Map(panels.map((p) => [p.id, p]));

    let mappedResult = repoInterviews.map((inv) => {
      const s = studentMap.get(inv.studentId);
      const c = companyMap.get(inv.companyId);
      const r = inv.roomId ? roomMap.get(inv.roomId) : undefined;
      const p = inv.panelId ? panelMap.get(inv.panelId) : undefined;

      return {
        id: inv.id,
        studentId: inv.studentId,
        companyId: inv.companyId,
        panelId: inv.panelId || '',
        roomId: inv.roomId || '',
        day: inv.day,
        startTime: typeof inv.startTime === 'string' ? new Date(inv.startTime) : inv.startTime,
        endTime: typeof inv.endTime === 'string' ? new Date(inv.endTime) : inv.endTime,
        status: inv.status as any,
        student: s
          ? {
              id: s.id,
              name: s.name,
              email: s.email,
              collegeId: s.rollNumber,
              cgpa: s.cgpa,
              branch: s.department,
              status: s.status as any,
            }
          : undefined,
        company: c
          ? {
              id: c.id,
              name: c.name,
              priorityTier: c.tier === 'TIER_1' ? 1 : c.tier === 'TIER_2' ? 2 : 3,
              cgpaCutoff: c.minCgpa,
              interviewDuration: c.interviewDurationMinutes,
              panelsCount: c.maxPanels,
              day: c.placementDay,
              startTime: c.operatingWindowStart,
              endTime: c.operatingWindowEnd,
              status: 'ACTIVE' as any,
            }
          : undefined,
        room: r
          ? {
              id: r.id,
              name: r.roomNumber,
              capacity: r.capacity,
              available: r.isAvailable,
            }
          : undefined,
        panel: p
          ? {
              id: p.id,
              name: p.name || `Panel ${p.panelNumber}`,
              companyId: p.companyId,
              active: p.isAvailable,
            }
          : undefined,
      };
    });

    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      mappedResult = mappedResult.filter((inv) => {
        const sName = inv.student?.name?.toLowerCase() || '';
        const sRoll = inv.student?.collegeId?.toLowerCase() || '';
        const cName = inv.company?.name?.toLowerCase() || '';
        const rName = inv.room?.name?.toLowerCase() || '';
        const pName = inv.panel?.name?.toLowerCase() || '';
        const idStr = inv.id.toLowerCase();
        return (
          sName.includes(q) ||
          sRoll.includes(q) ||
          cName.includes(q) ||
          rName.includes(q) ||
          pName.includes(q) ||
          idStr.includes(q)
        );
      });
    }

    return mappedResult;
  }

  async getUnscheduledInterviews() {
    return deterministicScheduler.getUnscheduledInterviews();
  }
}

export const scheduleService = new ScheduleService();
