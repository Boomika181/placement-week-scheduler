
import { PrismaClient } from '@prisma/client';
import prisma from '../lib/db';
import {
  Student,
  Company,
  Panel,
  Room,
  Shortlist,
  Interview,
  Disruption,
  ReplanEvent,
  ScheduleChange,
  StudentStatus,
  InterviewStatus,
  DisruptionStatus,
  ConflictStatus,
  ConflictType,
  ConflictSeverity,
  ReplanEventType,
  CompanyTier,
  Conflict,
  PlacementWeek,
} from '../types/domain';
import { IPlacementRepository } from './repository';

import { ScheduleQualityMetrics } from '../types/metrics';
import { ScheduleMetricsCalculator } from '../lib/scheduling/metrics';
import { ScheduledInterview, SchedulingCompany } from '../lib/scheduling/types';
import { mapChangeTypeToPrisma, mapReplanEventTypeToPrisma } from '../lib/replanning/change-type-mapper';

export class PrismaPlacementRepository implements IPlacementRepository {
  private prisma: PrismaClient;

  constructor(client: PrismaClient = prisma) {
    this.prisma = client;
  }

  // Week operations
  async getWeeks(): Promise<PlacementWeek[]> {
    const weeks = await this.prisma.placementWeek.findMany({
      orderBy: { weekNumber: 'asc' }
    });
    return weeks.map(w => ({
      id: w.id,
      weekNumber: w.weekNumber,
      startDate: w.startDate,
      endDate: w.endDate,
      status: w.status as 'ACTIVE' | 'COMPLETED',
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
    }));
  }

  async getWeekById(id: string): Promise<PlacementWeek | null> {
    const w = await this.prisma.placementWeek.findUnique({ where: { id } });
    if (!w) return null;
    return {
      id: w.id,
      weekNumber: w.weekNumber,
      startDate: w.startDate,
      endDate: w.endDate,
      status: w.status as 'ACTIVE' | 'COMPLETED',
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
    };
  }

  async getActiveWeek(): Promise<PlacementWeek | null> {
    const w = await this.prisma.placementWeek.findFirst({
      where: { status: 'ACTIVE' },
      orderBy: { weekNumber: 'desc' }
    });
    if (!w) return null;
    return {
      id: w.id,
      weekNumber: w.weekNumber,
      startDate: w.startDate,
      endDate: w.endDate,
      status: w.status as 'ACTIVE' | 'COMPLETED',
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
    };
  }

  async createWeek(week: Omit<PlacementWeek, 'id' | 'createdAt' | 'updatedAt'>): Promise<PlacementWeek> {
    const w = await this.prisma.placementWeek.create({
      data: {
        weekNumber: week.weekNumber,
        startDate: new Date(week.startDate),
        endDate: new Date(week.endDate),
        status: week.status,
      }
    });
    return {
      id: w.id,
      weekNumber: w.weekNumber,
      startDate: w.startDate,
      endDate: w.endDate,
      status: w.status as 'ACTIVE' | 'COMPLETED',
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
    };
  }

  async updateWeekStatus(id: string, status: 'ACTIVE' | 'COMPLETED'): Promise<PlacementWeek> {
    const w = await this.prisma.placementWeek.update({
      where: { id },
      data: { status }
    });
    return {
      id: w.id,
      weekNumber: w.weekNumber,
      startDate: w.startDate,
      endDate: w.endDate,
      status: w.status as 'ACTIVE' | 'COMPLETED',
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
    };
  }

