import prisma, { checkDatabaseConnection } from '../db';
import { placementRepository } from '../../db/repository';
import type { Company, CompanyStatus } from '../types';

export class CompanyService {
  async getCompanies(filters?: { day?: number; status?: string; tier?: number; search?: string; weekId?: string }): Promise<Company[]> {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const where: Record<string, unknown> = {};
        if (filters?.day !== undefined) {
          where.day = Number(filters.day);
        }
        if (filters?.status) {
          where.status = filters.status as CompanyStatus;
        }
        if (filters?.tier !== undefined) {
          where.priorityTier = Number(filters.tier);
        }
        if (filters?.search) {
          const q = filters.search.trim();
          where.name = { contains: q, mode: 'insensitive' };
        }

        const interviewWhere: Record<string, any> = {};
        if (filters?.day !== undefined) interviewWhere.day = Number(filters.day);
        if (filters?.weekId) interviewWhere.weekId = filters.weekId;

        const companies = await prisma.company.findMany({
          where,
          include: {
            panels: true,
            shortlists: {
              include: {
                student: true,
              },
            },
            interviews: {
              where: Object.keys(interviewWhere).length > 0 ? interviewWhere : undefined,
            },
          },
          orderBy: [{ day: 'asc' }, { priorityTier: 'asc' }, { name: 'asc' }],
        });

        if (companies.length > 0 || (filters && Object.keys(filters).length > 0)) {
          const mapped = companies.map((c) => {
            const shortlists = c.shortlists || [];
            const interviews = c.interviews || [];
            const panels = c.panels || [];
            const schedCount = interviews.filter((i) => i.status === 'SCHEDULED' || i.status === 'COMPLETED' || (i.status as any) === 'IN_PROGRESS').length;
            const compCount = interviews.filter((i) => i.status === 'COMPLETED').length;
            const cancCount = interviews.filter((i) => i.status === 'CANCELLED').length;
            const shortCount = shortlists.length;
            const unschedCount = Math.max(0, shortCount - (schedCount + compCount));

            return {
              ...c,
              panelsCount: panels.length || c.panelsCount || 1,
              shortlistedCount: shortCount,
              scheduledCount: schedCount,
              completedCount: compCount,
              cancelledCount: cancCount,
              unscheduledCount: unschedCount,
            };
          });

          return mapped as unknown as Company[];
        }
      } catch (error) {
        console.warn('[CompanyService.getCompanies DB error, falling back]:', error);
      }
    }

    // Repository Fallback
    const repoCompanies = await placementRepository.getCompanies();
    const allShortlists = await placementRepository.getShortlists();
    const allInterviews = await placementRepository.getInterviews(filters?.weekId ? { weekId: filters.weekId } : undefined);
    const allPanels = await placementRepository.getPanels();

    let result = repoCompanies.map((c) => {
      const compShortlists = allShortlists.filter((s) => s.companyId === c.id);
      const compInterviews = allInterviews.filter((i) => i.companyId === c.id && (filters?.day === undefined || i.day === Number(filters.day)));
      const compPanels = allPanels.filter((p) => p.companyId === c.id);
      const schedCount = compInterviews.filter((i) => (i.status as string) === 'SCHEDULED' || (i.status as string) === 'COMPLETED').length;

      return {
        ...c,
        panelsCount: compPanels.length || c.maxPanels || 1,
        shortlistedCount: compShortlists.length,
        scheduledCount: schedCount,
        unscheduledCount: Math.max(0, compShortlists.length - schedCount),
        shortlists: compShortlists,
        interviews: compInterviews,
        panels: compPanels,
      };
    });

    if (filters?.day !== undefined) {
      result = result.filter((c) => c.placementDay === Number(filters.day));
    }
    if (filters?.tier !== undefined) {
      const targetTier = filters.tier === 1 ? 'TIER_1' : filters.tier === 2 ? 'TIER_2' : 'TIER_3';
      result = result.filter((c) => c.tier === targetTier);
    }
    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      result = result.filter((c) => c.name.toLowerCase().includes(q));
    }
    return result as unknown as Company[];
  }

  async getCompanyById(id: string): Promise<Company | null> {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const company = await prisma.company.findUnique({
          where: { id },
          include: {
            panels: true,
            shortlists: { include: { student: true } },
            interviews: { include: { student: true, room: true, panel: true } },
          },
        });
        if (company) return company as unknown as Company | null;
      } catch (error) {
        console.warn('[CompanyService.getCompanyById error]:', error);
      }
    }

    const repoCompany = await placementRepository.getCompanyById(id);
    return repoCompany as unknown as Company | null;
  }

  async createCompany(data: {
    name: string;
    priorityTier?: number;
    cgpaCutoff: number;
    interviewDuration?: number;
    panelsCount?: number;
    day?: number;
    startTime: string;
    endTime: string;
    status?: CompanyStatus;
  }): Promise<Company> {
    try {
      const created = await prisma.company.create({
        data: {
          name: data.name,
          priorityTier: data.priorityTier ?? 1,
          cgpaCutoff: data.cgpaCutoff,
          interviewDuration: data.interviewDuration ?? 45,
          panelsCount: data.panelsCount ?? 1,
          day: data.day ?? 1,
          startTime: data.startTime,
          endTime: data.endTime,
          status: (data.status as any) || 'ACTIVE',
        },
      });
      return created as unknown as Company;
    } catch (error) {
      console.error('[CompanyService.createCompany error]:', error);
      throw error;
    }
  }

  async updateCompany(id: string, data: Partial<Omit<Company, 'id' | 'createdAt' | 'updatedAt'>>): Promise<Company> {
    try {
      const updated = await prisma.company.update({
        where: { id },
        data: data as any,
      });
      return updated as unknown as Company;
    } catch (error) {
      console.error('[CompanyService.updateCompany error]:', error);
      throw error;
    }
  }
}

export const companyService = new CompanyService();
