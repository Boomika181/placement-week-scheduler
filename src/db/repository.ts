/**
 * Isolated Database Repository for The Placement Week Scheduler
 * Encapsulates all persistence logic away from services and controllers.
 */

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
  Conflict,
  PlacementWeek,
  StudentStatus,
  InterviewStatus,
  DisruptionStatus,
  ConflictStatus,
} from '../types/domain';

import { ScheduleQualityMetrics } from '../types/metrics';
import { ScheduledInterview, SchedulingCompany } from '../lib/scheduling/types';
import { ScheduleMetricsCalculator } from '../lib/scheduling/metrics';

export interface IPlacementRepository {
  // Week operations
  getWeeks(): Promise<PlacementWeek[]>;
  getWeekById(id: string): Promise<PlacementWeek | null>;
  getActiveWeek(): Promise<PlacementWeek | null>;
  createWeek(week: Omit<PlacementWeek, 'id' | 'createdAt' | 'updatedAt'>): Promise<PlacementWeek>;
  updateWeekStatus(id: string, status: 'ACTIVE' | 'COMPLETED'): Promise<PlacementWeek>;

  // Student operations
  getStudents(): Promise<Student[]>;
  getStudentById(id: string): Promise<Student | null>;
  saveStudents(students: Student[]): Promise<number>;
  updateStudentStatus(id: string, status: StudentStatus): Promise<Student>;

  // Company operations
  getCompanies(): Promise<Company[]>;
  getCompanyById(id: string): Promise<Company | null>;
  saveCompanies(companies: Company[]): Promise<number>;

  // Panel operations
  getPanels(): Promise<Panel[]>;
  getPanelsByCompanyId(companyId: string): Promise<Panel[]>;
  savePanels(panels: Panel[]): Promise<number>;
  updatePanel(id: string, update: Partial<Panel>): Promise<Panel>;
  updatePanelAvailability(id: string, isAvailable: boolean): Promise<Panel>;

  // Room operations
  getRooms(): Promise<Room[]>;
  getRoomById(id: string): Promise<Room | null>;
  saveRooms(rooms: Room[]): Promise<number>;
  updateRoom(id: string, update: Partial<Room>): Promise<Room>;
  updateRoomAvailability(id: string, isAvailable: boolean): Promise<Room>;

  // Shortlist operations
  getShortlists(): Promise<Shortlist[]>;
  saveShortlists(shortlists: Shortlist[]): Promise<number>;

  // Interview operations
  getInterviews(filters?: { weekId?: string; day?: number; status?: InterviewStatus; companyId?: string }): Promise<Interview[]>;
  getInterviewById(id: string): Promise<Interview | null>;
  saveInterviews(interviews: Interview[]): Promise<number>;
  updateInterview(id: string, update: Partial<Interview>): Promise<Interview>;
  clearInterviews(weekId: string): Promise<void>;

  // Disruption operations
  getDisruptions(filters?: { weekId?: string; status?: DisruptionStatus }): Promise<Disruption[]>;
  getDisruptionById(id: string): Promise<Disruption | null>;
  createDisruption(disruption: Omit<Disruption, 'id' | 'createdAt'>): Promise<Disruption>;
  updateDisruptionStatus(id: string, status: DisruptionStatus): Promise<Disruption>;

  // Conflict operations
  getConflicts(filters?: { weekId?: string; status?: ConflictStatus; interviewId?: string }): Promise<Conflict[]>;
  saveConflicts(conflicts: Conflict[]): Promise<number>;
  resolveConflict(id: string): Promise<Conflict>;

  // Replan operations (Transactional)
  getReplanEvents(weekId?: string): Promise<ReplanEvent[]>;
  getScheduleChangesByEventId(eventId: string): Promise<ScheduleChange[]>;
  saveReplanTransaction(
    replanEvent: Omit<ReplanEvent, 'id' | 'createdAt'>,
    changes: Omit<ScheduleChange, 'id' | 'createdAt' | 'replanEventId'>[],
    updatedInterviews: Interview[]
  ): Promise<ReplanEvent>;

