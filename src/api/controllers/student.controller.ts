import { Request, Response, NextFunction } from 'express';
import { studentService } from '../../lib/services/studentService';

export class StudentController {
  async getStudents(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, search, branch, day, weekId } = req.query;
      const students = await studentService.getStudents({
        status: status as string,
        search: search as string,
        branch: branch as string,
        day: day ? Number(day) : undefined,
        weekId: weekId as string,
      });

      return res.json({
        success: true,
        source: 'database',
        data: students || [],
        count: students ? students.length : 0,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getStudentById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const student = await studentService.getStudentById(id);
      if (student) {
        return res.json({ success: true, source: 'database', data: student });
      }

      return res.status(404).json({ success: false, message: 'Student not found in database' });
    } catch (error) {
      next(error);
    }
  }
}

export const studentController = new StudentController();