  // Student operations
  async getStudents(): Promise<Student[]> {
    const students = await this.prisma.student.findMany();
    return students.map(s => ({
      id: s.id,
      rollNumber: s.collegeId,
      name: s.name,
      email: s.email,
      cgpa: s.cgpa,
      department: s.branch,
      status: s.status as unknown as StudentStatus,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));
  }

  async getStudentById(id: string): Promise<Student | null> {
    const s = await this.prisma.student.findUnique({ where: { id } });
    if (!s) return null;
    return {
      id: s.id,
      rollNumber: s.collegeId,
      name: s.name,
      email: s.email,
      cgpa: s.cgpa,
      department: s.branch,
      status: s.status as unknown as StudentStatus,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }

  async saveStudents(students: Student[]): Promise<number> {
    const data = students.map(s => ({
      id: s.id,
      collegeId: s.rollNumber,
      name: s.name,
      email: s.email,
      cgpa: s.cgpa,
      branch: s.department,
      status: s.status as any,
    }));

    await this.prisma.student.createMany({
      data,
      skipDuplicates: true,
    });
    return students.length;
  }

  async updateStudentStatus(id: string, status: StudentStatus): Promise<Student> {
    const s = await this.prisma.student.update({
      where: { id },
      data: { status: status as any },
    });
    return {
      id: s.id,
      rollNumber: s.collegeId,
      name: s.name,
      email: s.email,
      cgpa: s.cgpa,
      department: s.branch,
      status: s.status as unknown as StudentStatus,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }

  // Company operations
  async getCompanies(): Promise<Company[]> {
    const companies = await this.prisma.company.findMany();
    return companies.map(c => ({
      id: c.id,
      name: c.name,
      tier: c.priorityTier === 1 ? CompanyTier.TIER_1 : c.priorityTier === 2 ? CompanyTier.TIER_2 : CompanyTier.TIER_3,
      minCgpa: c.cgpaCutoff,
      interviewDurationMinutes: c.interviewDuration,
      placementDay: c.day,
      operatingWindowStart: c.startTime,
      operatingWindowEnd: c.endTime,
      maxPanels: c.panelsCount,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));
  }

  async getCompanyById(id: string): Promise<Company | null> {
    const c = await this.prisma.company.findUnique({ where: { id } });
    if (!c) return null;
    return {
      id: c.id,
      name: c.name,
      tier: c.priorityTier === 1 ? CompanyTier.TIER_1 : c.priorityTier === 2 ? CompanyTier.TIER_2 : CompanyTier.TIER_3,
      minCgpa: c.cgpaCutoff,
      interviewDurationMinutes: c.interviewDuration,
      placementDay: c.day,
      operatingWindowStart: c.startTime,
      operatingWindowEnd: c.endTime,
      maxPanels: c.panelsCount,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }

  async saveCompanies(companies: Company[]): Promise<number> {
    const data = companies.map(c => ({
      id: c.id,
      name: c.name,
      priorityTier: c.tier === CompanyTier.TIER_1 ? 1 : c.tier === CompanyTier.TIER_2 ? 2 : 3,
      cgpaCutoff: c.minCgpa,
      interviewDuration: c.interviewDurationMinutes,
      day: c.placementDay,
      startTime: c.operatingWindowStart,
      endTime: c.operatingWindowEnd,
      panelsCount: c.maxPanels,
    }));

    await this.prisma.company.createMany({
      data,
      skipDuplicates: true,
    });
    return companies.length;
  }

  // Panel operations
  async getPanels(): Promise<Panel[]> {
    const panels = await this.prisma.panel.findMany();
    return panels.map(p => ({
      id: p.id,
      companyId: p.companyId,
      panelNumber: 0, // Placeholder as schema doesn't have panelNumber
      name: p.name,
      isAvailable: p.active,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));
  }

  async getPanelsByCompanyId(companyId: string): Promise<Panel[]> {
    const panels = await this.prisma.panel.findMany({ where: { companyId } });
    return panels.map(p => ({
      id: p.id,
      companyId: p.companyId,
      panelNumber: 0,
      name: p.name,
      isAvailable: p.active,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));
  }

  async savePanels(panels: Panel[]): Promise<number> {
    const data = panels.map(p => ({
      id: p.id,
      companyId: p.companyId,
      name: p.name || `Panel`,
      active: p.isAvailable,
    }));

    await this.prisma.panel.createMany({
      data,
      skipDuplicates: true,
    });
    return panels.length;
  }

  async updatePanel(id: string, update: Partial<Panel>): Promise<Panel> {
    const data: any = {};
    if (update.name !== undefined) data.name = update.name;
    if (update.isAvailable !== undefined) data.active = update.isAvailable;
    if (update.companyId !== undefined) data.companyId = update.companyId;

    const p = await this.prisma.panel.update({
      where: { id },
      data,
    });
    return {
      id: p.id,
      companyId: p.companyId,
      panelNumber: 0,
      name: p.name,
      isAvailable: p.active,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  }

  async updatePanelAvailability(id: string, isAvailable: boolean): Promise<Panel> {
    return this.updatePanel(id, { isAvailable });
  }

  // Room operations
  async getRooms(): Promise<Room[]> {
    const rooms = await this.prisma.room.findMany();
    return rooms.map(r => ({
      id: r.id,
      roomNumber: r.name,
      building: 'Main',
      capacity: r.capacity,
      isAvailable: r.available,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  }

  async getRoomById(id: string): Promise<Room | null> {
    const r = await this.prisma.room.findUnique({ where: { id } });
    if (!r) return null;
    return {
      id: r.id,
      roomNumber: r.name,
      building: 'Main',
      capacity: r.capacity,
      isAvailable: r.available,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }

  async saveRooms(rooms: Room[]): Promise<number> {
    const data = rooms.map(r => ({
      id: r.id,
      name: r.roomNumber,
      capacity: r.capacity,
      available: r.isAvailable,
    }));

    await this.prisma.room.createMany({
      data,
      skipDuplicates: true,
    });
    return rooms.length;
  }

  async updateRoom(id: string, update: Partial<Room>): Promise<Room> {
    const data: any = {};
    if (update.roomNumber !== undefined) data.name = update.roomNumber;
    if (update.capacity !== undefined) data.capacity = update.capacity;
    if (update.isAvailable !== undefined) data.available = update.isAvailable;

    const r = await this.prisma.room.update({
      where: { id },
      data,
    });
    return {
      id: r.id,
      roomNumber: r.name,
      building: 'Main',
      capacity: r.capacity,
      isAvailable: r.available,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }

  async updateRoomAvailability(id: string, isAvailable: boolean): Promise<Room> {
    return this.updateRoom(id, { isAvailable });
  }

  // Shortlist operations
  async getShortlists(): Promise<Shortlist[]> {
    const shortlists = await this.prisma.shortlist.findMany();
    return shortlists.map(sl => ({
      id: sl.id,
      studentId: sl.studentId,
      companyId: sl.companyId,
      preferenceRank: 0,
      priorityScore: 0,
      createdAt: sl.createdAt,
    }));
  }

  async saveShortlists(shortlists: Shortlist[]): Promise<number> {
    const data = shortlists.map(sl => ({
      id: sl.id,
      studentId: sl.studentId,
      companyId: sl.companyId,
    }));

    await this.prisma.shortlist.createMany({
      data,
      skipDuplicates: true,
    });
    return shortlists.length;
  }

  // Interview operations
  async getInterviews(filters?: { weekId?: string; day?: number; status?: InterviewStatus; companyId?: string }): Promise<Interview[]> {
    const where: any = {};
    if (filters?.weekId) where.weekId = filters.weekId;
    if (filters?.day) where.day = filters.day;
    if (filters?.status) where.status = filters.status;
    if (filters?.companyId) where.companyId = filters.companyId;

    const interviews = await this.prisma.interview.findMany({
      where,
      include: {
        student: true,
        company: true,
        panel: true,
        room: true,
      },
    });
    return interviews.map((i: any) => ({
      id: i.id,
      weekId: i.weekId,
      studentId: i.studentId,
      companyId: i.companyId,
      panelId: i.panelId,
      roomId: i.roomId,
      day: i.day,
      startTime: i.startTime,
      endTime: i.endTime,
      status: i.status as unknown as InterviewStatus,
      replanVersion: 0,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
      student: i.student,
      company: i.company,
      panel: i.panel,
      room: i.room,
      studentName: i.student?.name,
      companyName: i.company?.name,
      panelName: i.panel?.name,
      roomName: i.room?.name,
    }));
  }

  async getInterviewById(id: string): Promise<Interview | null> {
    const i = await this.prisma.interview.findUnique({
      where: { id },
      include: {
        student: true,
        company: true,
        panel: true,
        room: true,
      },
    });
    if (!i) return null;
    return {
      id: i.id,
      weekId: i.weekId,
      studentId: i.studentId,
      companyId: i.companyId,
      panelId: i.panelId,
      roomId: i.roomId,
      day: i.day,
      startTime: i.startTime,
      endTime: i.endTime,
      status: i.status as unknown as InterviewStatus,
      replanVersion: 0,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
      student: (i as any).student,
      company: (i as any).company,
      panel: (i as any).panel,
      room: (i as any).room,
      studentName: (i as any).student?.name,
      companyName: (i as any).company?.name,
      panelName: (i as any).panel?.name,
      roomName: (i as any).room?.name,
    };
  }

  async saveInterviews(interviews: Interview[]): Promise<number> {
    const data = interviews.map(i => ({
      id: i.id,
      weekId: i.weekId,
      studentId: i.studentId,
      companyId: i.companyId,
      panelId: i.panelId,
      roomId: i.roomId,
      day: i.day,
      startTime: new Date(i.startTime),
      endTime: new Date(i.endTime),
      status: i.status as any,
    }));

    // Use createMany with skipDuplicates for high performance bulk persistence.
    // In our architecture, we typically clearInterviews() before a full saveInterviews()
    await this.prisma.interview.createMany({
      data,
      skipDuplicates: true,
    });
    
    return interviews.length;
  }

  async updateInterview(id: string, update: Partial<Interview>): Promise<Interview> {
    const data: any = { ...update };
    if (update.startTime) data.startTime = new Date(update.startTime);
    if (update.endTime) data.endTime = new Date(update.endTime);

    const i = await this.prisma.interview.update({
      where: { id },
      data,
    });
    return {
      id: i.id,
      weekId: i.weekId,
      studentId: i.studentId,
      companyId: i.companyId,
      panelId: i.panelId,
      roomId: i.roomId,
      day: i.day,
      startTime: i.startTime,
      endTime: i.endTime,
      status: i.status as unknown as InterviewStatus,
      replanVersion: 0,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
    };
  }

  async clearInterviews(weekId: string): Promise<void> {
    await this.prisma.interview.deleteMany({ where: { weekId } });
  }

  // Disruption operations
  async getDisruptions(filters?: { weekId?: string; status?: DisruptionStatus }): Promise<Disruption[]> {
    const where: any = {};
    if (filters?.weekId) where.weekId = filters.weekId;
    if (filters?.status) where.status = filters.status as any;
    
    const disruptions = await this.prisma.disruption.findMany({ where });
    return disruptions.map(d => ({
      id: d.id,
      weekId: d.weekId,
      type: d.type as unknown as any,
      entityId: d.entityId,
      delayMinutes: d.delayMinutes,
      day: d.day,
      startTime: d.startTime || undefined,
      endTime: d.endTime || undefined,
      details: d.details,
      status: d.status as unknown as DisruptionStatus,
      createdAt: d.createdAt,
    }));
  }

  async getDisruptionById(id: string): Promise<Disruption | null> {
    const d = await this.prisma.disruption.findUnique({ where: { id } });
    if (!d) return null;
    return {
      id: d.id,
      weekId: d.weekId,
      type: d.type as unknown as any,
      entityId: d.entityId,
      delayMinutes: d.delayMinutes,
      day: d.day,
      startTime: d.startTime || undefined,
      endTime: d.endTime || undefined,
      details: d.details,
      status: d.status as unknown as DisruptionStatus,
      createdAt: d.createdAt,
    };
  }

  async createDisruption(disruption: Omit<Disruption, 'id' | 'createdAt'>): Promise<Disruption> {
    const d = await this.prisma.disruption.create({
      data: {
        weekId: disruption.weekId,
        type: disruption.type as any,
        entityId: disruption.entityId,
        delayMinutes: disruption.delayMinutes,
        day: disruption.day,
        startTime: disruption.startTime ? new Date(disruption.startTime) : null,
        endTime: disruption.endTime ? new Date(disruption.endTime) : null,
        details: disruption.details,
        status: disruption.status as any,
      },
    });
    return {
      ...disruption,
      id: d.id,
      createdAt: d.createdAt,
    } as Disruption;
  }

  async updateDisruptionStatus(id: string, status: DisruptionStatus): Promise<Disruption> {
    const d = await this.prisma.disruption.update({
      where: { id },
      data: { status: status as any },
    });
    return {
      id: d.id,
      weekId: d.weekId,
      type: d.type as unknown as any,
      entityId: d.entityId,
      delayMinutes: d.delayMinutes,
      day: d.day,
      startTime: d.startTime || undefined,
      endTime: d.endTime || undefined,
      details: d.details,
      status: d.status as unknown as DisruptionStatus,
      createdAt: d.createdAt,
    };
  }

  // Conflict operations
  async getConflicts(filters?: { weekId?: string; status?: ConflictStatus; interviewId?: string }): Promise<Conflict[]> {
    const where: any = {};
    if (filters?.weekId) where.weekId = filters.weekId;
    if (filters?.status) where.status = filters.status as any;
    if (filters?.interviewId) where.interviewId = filters.interviewId;

    const conflicts = await this.prisma.conflict.findMany({ where });
    return conflicts.map(c => ({
      id: c.id,
      weekId: c.weekId,
      interviewId: c.interviewId || undefined,
      type: c.type as any,
      severity: c.severity as any,
      description: c.description,
      status: c.status as any,
      createdAt: c.createdAt,
      resolvedAt: c.resolvedAt || undefined,
    }));
  }

  async saveConflicts(conflicts: Conflict[]): Promise<number> {
    const data = conflicts.map(c => ({
      id: c.id,
      weekId: c.weekId,
      interviewId: c.interviewId,
      type: c.type as any,
      severity: c.severity as any,
      description: c.description,
      status: c.status as any,
      createdAt: new Date(c.createdAt),
    }));

    await this.prisma.conflict.createMany({
      data,
      skipDuplicates: true,
    });
    return conflicts.length;
  }

  async resolveConflict(id: string): Promise<Conflict> {
    const c = await this.prisma.conflict.update({
      where: { id },
      data: { status: 'RESOLVED', resolvedAt: new Date() },
    });
    return {
      id: c.id,
      weekId: c.weekId,
      interviewId: c.interviewId || undefined,
      type: c.type as any,
      severity: c.severity as any,
      description: c.description,
      status: c.status as any,
      createdAt: c.createdAt,
      resolvedAt: c.resolvedAt || undefined,
    };
  }

  // Replan operations
  async getReplanEvents(weekId?: string): Promise<ReplanEvent[]> {
    const where: any = {};
    if (weekId) where.weekId = weekId;

    const events = await this.prisma.replanEvent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { scheduleChanges: true }
        }
      }
    });
    return events.map(e => ({
      id: e.id,
      weekId: e.weekId,
      type: e.type as any,
      description: e.description,
      timestamp: e.createdAt,
      executionTimeMs: 0,
      affectedInterviewsCount: e._count.scheduleChanges,
      frozenInterviewsCount: 0,
      rescheduledCount: e._count.scheduleChanges,
      cancelledCount: 0,
      validated: true,
      createdAt: e.createdAt,
    }));
  }

  async getScheduleChangesByEventId(eventId: string): Promise<ScheduleChange[]> {
    const changes = await this.prisma.scheduleChange.findMany({
      where: { replanEventId: eventId }
    });
    return changes.map(c => ({
      id: c.id,
      replanEventId: c.replanEventId,
      interviewId: c.interviewId,
      changeType: c.changeType as any,
      beforeState: {
        interviewId: c.interviewId,
        studentId: c.affectedStudent || '',
        companyId: c.affectedCompany || '',
        panelId: c.oldPanelId,
        roomId: c.oldRoomId,
        day: 0, // Placeholder
        startTime: c.oldStartTime || new Date(),
        endTime: new Date(), // Placeholder
        status: 'SCHEDULED' as any,
      },
      afterState: {
        interviewId: c.interviewId,
        studentId: c.affectedStudent || '',
        companyId: c.affectedCompany || '',
        panelId: c.newPanelId,
        roomId: c.newRoomId,
        day: 0, // Placeholder
        startTime: c.newStartTime || new Date(),
        endTime: new Date(), // Placeholder
        status: 'SCHEDULED' as any,
      },
      reason: c.reason,
      createdAt: c.createdAt,
    }));
  }

  async saveReplanTransaction(
    replanEventData: Omit<ReplanEvent, 'id' | 'createdAt'>,
    changesData: Omit<ScheduleChange, 'id' | 'createdAt' | 'replanEventId'>[],
    updatedInterviews: Interview[]
  ): Promise<ReplanEvent> {
    return await this.prisma.$transaction(async (tx) => {
      const event = await tx.replanEvent.create({
        data: {
          weekId: replanEventData.weekId,
          type: mapReplanEventTypeToPrisma(replanEventData.type),
          description: replanEventData.description || `Affected interviews: ${replanEventData.affectedInterviewsCount}`,
        },
      });

      // Bulk create schedule changes
      if (changesData.length > 0) {
        await tx.scheduleChange.createMany({
          data: changesData.map(change => ({
            replanEventId: event.id,
            interviewId: change.interviewId,
            changeType: mapChangeTypeToPrisma(change.changeType),
            oldRoomId: change.beforeState.roomId,
            newRoomId: change.afterState.roomId,
            oldPanelId: change.beforeState.panelId,
            newPanelId: change.afterState.panelId,
            oldStartTime: new Date(change.beforeState.startTime),
            newStartTime: new Date(change.afterState.startTime),
            reason: change.reason,
            affectedStudent: change.afterState.studentId,
            affectedCompany: change.afterState.companyId,
          })),
        });
      }

      // Update interviews in chunks to avoid timeout
      // Sort by ID to prevent deadlocks across concurrent transactions
      const sortedInterviews = [...updatedInterviews].sort((a, b) => a.id.localeCompare(b.id));
      
      const BATCH_SIZE = 50;
      for (let i = 0; i < sortedInterviews.length; i += BATCH_SIZE) {
        const batch = sortedInterviews.slice(i, i + BATCH_SIZE);
        await Promise.all(
          batch.map(interview =>
            tx.interview.upsert({
              where: { id: interview.id },
              update: {
                weekId: interview.weekId,
                panelId: interview.panelId,
                roomId: interview.roomId,
                startTime: new Date(interview.startTime),
                endTime: new Date(interview.endTime),
                status: interview.status as any,
                unscheduledReason: interview.unscheduledReason || null,
              },
              create: {
                id: interview.id,
                weekId: interview.weekId,
                studentId: interview.studentId,
                companyId: interview.companyId,
                panelId: interview.panelId,
                roomId: interview.roomId,
                day: interview.day,
                startTime: new Date(interview.startTime),
                endTime: new Date(interview.endTime),
                status: interview.status as any,
                unscheduledReason: interview.unscheduledReason || null,
              },
            })
          )
        );
      }

      return {
        ...replanEventData,
        id: event.id,
        createdAt: event.createdAt,
      } as ReplanEvent;
    }, {
      timeout: 30000 // Increase transaction timeout to 30s
    });
  }

  async resetAll(): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.conflict.deleteMany({});
      await tx.scheduleChange.deleteMany({});
      await tx.replanEvent.deleteMany({});
      await tx.interview.deleteMany({});
      await tx.shortlist.deleteMany({});
      await tx.panel.deleteMany({});
      await tx.room.deleteMany({});
      await tx.company.deleteMany({});
      await tx.student.deleteMany({});
      await tx.placementWeek.deleteMany({});
    }, {
      timeout: 60000 // 60s for full reset
    });
  }

  async saveFullDataset(dataset: {
    students: Student[];
    companies: Company[];
    panels: Panel[];
    rooms: Room[];
    shortlists: Shortlist[];
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // 1. Clear existing
      await tx.conflict.deleteMany({});
      await tx.scheduleChange.deleteMany({});
      await tx.replanEvent.deleteMany({});
      await tx.interview.deleteMany({});
      await tx.shortlist.deleteMany({});
      await tx.panel.deleteMany({});
      await tx.room.deleteMany({});
      await tx.company.deleteMany({});
      await tx.student.deleteMany({});
      // Note: We intentionally do NOT wipe placementWeek here to support 
      // bootstrap scenarios where a week is created before data is populated.
      // Full wipe is handled by resetAll().

      // 2. Save new
      if (dataset.students.length > 0) {
        await tx.student.createMany({
          data: dataset.students.map(s => ({
            id: s.id,
            collegeId: s.rollNumber,
            name: s.name,
            email: s.email,
            cgpa: s.cgpa,
            branch: s.department,
            status: s.status as any,
          })),
          skipDuplicates: true,
        });
      }

      if (dataset.companies.length > 0) {
        await tx.company.createMany({
          data: dataset.companies.map(c => ({
            id: c.id,
            name: c.name,
            priorityTier: c.tier === CompanyTier.TIER_1 ? 1 : c.tier === CompanyTier.TIER_2 ? 2 : 3,
            cgpaCutoff: c.minCgpa,
            interviewDuration: c.interviewDurationMinutes,
            day: c.placementDay,
            startTime: c.operatingWindowStart,
            endTime: c.operatingWindowEnd,
            panelsCount: c.maxPanels,
          })),
          skipDuplicates: true,
        });
      }

      if (dataset.panels.length > 0) {
        await tx.panel.createMany({
          data: dataset.panels.map(p => ({
            id: p.id,
            companyId: p.companyId,
            name: p.name || `Panel`,
            active: p.isAvailable,
          })),
          skipDuplicates: true,
        });
      }

      if (dataset.rooms.length > 0) {
        await tx.room.createMany({
          data: dataset.rooms.map(r => ({
            id: r.id,
            name: r.roomNumber,
            capacity: r.capacity,
            available: r.isAvailable,
          })),
          skipDuplicates: true,
        });
      }

      if (dataset.shortlists.length > 0) {
        const BATCH_SIZE = 1000;
        for (let i = 0; i < dataset.shortlists.length; i += BATCH_SIZE) {
          const batch = dataset.shortlists.slice(i, i + BATCH_SIZE);
          await tx.shortlist.createMany({
            data: batch.map(sl => ({
              id: sl.id,
              studentId: sl.studentId,
              companyId: sl.companyId,
            })),
            skipDuplicates: true,
          });
        }
      }
    }, {
      timeout: 120000 // 2 minutes for full dataset migration
    });
  }

  async getEntityCounts(weekId?: string) {
    const whereInterviews: any = {};
    const whereDisruptions: any = {};
    const whereConflicts: any = { status: 'ACTIVE' };
    const whereReplan: any = {};

    if (weekId) {
      whereInterviews.weekId = weekId;
      whereDisruptions.weekId = weekId;
      whereConflicts.weekId = weekId;
      whereReplan.weekId = weekId;
    }

    const [students, companies, panels, rooms, shortlists, interviews, replanEvents, disruptions, activeConflicts] = await Promise.all([
      this.prisma.student.count(),
      this.prisma.company.count(),
      this.prisma.panel.count(),
      this.prisma.room.count(),
      this.prisma.shortlist.count(),
      this.prisma.interview.groupBy({
        where: whereInterviews,
        by: ['status'],
        _count: true,
      }),
      this.prisma.replanEvent.count({ where: whereReplan }),
      this.prisma.disruption.groupBy({
        where: whereDisruptions,
        by: ['status'],
        _count: true,
      }),
      this.prisma.conflict.count({ where: whereConflicts }),
    ]);

    const interviewCounts = {
      scheduled: 0,
      completed: 0,
      cancelled: 0,
      moved: 0,
      delayed: 0,
      unscheduled: 0,
    };

    interviews.forEach(group => {
      const status = group.status as string;
      if (status === 'SCHEDULED') interviewCounts.scheduled = group._count;
      if (status === 'COMPLETED') interviewCounts.completed = group._count;
      if (status === 'CANCELLED') interviewCounts.cancelled = group._count;
      if (status === 'MOVED') interviewCounts.moved = group._count;
      if (status === 'DELAYED') interviewCounts.delayed = group._count;
      if (status === 'UNSCHEDULED') interviewCounts.unscheduled = group._count;
    });

    const disruptionCounts = { pending: 0, applied: 0, resolved: 0 };
    disruptions.forEach(group => {
      if (group.status === 'PENDING') disruptionCounts.pending = group._count;
      if (group.status === 'APPLIED') disruptionCounts.applied = group._count;
      if (group.status === 'RESOLVED') disruptionCounts.resolved = group._count;
    });

    return {
      students,
      companies,
      panels,
      rooms,
      shortlists,
      interviews: interviewCounts,
      disruptions: disruptionCounts,
      replanEvents,
      activeConflicts,
    };
  }

  async getMetrics(weekId?: string): Promise<ScheduleQualityMetrics> {
    const whereInterview: any = {};
    const whereConflict: any = {};
    const whereReplan: any = {};

    if (weekId) {
      whereInterview.weekId = weekId;
      whereConflict.weekId = weekId;
      whereReplan.weekId = weekId;
    }

    const [interviews, rooms, panels, companies, conflicts, replanEventsCount, scheduleChanges] = await Promise.all([
      this.prisma.interview.findMany({ where: whereInterview }),
      this.prisma.room.findMany(),
      this.prisma.panel.findMany(),
      this.prisma.company.findMany(),
      this.prisma.conflict.findMany({ where: whereConflict }),
      this.prisma.replanEvent.count({ where: whereReplan }),
      this.prisma.scheduleChange.findMany({
        where: weekId ? { replanEvent: { weekId } } : undefined,
        select: { interviewId: true }
      }),
    ]);

    const activeScheduledInterviews: ScheduledInterview[] = interviews
      .filter((inv) => inv.status === 'SCHEDULED' || inv.status === 'COMPLETED' || inv.status === 'MOVED' || inv.status === 'DELAYED')
      .map((inv) => ({
        id: inv.id,
        studentId: inv.studentId,
        companyId: inv.companyId,
        panelId: inv.panelId || '',
        roomId: inv.roomId || '',
        day: inv.day,
        startTime: inv.startTime,
        endTime: inv.endTime,
        status: inv.status as any,
      }));

    const unscheduledInterviews = interviews
      .filter((inv) => inv.status === 'UNSCHEDULED' || inv.status === 'CANCELLED' || (inv.status !== 'SCHEDULED' && inv.status !== 'COMPLETED' && inv.status !== 'MOVED' && inv.status !== 'DELAYED' && Boolean(inv.unscheduledReason)))
      .map((inv) => ({
        id: inv.id,
        studentId: inv.studentId,
        companyId: inv.companyId,
        reason: inv.unscheduledReason || 'Unscheduled requirement',
      }));

    const companyMap = new Map<string, SchedulingCompany>();
    for (const c of companies as any[]) {
      companyMap.set(c.id, {
        id: c.id,
        name: c.name,
        priorityTier: c.priorityTier ?? (c.tier === 'TIER_1' ? 1 : c.tier === 'TIER_2' ? 2 : 3),
        cgpaCutoff: c.cgpaCutoff ?? c.minCgpa ?? 6.0,
        interviewDuration: c.interviewDuration ?? c.interviewDurationMinutes ?? 45,
        panelsCount: c.panelsCount ?? c.maxPanels ?? 3,
        day: c.day ?? c.placementDay ?? 1,
        startTime: c.startTime ?? c.operatingWindowStart ?? '09:00',
        endTime: c.endTime ?? c.operatingWindowEnd ?? '18:00',
        status: 'ACTIVE',
      });
    }

    const uniqueChangedIds = new Set(scheduleChanges.map((c) => c.interviewId));

    const calculated = ScheduleMetricsCalculator.calculate({
      scheduled: activeScheduledInterviews,
      unscheduled: unscheduledInterviews as any,
      conflicts: conflicts.map((c) => ({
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
        createdAt: c.createdAt,
      })),
      rooms: rooms.map((r) => ({ id: r.id, name: r.name, capacity: r.capacity, available: r.available })),
      panels: panels.map((p) => ({ id: p.id, name: p.name, companyId: p.companyId, active: p.active })),
      companies: companyMap,
      replanEventsCount,
      changedInterviewsCount: uniqueChangedIds.size,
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
      ...calculated,
    } as any;
  }
}