  // Clear all data
  resetAll(): Promise<void>;

  // Save full dataset in a single transaction
  saveFullDataset(dataset: {
    students: Student[];
    companies: Company[];
    panels: Panel[];
    rooms: Room[];
    shortlists: Shortlist[];
  }): Promise<void>;

  // Counts / Health
  getEntityCounts(weekId?: string): Promise<{
    students: number;
    companies: number;
    panels: number;
    rooms: number;
    shortlists: number;
    interviews: {
      scheduled: number;
      completed: number;
      cancelled: number;
      unscheduled: number;
    };
    disruptions: {
      pending: number;
      applied: number;
      resolved: number;
    };
    replanEvents: number;
  }>;

  getMetrics(weekId?: string): Promise<ScheduleQualityMetrics>;
}

import { PrismaPlacementRepository } from './prisma-repository';
import { prisma } from '../lib/db';

/**
 * In-Memory fallback implementation
 */
class InMemoryPlacementRepository implements IPlacementRepository {
  private weeks: Map<string, PlacementWeek> = new Map();
  private students: Map<string, Student> = new Map();
  private companies: Map<string, Company> = new Map();
  private panels: Map<string, Panel> = new Map();
  private rooms: Map<string, Room> = new Map();
  private shortlists: Map<string, Shortlist> = new Map();
  private interviews: Map<string, Interview> = new Map();
  private disruptions: Map<string, Disruption> = new Map();
  private replanEvents: Map<string, ReplanEvent> = new Map();
  private scheduleChanges: Map<string, ScheduleChange> = new Map();
  private conflicts: Map<string, Conflict> = new Map();

  async getWeeks(): Promise<PlacementWeek[]> {
    return Array.from(this.weeks.values());
  }

  async getWeekById(id: string): Promise<PlacementWeek | null> {
    return this.weeks.get(id) || null;
  }

  async getActiveWeek(): Promise<PlacementWeek | null> {
    return Array.from(this.weeks.values()).find(w => w.status === 'ACTIVE') || null;
  }

