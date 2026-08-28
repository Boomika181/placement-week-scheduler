import { Request, Response, NextFunction } from 'express';
import { disruptionService } from '../../services/disruption.service';
import { DisruptionStatus } from '../../types/domain';

export class DisruptionController {
  async createDisruption(req: Request, res: Response, next: NextFunction) {
    try {
      const disruption = await disruptionService.createDisruption(req.body);
      res.status(201).json({
        success: true,
        data: disruption,
        message: 'Disruption recorded successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getDisruptions(req: Request, res: Response, next: NextFunction) {
    try {
      const status = req.query.status as DisruptionStatus | undefined;
      const disruptions = await disruptionService.getDisruptions(status);
      res.json({
        success: true,
        data: disruptions,
        count: disruptions.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async resolveDisruption(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const resolved = await disruptionService.markResolved(id);
      res.json({
        success: true,
        data: resolved,
        message: 'Disruption marked as resolved',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const disruptionController = new DisruptionController();
