import { Request, Response, NextFunction } from 'express';
import { metricsService } from '../../services/metrics.service';

export class MetricsController {
  async getStatus(_req: Request, res: Response, next: NextFunction) {
    try {
      const status = await metricsService.getSystemStatus();
      res.json({
        success: true,
        data: status,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getMetrics(_req: Request, res: Response, next: NextFunction) {
    try {
      const metrics = await metricsService.getScheduleMetrics();
      res.json({
        success: true,
        data: metrics,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const metricsController = new MetricsController();
