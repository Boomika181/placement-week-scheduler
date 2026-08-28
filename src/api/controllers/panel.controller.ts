import { Request, Response, NextFunction } from 'express';
import { panelService } from '../../lib/services/panelService';

export class PanelController {
  async getPanels(req: Request, res: Response, next: NextFunction) {
    try {
      const { companyId, active } = req.query;
      const panels = await panelService.getPanels({
        companyId: companyId as string,
        active: active !== undefined ? active === 'true' : undefined,
      });

      return res.json({
        success: true,
        source: 'database',
        data: panels || [],
        count: panels ? panels.length : 0,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const panelController = new PanelController();
