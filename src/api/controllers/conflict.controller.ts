import { Request, Response, NextFunction } from 'express';
import { conflictService } from '../../lib/services/conflictService';
import type { ConflictSeverity, ConflictStatus, ConflictType } from '../../lib/types';

export class ConflictController {
  async getConflicts(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, severity, type } = req.query;
      const conflicts = await conflictService.getConflicts({
        status: (status as ConflictStatus) || undefined,
        severity: (severity as ConflictSeverity) || undefined,
        type: (type as ConflictType) || undefined,
      });

      return res.json({
        success: true,
        source: 'engine_live_scan',
        data: conflicts,
        count: conflicts.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async scanSchedule(req: Request, res: Response, next: NextFunction) {
    try {
      const conflicts = await conflictService.scanScheduleForConflicts();
      return res.json({
        success: true,
        source: 'schedule_scan',
        data: conflicts,
        count: conflicts.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async createConflict(req: Request, res: Response, next: NextFunction) {
    try {
      const { interviewId, type, severity, description } = req.body;
      const created = await conflictService.createConflict({
        interviewId,
        type,
        severity,
        description,
      });
      return res.status(201).json({
        success: true,
        data: created,
        message: 'Conflict created successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  async resolveConflict(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const resolved = await conflictService.resolveConflict(id);
      return res.json({
        success: true,
        data: resolved,
        message: 'Conflict marked as resolved',
      });
    } catch (error) {
      next(error);
    }
  }
}

export const conflictController = new ConflictController();
