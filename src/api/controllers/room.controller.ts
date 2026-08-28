import { Request, Response, NextFunction } from 'express';
import { roomService } from '../../lib/services/roomService';

export class RoomController {
  async getRooms(req: Request, res: Response, next: NextFunction) {
    try {
      const { available, search, day, weekId } = req.query;
      const rooms = await roomService.getRooms({
        available: available !== undefined ? available === 'true' : undefined,
        search: search as string,
        day: day ? Number(day) : undefined,
        weekId: weekId as string,
      });

      return res.json({
        success: true,
        source: 'database',
        data: rooms || [],
        count: rooms ? rooms.length : 0,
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
