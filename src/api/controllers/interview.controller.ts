import { Request, Response, NextFunction } from 'express';
import { interviewService } from '../../lib/services/interviewService';

export class InterviewController {
  async getInterviews(req: Request, res: Response, next: NextFunction) {
    try {
      const { day, weekId, companyId, studentId, roomId, panelId, status } = req.query;
      const interviews = await interviewService.getInterviews({
        day: day ? Number(day) : undefined,
        weekId: weekId as string,
        companyId: companyId as string,
        studentId: studentId as string,
        roomId: roomId as string,
        panelId: panelId as string,
        status: status as string,
      });

      return res.json({
        success: true,
        source: 'database',
        data: interviews || [],
        count: interviews ? interviews.length : 0,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getSchedule(req: Request, res: Response, next: NextFunction) {
    try {
      const day = req.query.day ? Number(req.query.day) : 1;
      const weekId = req.query.weekId as string;
      const schedule = await interviewService.getScheduleByDay(day, weekId);

      return res.json({
        success: true,
        source: schedule.source || 'database',
        data: schedule,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const day = req.query.day ? Number(req.query.day) : undefined;
      const weekId = req.query.weekId as string;
      const metrics = await interviewService.getDashboardMetrics(day, weekId);

      return res.json({
        success: true,
        source: metrics.source || 'database',
        data: metrics,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async updateInterviewStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id || (req.body && req.body.id);
      const { status, reason } = req.body;

      if (!id || !status) {
        return res.status(400).json({
          success: false,
          error: 'Interview ID and status are required',
        });
      }

      const updated = await interviewService.updateInterviewStatus(id, status, reason);
      if (!updated) {
        return res.status(404).json({
          success: false,
          error: 'Interview not found',
        });
      }

      return res.json({
        success: true,
        source: 'database',
        data: updated,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const interviewController = new InterviewController();
