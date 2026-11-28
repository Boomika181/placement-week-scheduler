import { Request, Response, NextFunction } from 'express';
import { roomService } from '../../lib/services/roomService';
import { parsePaginationQuery } from '../../lib/validation/pagination';

export class RoomController {
  async getRooms(req: Request, res: Response, next: NextFunction) {
    try {
      const { available, search, day, weekId, page, limit } = req.query;
      const pagination = parsePaginationQuery({ page, limit });
      const result = await roomService.getRoomsPaginated({
        available: available !== undefined ? available === 'true' : undefined,
        search: search as string,
        day: day ? Number(day) : undefined,
        weekId: weekId as string,
        pagination,
      });

      return res.json({
        success: true,
        source: 'database',
        data: result.data || [],
        count: result.data ? result.data.length : 0,
        total: result.total,
        pagination: result.pagination,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getRoomById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const room = await roomService.getRoomById(id);
      if (room) {
        return res.json({ success: true, source: 'database', data: room });
      }

      return res.status(404).json({ success: false, message: 'Room not found in database' });
    } catch (error) {
      next(error);
    }
  }
}

export const roomController = new RoomController();