  async createWeek(week: Omit<PlacementWeek, 'id' | 'createdAt' | 'updatedAt'>): Promise<PlacementWeek> {
    const id = `week-${Date.now()}`;
    const created: PlacementWeek = {
      ...week,
      id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.weeks.set(id, created);
    return created;
  }

  async updateWeekStatus(id: string, status: 'ACTIVE' | 'COMPLETED'): Promise<PlacementWeek> {
    const week = this.weeks.get(id);
    if (!week) throw new Error(`Week ${id} not found`);
    const updated = { ...week, status, updatedAt: new Date() };
    this.weeks.set(id, updated);
    return updated;
  }

  async getStudents(): Promise<Student[]> {
    return Array.from(this.students.values());
  }

  async getStudentById(id: string): Promise<Student | null> {
    return this.students.get(id) || null;
  }

  async saveStudents(students: Student[]): Promise<number> {
    for (const student of students) {
      this.students.set(student.id, student);
    }
    return students.length;
  }

  async updateStudentStatus(id: string, status: StudentStatus): Promise<Student> {
    const student = this.students.get(id);
    if (!student) throw new Error(`Student with id ${id} not found`);
    const updated = { ...student, status, updatedAt: new Date() };
    this.students.set(id, updated);
    return updated;
  }

  async getCompanies(): Promise<Company[]> {
    return Array.from(this.companies.values());
  }

  async getCompanyById(id: string): Promise<Company | null> {
    return this.companies.get(id) || null;
  }

  async saveCompanies(companies: Company[]): Promise<number> {
    for (const company of companies) {
      this.companies.set(company.id, company);
    }
    return companies.length;
  }

  async getPanels(): Promise<Panel[]> {
    return Array.from(this.panels.values());
  }

  async getPanelsByCompanyId(companyId: string): Promise<Panel[]> {
    return Array.from(this.panels.values()).filter((p) => p.companyId === companyId);
  }

  async savePanels(panels: Panel[]): Promise<number> {
    for (const panel of panels) {
      this.panels.set(panel.id, panel);
    }
    return panels.length;
  }

  async updatePanel(id: string, update: Partial<Panel>): Promise<Panel> {
    const panel = this.panels.get(id);
    if (!panel) throw new Error(`Panel with id ${id} not found`);
    const updated = { ...panel, ...update, updatedAt: new Date() };
    this.panels.set(id, updated);
    return updated;
  }

  async updatePanelAvailability(id: string, isAvailable: boolean): Promise<Panel> {
    return this.updatePanel(id, { isAvailable });
  }

  async getRooms(): Promise<Room[]> {
    return Array.from(this.rooms.values());
  }

  async getRoomById(id: string): Promise<Room | null> {
    return this.rooms.get(id) || null;
  }

  async saveRooms(rooms: Room[]): Promise<number> {
    for (const room of rooms) {
      this.rooms.set(room.id, room);
    }
    return rooms.length;
  }

  async updateRoom(id: string, update: Partial<Room>): Promise<Room> {
    const room = this.rooms.get(id);
    if (!room) throw new Error(`Room with id ${id} not found`);
    const updated = { ...room, ...update, updatedAt: new Date() };
    this.rooms.set(id, updated);
    return updated;
  }

  async updateRoomAvailability(id: string, isAvailable: boolean): Promise<Room> {
    return this.updateRoom(id, { isAvailable });
  }

  async getShortlists(): Promise<Shortlist[]> {
    return Array.from(this.shortlists.values());
  }

  async saveShortlists(shortlists: Shortlist[]): Promise<number> {
    for (const shortlist of shortlists) {
      this.shortlists.set(shortlist.id, shortlist);
    }
    return shortlists.length;
  }

  async getInterviews(filters?: { weekId?: string; day?: number; status?: InterviewStatus; companyId?: string }): Promise<Interview[]> {
    let list = Array.from(this.interviews.values());
    if (filters?.weekId !== undefined) {
      list = list.filter((i) => i.weekId === filters.weekId);
    }
    if (filters?.day !== undefined) {
      list = list.filter((i) => i.day === filters.day);
    }
    if (filters?.status !== undefined) {
      list = list.filter((i) => i.status === filters.status);
    }
    if (filters?.companyId !== undefined) {
      list = list.filter((i) => i.companyId === filters.companyId);
    }
    return list;
  }

  async getInterviewById(id: string): Promise<Interview | null> {
    let inv = this.interviews.get(id);
    if (!inv && this.interviews.size === 0) {
      const { scheduleService } = await import('../services/schedule.service');
      await scheduleService.getSchedule();
      inv = this.interviews.get(id);
    }
    return inv || null;
  }

  async saveInterviews(interviews: Interview[]): Promise<number> {
    for (const interview of interviews) {
      this.interviews.set(interview.id, interview);
    }
    return interviews.length;
  }

  async updateInterview(id: string, update: Partial<Interview>): Promise<Interview> {
    let interview = this.interviews.get(id);
    if (!interview && this.interviews.size === 0) {
      const { scheduleService } = await import('../services/schedule.service');
      await scheduleService.getSchedule();
      interview = this.interviews.get(id);
    }
    if (!interview) throw new Error(`Interview with id ${id} not found`);
    const updated = { ...interview, ...update, updatedAt: new Date() };
    this.interviews.set(id, updated);
    return updated;
  }

  async clearInterviews(weekId: string): Promise<void> {
    const toDelete = Array.from(this.interviews.values()).filter(i => i.weekId === weekId);
    for (const i of toDelete) {
      this.interviews.delete(i.id);
    }
  }

  async getDisruptions(filters?: { weekId?: string; status?: DisruptionStatus }): Promise<Disruption[]> {
    let list = Array.from(this.disruptions.values());
    if (filters?.weekId) {
      list = list.filter(d => d.weekId === filters.weekId);
    }
    if (filters?.status) {
      list = list.filter((d) => d.status === filters.status);
    }
    return list;
  }

  async getDisruptionById(id: string): Promise<Disruption | null> {
    return this.disruptions.get(id) || null;
  }

  async createDisruption(disruption: Omit<Disruption, 'id' | 'createdAt'>): Promise<Disruption> {
    const id = `disruption-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const created: Disruption = {
      ...disruption,
      id,
      createdAt: new Date(),
    };
    this.disruptions.set(id, created);
    return created;
  }

  async updateDisruptionStatus(id: string, status: DisruptionStatus): Promise<Disruption> {
    const disruption = this.disruptions.get(id);
    if (!disruption) throw new Error(`Disruption with id ${id} not found`);
    const updated = { ...disruption, status };
    this.disruptions.set(id, updated);
    return updated;
  }

  async getConflicts(filters?: { weekId?: string; status?: ConflictStatus; interviewId?: string }): Promise<Conflict[]> {
    let list = Array.from(this.conflicts.values());
    if (filters?.weekId) list = list.filter(c => c.weekId === filters.weekId);
    if (filters?.status) list = list.filter((c) => c.status === filters.status);
    if (filters?.interviewId) list = list.filter((c) => c.interviewId === filters.interviewId);
    return list;
  }

  async saveConflicts(conflicts: Conflict[]): Promise<number> {
    for (const conflict of conflicts) {
      this.conflicts.set(conflict.id, conflict);
    }
    return conflicts.length;
  }

  async resolveConflict(id: string): Promise<Conflict> {
    const conflict = this.conflicts.get(id);
    if (!conflict) throw new Error(`Conflict ${id} not found`);
    const updated = { ...conflict, status: ConflictStatus.RESOLVED, resolvedAt: new Date() };
    this.conflicts.set(id, updated);
    return updated;
  }

  async getReplanEvents(weekId?: string): Promise<ReplanEvent[]> {
    let list = Array.from(this.replanEvents.values());
    if (weekId) {
      list = list.filter(e => e.weekId === weekId);
    }
    return list.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  async getScheduleChangesByEventId(eventId: string): Promise<ScheduleChange[]> {
    return Array.from(this.scheduleChanges.values()).filter((c) => c.replanEventId === eventId);
  }

  async saveReplanTransaction(
    replanEventData: Omit<ReplanEvent, 'id' | 'createdAt'>,
    changesData: Omit<ScheduleChange, 'id' | 'createdAt' | 'replanEventId'>[],
    updatedInterviews: Interview[]
  ): Promise<ReplanEvent> {
    const replanId = `replan-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const replanEvent: ReplanEvent = {
      ...replanEventData,
      id: replanId,
      createdAt: new Date(),
    };
    this.replanEvents.set(replanId, replanEvent);

    for (const change of changesData) {
      const changeId = `change-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const fullChange: ScheduleChange = {
        ...change,
        id: changeId,
        replanEventId: replanId,
        createdAt: new Date(),
      };
      this.scheduleChanges.set(changeId, fullChange);
    }

    for (const interview of updatedInterviews) {
      this.interviews.set(interview.id, interview);
    }

    return replanEvent;
  }

  async resetAll(): Promise<void> {
    this.weeks.clear();
    this.students.clear();
    this.companies.clear();
    this.panels.clear();
    this.rooms.clear();
    this.shortlists.clear();
    this.interviews.clear();
    this.disruptions.clear();
    this.replanEvents.clear();
    this.scheduleChanges.clear();
  }

  async saveFullDataset(dataset: {
    students: Student[];
    companies: Company[];
    panels: Panel[];
    rooms: Room[];
    shortlists: Shortlist[];
  }): Promise<void> {
    // In-memory doesn't really handle multi-week well in this simplified reset,
    // but we'll clear and save the basics.
    await this.resetAll();
    await this.saveStudents(dataset.students);
    await this.saveCompanies(dataset.companies);
    await this.savePanels(dataset.panels);
    await this.saveRooms(dataset.rooms);
    await this.saveShortlists(dataset.shortlists);
  }

  async getEntityCounts(weekId?: string) {
    let interviewsList = Array.from(this.interviews.values());
    let disruptionsList = Array.from(this.disruptions.values());
    let replanList = Array.from(this.replanEvents.values());

    if (weekId) {
      interviewsList = interviewsList.filter(i => i.weekId === weekId);
      disruptionsList = disruptionsList.filter(d => d.weekId === weekId);
      replanList = replanList.filter(e => e.weekId === weekId);
    }

    return {
      students: this.students.size,
      companies: this.companies.size,
      panels: this.panels.size,
      rooms: this.rooms.size,
      shortlists: this.shortlists.size,
      interviews: {
        scheduled: interviewsList.filter((i) => i.status === InterviewStatus.SCHEDULED).length,
        completed: interviewsList.filter((i) => i.status === InterviewStatus.COMPLETED).length,
        cancelled: interviewsList.filter((i) => i.status === InterviewStatus.CANCELLED).length,
        unscheduled: interviewsList.filter((i) => Boolean(i.unscheduledReason)).length,
      },
      disruptions: {
        pending: disruptionsList.filter((d) => d.status === DisruptionStatus.PENDING).length,
        applied: disruptionsList.filter((d) => d.status === DisruptionStatus.APPLIED).length,
        resolved: disruptionsList.filter((d) => d.status === DisruptionStatus.RESOLVED).length,
      },
      replanEvents: replanList.length,
    };
  }

  async getMetrics(weekId?: string): Promise<ScheduleQualityMetrics> {
    const interviews = Array.from(this.interviews.values());
    const rooms = Array.from(this.rooms.values());
    const panels = Array.from(this.panels.values());
    const companies = this.companies;

    const scheduledEngineInterviews: ScheduledInterview[] = interviews.map((inv) => ({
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

    const conflicts = Array.from(this.conflicts.values()).map((c) => ({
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

    const companyMap = new Map<string, SchedulingCompany>();
    for (const c of Array.from(companies.values())) {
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

    const activeScheduled = scheduledEngineInterviews.filter(
      (inv) => (inv.status as string) === 'SCHEDULED' || (inv.status as string) === 'COMPLETED' || (inv.status as string) === 'MOVED' || (inv.status as string) === 'DELAYED'
    );
    const unscheduledList = Array.from(this.interviews.values())
      .filter((inv) => (inv.status as string) === 'UNSCHEDULED' || (inv.status as string) === 'CANCELLED' || ((inv.status as string) !== 'SCHEDULED' && (inv.status as string) !== 'COMPLETED' && Boolean((inv as any).unscheduledReason)))
      .map((inv) => ({
        id: inv.id,
        studentId: inv.studentId,
        companyId: inv.companyId,
        reason: (inv as any).unscheduledReason || 'Unscheduled requirement',
      }));

    const calculated = ScheduleMetricsCalculator.calculate({
      scheduled: activeScheduled,
      unscheduled: unscheduledList as any,
      conflicts,
      rooms: rooms.map(r => ({ id: r.id, name: r.roomNumber, capacity: r.capacity, available: r.isAvailable })),
      panels: panels.map(p => ({ id: p.id, name: p.name, companyId: p.companyId, active: p.isAvailable })),
      companies: companyMap,
      replanEventsCount: this.replanEvents.size,
      changedInterviewsCount: this.scheduleChanges.size,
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

// Export singleton repository instance
// If DATABASE_URL is valid and not a placeholder, use Prisma. Otherwise, fallback to In-Memory.
const isDbConfigured = process.env.DATABASE_URL && 
                      !process.env.DATABASE_URL.includes('USER:PASSWORD') && 
                      !process.env.DATABASE_URL.includes('[YOUR-PASSWORD]');

export const placementRepository: IPlacementRepository = isDbConfigured 
  ? new PrismaPlacementRepository(prisma)
  : new InMemoryPlacementRepository();
