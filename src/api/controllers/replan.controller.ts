import { Request, Response, NextFunction } from 'express';
import { replanService } from '../../lib/services/replanService';
import { DisruptionInput } from '../../lib/replanning/types';

export class ReplanController {
  async executeReplan(req: Request, res: Response, next: NextFunction) {
    try {
      const disruption: DisruptionInput = req.body;
      const result = await replanService.executeReplan(disruption);
      
      return res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async analyzeImpact(req: Request, res: Response, next: NextFunction) {
    try {
      const disruption: DisruptionInput = req.body;
      const impact = await replanService.analyzeImpact(disruption);
      
      return res.json({
        success: true,
        data: impact,
      });
    } catch (error) {
      next(error);
    }
  }

  async getReplans(_req: Request, res: Response, next: NextFunction) {
    try {
      const replans = await replanService.getReplans();
      return res.json({
        success: true,
        source: 'database',
        data: replans || [],
        count: replans ? replans.length : 0,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const replanController = new ReplanController();
