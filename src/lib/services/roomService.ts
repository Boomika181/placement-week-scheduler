import prisma, { checkDatabaseConnection } from '../db';
import { placementRepository } from '../../db/repository';
import type { Room } from '../types';

export class RoomService {
  async getRooms(filters?: { available?: boolean; search?: string; day?: number; weekId?: string }): Promise<Room[]> {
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

        const interviewWhere: Record<string, any> = {};
        if (filters?.day !== undefined) interviewWhere.day = Number(filters.day);
        if (filters?.weekId) interviewWhere.weekId = filters.weekId;

        const rooms = await prisma.room.findMany({
          where,
          include: {
            interviews: {
              where: Object.keys(interviewWhere).length > 0 ? interviewWhere : undefined,
              include: {
                company: true,
                student: true,
                panel: true,
              },
            },
          },
          orderBy: { name: 'asc' },
        });

        if (rooms.length > 0 || (filters && Object.keys(filters).length > 0)) {
          return rooms as unknown as Room[];
        }
      } catch (error) {
        console.warn('[RoomService.getRooms DB error, falling back]:', error);
      }
    }

    // Repository Fallback
    const repoRooms = await placementRepository.getRooms();
    const allInterviews = await placementRepository.getInterviews(filters?.weekId ? { weekId: filters.weekId } : undefined);
    const allStudents = await placementRepository.getStudents();
    const allCompanies = await placementRepository.getCompanies();
    const allPanels = await placementRepository.getPanels();

    const studentMap = new Map(allStudents.map((s) => [s.id, s]));
    const companyMap = new Map(allCompanies.map((c) => [c.id, c]));
    const panelMap = new Map(allPanels.map((p) => [p.id, p]));

    let result = repoRooms;
    if (filters?.available !== undefined) {
      result = result.filter((r) => r.isAvailable === filters.available);
    }
    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      result = result.filter((r) => r.roomNumber.toLowerCase().includes(q) || r.building.toLowerCase().includes(q));
    }
    return result.map((r) => {
      const roomInterviews = allInterviews
        .filter((i) => i.roomId === r.id && (filters?.day === undefined || i.day === Number(filters.day)))
        .map((i) => ({
          ...i,
          student: i.student || studentMap.get(i.studentId),
          company: i.company || companyMap.get(i.companyId),
          panel: i.panel || panelMap.get(i.panelId),
        }));

      return {
        id: r.id,
        name: (r as any).name || (r as any).roomNumber,
        capacity: r.capacity,
        available: r.isAvailable,
        interviews: roomInterviews,
      };
    }) as unknown as Room[];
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
