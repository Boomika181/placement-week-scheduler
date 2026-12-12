import prisma, { checkDatabaseConnection } from '../db';
import { placementRepository } from '../../db/repository';
import type { Room } from '../types';
import {
  buildPaginationMeta,
  PaginationMeta,
  PaginationParams,
} from '../validation/pagination';

export interface RoomFilters {
  available?: boolean;
  search?: string;
  day?: number;
  weekId?: string;
  pagination?: PaginationParams;
}

export interface PaginatedRoomsResult {
  data: Room[];
  total: number;
  pagination: PaginationMeta;
}

export class RoomService {
  async getRooms(filters?: RoomFilters): Promise<Room[]> {
    const result = await this.getRoomsPaginated(filters);
    return result.data;
  }

  async getRoomsPaginated(filters?: RoomFilters): Promise<PaginatedRoomsResult> {
    const pagination = filters?.pagination;
    const isConnected = await checkDatabaseConnection();

    if (isConnected) {
      try {
        const where: Record<string, unknown> = {};
        if (filters?.available !== undefined) {
          where.available = filters.available;
        }
        if (filters?.search) {
          const q = filters.search.trim();
          where.name = { contains: q, mode: 'insensitive' };
        }

        const interviewWhere: Record<string, unknown> = {};
        if (filters?.day !== undefined) interviewWhere.day = Number(filters.day);
        if (filters?.weekId) interviewWhere.weekId = filters.weekId;

        const [total, rooms] = await Promise.all([
          prisma.room.count({ where }),
          prisma.room.findMany({
            where,
            select: {
              id: true,
              name: true,
              capacity: true,
              available: true,
              interviews: {
                where: Object.keys(interviewWhere).length > 0 ? interviewWhere : undefined,
                orderBy: { startTime: 'asc' },
                select: {
                  id: true,
                  day: true,
                  startTime: true,
                  endTime: true,
                  status: true,
                  roomId: true,
                  panelId: true,
                  company: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                  student: {
                    select: {
                      id: true,
                      name: true,
                      collegeId: true,
                    },
                  },
                  panel: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              },
            },
            orderBy: { name: 'asc' },
            ...(pagination?.enabled ? { skip: pagination.skip, take: pagination.limit } : {}),
          }),
        ]);

        if (total > 0 || pagination?.enabled || (filters && Object.keys(filters).length > 0)) {
          const effectiveLimit = pagination?.enabled ? pagination.limit : Math.max(1, total);
          const effectivePage = pagination?.enabled ? pagination.page : 1;

          return {
            data: rooms as unknown as Room[],
            total,
            pagination: buildPaginationMeta(total, effectivePage, effectiveLimit),
          };
        }
      } catch (error) {
        console.warn('[RoomService.getRooms DB error, falling back]:', error);
      }
    }

    // Repository Fallback
    const [repoRooms, allInterviews, allStudents, allCompanies, allPanels] = await Promise.all([
      placementRepository.getRooms(),
      placementRepository.getInterviews(filters?.weekId ? { weekId: filters.weekId } : undefined),
      placementRepository.getStudents(),
      placementRepository.getCompanies(),
      placementRepository.getPanels(),
    ]);

    const studentMap = new Map(allStudents.map((s) => [s.id, s]));
    const companyMap = new Map(allCompanies.map((c) => [c.id, c]));
    const panelMap = new Map(allPanels.map((p) => [p.id, p]));

    let result = repoRooms;
    if (filters?.available !== undefined) {
      result = result.filter((r) => r.isAvailable === filters.available);
    }
    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      result = result.filter(
        (r) => r.roomNumber.toLowerCase().includes(q) || r.building.toLowerCase().includes(q)
      );
    }

    const total = result.length;
    const slicedRooms = pagination?.enabled
      ? result.slice(pagination.skip, pagination.skip + pagination.limit)
      : result;

    const mapped = slicedRooms.map((r) => {
      const roomInterviews = allInterviews
        .filter((i) => i.roomId === r.id && (filters?.day === undefined || i.day === Number(filters.day)))
        .map((i) => {
          const s = studentMap.get(i.studentId);
          const c = companyMap.get(i.companyId);
          const p = i.panelId ? panelMap.get(i.panelId) : undefined;
          return {
            id: i.id,
            day: i.day,
            startTime: i.startTime,
            endTime: i.endTime,
            status: i.status,
            roomId: i.roomId,
            panelId: i.panelId,
            student: s ? { id: s.id, name: s.name, collegeId: s.rollNumber } : undefined,
            company: c ? { id: c.id, name: c.name } : undefined,
            panel: p ? { id: p.id, name: p.name || `Panel ${p.panelNumber}` } : undefined,
          };
        });

      return {
        id: r.id,
        name: (r as any).name || (r as any).roomNumber,
        capacity: r.capacity,
        available: r.isAvailable,
        interviews: roomInterviews,
      };
    });

    const effectiveLimit = pagination?.enabled ? pagination.limit : Math.max(1, total);
    const effectivePage = pagination?.enabled ? pagination.page : 1;

    return {
      data: mapped as unknown as Room[],
      total,
      pagination: buildPaginationMeta(total, effectivePage, effectiveLimit),
    };
  }

  async getRoomById(id: string): Promise<Room | null> {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const room = await prisma.room.findUnique({
          where: { id },
          include: {
            interviews: {
              include: {
                company: true,
                student: true,
              },
            },
          },
        });
        if (room) return room as unknown as Room | null;
      } catch (error) {
        console.warn('[RoomService.getRoomById error]:', error);
      }
    }

    const repoRoom = await placementRepository.getRoomById(id);
    return repoRoom as unknown as Room | null;
  }

  async createRoom(data: { name: string; capacity?: number; available?: boolean }): Promise<Room> {
    try {
      const room = await prisma.room.create({
        data: {
          name: data.name,
          capacity: data.capacity ?? 1,
          available: data.available ?? true,
        },
      });
      return room as unknown as Room;
    } catch (error) {
      console.error('[RoomService.createRoom error]:', error);
      throw error;
    }
  }

  async updateRoom(id: string, data: { name?: string; capacity?: number; available?: boolean }): Promise<Room> {
    try {
      const room = await prisma.room.update({
        where: { id },
        data,
      });
      return room as unknown as Room;
    } catch (error) {
      console.error('[RoomService.updateRoom error]:', error);
      throw error;
    }
  }
}

export const roomService = new RoomService();
