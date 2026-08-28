import { Request, Response, NextFunction } from 'express';
import { placementService } from '../../services/placement.service';

export class DatasetController {
  async generateDataset(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await placementService.generateDataset(req.body);
      res.status(201).json({
        success: true,
        data: result,
        message: 'Dataset generated successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getStudents(_req: Request, res: Response, next: NextFunction) {
    try {
      const students = await placementService.getStudents();
      res.json({
        success: true,
        data: students,
        count: students.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getCompanies(_req: Request, res: Response, next: NextFunction) {
    try {
      const companies = await placementService.getCompanies();
      res.json({
        success: true,
        data: companies,
        count: companies.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getPanels(_req: Request, res: Response, next: NextFunction) {
    try {
      const panels = await placementService.getPanels();
      res.json({
        success: true,
        data: panels,
        count: panels.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getRooms(_req: Request, res: Response, next: NextFunction) {
    try {
      const rooms = await placementService.getRooms();
      res.json({
        success: true,
        data: rooms,
        count: rooms.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getShortlists(_req: Request, res: Response, next: NextFunction) {
    try {
      const shortlists = await placementService.getShortlists();
      res.json({
        success: true,
        data: shortlists,
        count: shortlists.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async resetAll(_req: Request, res: Response, next: NextFunction) {
    try {
      await placementService.resetAll();
      res.json({
        success: true,
        message: 'All placement entities and schedule state reset successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async startNewWeek(_req: Request, res: Response, next: NextFunction) {
    try {
      await placementService.startNewWeek();
      res.json({
        success: true,
        message: 'New placement week started successfully. Previous data archived.',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getWeeks(_req: Request, res: Response, next: NextFunction) {
    try {
      const weeks = await placementService.getWeeks();
      res.json({
        success: true,
        data: weeks,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getActiveWeek(_req: Request, res: Response, next: NextFunction) {
    try {
      const week = await placementService.getActiveWeek();
      res.json({
        success: true,
        data: week,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const datasetController = new DatasetController();
