import prisma, { checkDatabaseConnection } from '../db';
import { placementRepository } from '../../db/repository';
import type { Company, CompanyStatus } from '../types';
import {
  buildPaginationMeta,
  PaginationMeta,
  PaginationParams,
} from '../validation/pagination';

export interface CompanyFilters {
  day?: number;
  status?: string;
  tier?: number;
  search?: string;
  weekId?: string;
  pagination?: PaginationParams;
}

export interface PaginatedCompaniesResult {
  data: Company[];
  total: number;
  pagination: PaginationMeta;
}

export class CompanyService {
  async getCompanies(filters?: CompanyFilters): Promise<Company[]> {
    const result = await this.getCompaniesPaginated(filters);
    return result.data;
  }

  async getCompaniesPaginated(filters?: CompanyFilters): Promise<PaginatedCompaniesResult> {
    const pagination = filters?.pagination;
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

        const [total, companies] = await Promise.all([
          prisma.company.count({ where }),
          prisma.company.findMany({
            where,
            select: {
              id: true,
              name: true,
              priorityTier: true,
              cgpaCutoff: true,
              interviewDuration: true,
              panelsCount: true,
              day: true,
              startTime: true,
              endTime: true,
              status: true,
              createdAt: true,
              updatedAt: true,
              panels: {
                select: {
                  id: true,
                  name: true,
                  active: true,
                },
              },
              _count: {
                select: {
                  shortlists: true,
                  panels: true,
                },
              },
            },
            orderBy: [{ day: 'asc' }, { priorityTier: 'asc' }, { name: 'asc' }],
            ...(pagination?.enabled ? { skip: pagination.skip, take: pagination.limit } : {}),
          }),
        ]);

        if (total > 0 || pagination?.enabled || (filters && Object.keys(filters).length > 0)) {
          const companyIds = companies.map((c) => c.id);
          const interviewCountsByCompany = new Map<
            string,
            { scheduled: number; completed: number; cancelled: number }
          >();

          if (companyIds.length > 0) {
            const interviewWhere: Record<string, unknown> = {
              companyId: { in: companyIds },
            };
            if (filters?.day !== undefined) interviewWhere.day = Number(filters.day);
            if (filters?.weekId) interviewWhere.weekId = filters.weekId;

            const grouped = await prisma.interview.groupBy({
              by: ['companyId', 'status'],
              where: interviewWhere,
              _count: { _all: true },
            });

            for (const row of grouped) {
              if (!interviewCountsByCompany.has(row.companyId)) {
                interviewCountsByCompany.set(row.companyId, {
                  scheduled: 0,
                  completed: 0,
                  cancelled: 0,
                });
              }
              const entry = interviewCountsByCompany.get(row.companyId)!;
              const count = row._count._all;
              if (
                row.status === 'SCHEDULED' ||
                row.status === 'COMPLETED' ||
                row.status === 'IN_PROGRESS'
              ) {
                entry.scheduled += count;
              }
              if (row.status === 'COMPLETED') {
                entry.completed += count;
              }
              if (row.status === 'CANCELLED') {
                entry.cancelled += count;
              }
            }
          }

          const mapped = companies.map((c) => {
            const counts = interviewCountsByCompany.get(c.id) || {
              scheduled: 0,
              completed: 0,
              cancelled: 0,
            };
            const shortCount = c._count.shortlists;
            const schedCount = counts.scheduled;
            const compCount = counts.completed;
            const cancCount = counts.cancelled;
            const unschedCount = Math.max(0, shortCount - (schedCount + compCount));

            const { _count, ...companyFields } = c;
            return {
              ...companyFields,
              panelsCount: _count.panels || c.panelsCount || 1,
              shortlistedCount: shortCount,
              scheduledCount: schedCount,
              completedCount: compCount,
              cancelledCount: cancCount,
              unscheduledCount: unschedCount,
            };
          });

          const effectiveLimit = pagination?.enabled ? pagination.limit : Math.max(1, total);
          const effectivePage = pagination?.enabled ? pagination.page : 1;

          return {
            data: mapped as unknown as Company[],
            total,
            pagination: buildPaginationMeta(total, effectivePage, effectiveLimit),
          };
        }
      } catch (error) {
        console.warn('[CompanyService.getCompanies DB error, falling back]:', error);
      }
    }

    // Repository Fallback
    const [repoCompanies, allShortlists, allInterviews, allPanels] = await Promise.all([
      placementRepository.getCompanies(),
      placementRepository.getShortlists(),
      placementRepository.getInterviews(filters?.weekId ? { weekId: filters.weekId } : undefined),
      placementRepository.getPanels(),
    ]);

    const shortlistsByCompany = new Map<string, number>();
    for (const s of allShortlists) {
      shortlistsByCompany.set(s.companyId, (shortlistsByCompany.get(s.companyId) || 0) + 1);
    }

    const scheduledByCompany = new Map<string, number>();
    for (const i of allInterviews) {
      if (filters?.day !== undefined && i.day !== Number(filters.day)) continue;
      if ((i.status as string) === 'SCHEDULED' || (i.status as string) === 'COMPLETED') {
        scheduledByCompany.set(i.companyId, (scheduledByCompany.get(i.companyId) || 0) + 1);
      }
    }

    const panelsByCompany = new Map<string, Array<{ id: string; name: string; active: boolean }>>();
    for (const p of allPanels) {
      if (!panelsByCompany.has(p.companyId)) panelsByCompany.set(p.companyId, []);
      panelsByCompany.get(p.companyId)!.push({
        id: p.id,
        name: p.name || `Panel ${p.panelNumber}`,
        active: p.isAvailable,
      });
    }

    let result = repoCompanies.map((c) => {
      const compPanels = panelsByCompany.get(c.id) || [];
      const shortCount = shortlistsByCompany.get(c.id) || 0;
      const schedCount = scheduledByCompany.get(c.id) || 0;

      return {
        ...c,
        panelsCount: compPanels.length || c.maxPanels || 1,
        shortlistedCount: shortCount,
        scheduledCount: schedCount,
        unscheduledCount: Math.max(0, shortCount - schedCount),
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

    const total = result.length;
    const sliced = pagination?.enabled
      ? result.slice(pagination.skip, pagination.skip + pagination.limit)
      : result;
    const effectiveLimit = pagination?.enabled ? pagination.limit : Math.max(1, total);
    const effectivePage = pagination?.enabled ? pagination.page : 1;

    return {
      data: sliced as unknown as Company[],
      total,
      pagination: buildPaginationMeta(total, effectivePage, effectiveLimit),
    };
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
