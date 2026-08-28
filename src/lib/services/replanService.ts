import prisma, { checkDatabaseConnection } from '../db';
import { placementRepository } from '../../db/repository';
import { 
  SchedulingStudent, 
  SchedulingCompany, 
  SchedulingRoom, 
  SchedulingPanel, 
  ScheduledInterview 
} from '../scheduling/types';
import { 
  DisruptionInput, 
  ImpactAnalysis, 
  ReplanResult 
} from '../replanning/types';
import { Replanner } from '../replanning/replanner';
import { ReplanAuditor } from '../replanning/audit';
import { ImpactAnalyzer } from '../replanning/impact-analyzer';

export class ReplanService {
  async getReplans() {
    const isConnected = await checkDatabaseConnection();
    if (!isConnected) return [];

    return await prisma.replanEvent.findMany({
      include: {
        scheduleChanges: {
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
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async analyzeImpact(disruption: DisruptionInput): Promise<ReplanResult> {
    const data = await this.loadAllData();
    const replanner = new Replanner(
      data.interviews,
      data.studentMap,
      data.companyMap,
      data.rooms,
      data.panels,
      data.shortlistSet
    );
    return replanner.execute(disruption);
  }

  async executeReplan(disruption: DisruptionInput): Promise<ReplanResult> {
    const data = await this.loadAllData();
    
    const replanner = new Replanner(
      data.interviews,
      data.studentMap,
      data.companyMap,
      data.rooms,
      data.panels,
      data.shortlistSet
    );

    const result = await replanner.execute(disruption);

    if (result.validation.isValid && result.totalChanges > 0) {
      await ReplanAuditor.persistChanges(
        result.replanId,
        disruption.type,
        disruption.reason,
        result.changes
      );
    }

    return result;
  }

  private async loadAllData() {
    const isConnected = await checkDatabaseConnection();
    
    let dbStudents: any[] = [];
    let dbCompanies: any[] = [];
    let dbRooms: any[] = [];
    let dbPanels: any[] = [];
    let dbShortlists: any[] = [];
    let dbInterviews: any[] = [];

    if (isConnected) {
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
    } else {
      // Fallback to repository
      const repo = placementRepository;
      const s = await repo.getStudents();
      const c = await repo.getCompanies();
      const r = await repo.getRooms();
      const p = await repo.getPanels();
      const sl = await repo.getShortlists();
      const i = await repo.getInterviews();

      dbStudents = s.map(x => ({ ...x, collegeId: x.rollNumber, branch: x.department }));
      dbCompanies = c.map(x => ({ ...x, priorityTier: x.tier === 'TIER_1' ? 1 : 2, cgpaCutoff: x.minCgpa, interviewDuration: x.interviewDurationMinutes, panelsCount: x.maxPanels, day: x.placementDay, startTime: x.operatingWindowStart, endTime: x.operatingWindowEnd, status: 'ACTIVE' }));
      dbRooms = r.map(x => ({ ...x, name: x.roomNumber, available: x.isAvailable }));
      dbPanels = p.map(x => ({ ...x, name: x.name || `Panel ${x.panelNumber}`, active: x.isAvailable }));
      dbShortlists = sl;
      dbInterviews = i;
    }

    const studentMap = new Map<string, SchedulingStudent>();
    for (const s of dbStudents) {
      studentMap.set(s.id, {
        id: s.id,
        name: s.name,
        email: s.email,
        collegeId: s.collegeId || s.rollNumber,
        cgpa: Number(s.cgpa),
        branch: s.branch || s.department,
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
    const rooms: SchedulingRoom[] = dbRooms.map(r => {
      const room = {
        id: r.id,
        name: r.name || r.roomNumber,
        capacity: r.capacity,
        available: r.available ?? r.isAvailable,
      };
      roomMap.set(r.id, room);
      return room;
    });

    const panelMap = new Map<string, SchedulingPanel>();
    const panels: SchedulingPanel[] = dbPanels.map(p => {
      const panel = {
        id: p.id,
        name: p.name,
        companyId: p.companyId,
        active: p.active ?? p.isAvailable,
      };
      panelMap.set(p.id, panel);
      return panel;
    });

    const shortlistSet = new Set<string>();
    for (const sl of dbShortlists) {
      shortlistSet.add(`${sl.studentId}:${sl.companyId}`);
    }

    const interviews: ScheduledInterview[] = dbInterviews.map(inv => ({
      id: inv.id,
      studentId: inv.studentId,
      companyId: inv.companyId,
      panelId: inv.panelId || '',
      roomId: inv.roomId || '',
      day: inv.day,
      startTime: new Date(inv.startTime),
      endTime: new Date(inv.endTime),
      status: inv.status as any,
      student: studentMap.get(inv.studentId),
      company: companyMap.get(inv.companyId),
      room: inv.roomId ? roomMap.get(inv.roomId) : undefined,
      panel: inv.panelId ? panelMap.get(inv.panelId) : undefined,
    }));

    return {
      interviews,
      studentMap,
      companyMap,
      rooms,
      panels,
      shortlistSet
    };
  }
}

export const replanService = new ReplanService();
