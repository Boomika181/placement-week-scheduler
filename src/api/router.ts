import { Router } from 'express';
import { studentController } from './controllers/student.controller';
import { companyController } from './controllers/company.controller';
import { roomController } from './controllers/room.controller';
import { panelController } from './controllers/panel.controller';
import { interviewController } from './controllers/interview.controller';
import { conflictController } from './controllers/conflict.controller';
import { replanController } from './controllers/replan.controller';
import { metricsController } from './controllers/metrics.controller';
import { datasetController } from './controllers/dataset.controller';
import { scheduleController } from './controllers/schedule.controller';
import { disruptionController } from './controllers/disruption.controller';
import { validateBody } from './middlewares/validateRequest';
import {
  CreateStudentSchema,
  CreateCompanySchema,
  CreateRoomSchema,
  CreatePanelSchema,
  CreateInterviewSchema,
  CreateConflictSchema,
  CreateReplanEventSchema,
  CreateDisruptionSchema,
  ExecuteReplanSchema,
  GenerateDatasetSchema,
  GenerateScheduleSchema,
} from '../lib/validation';

export const apiRouter = Router();

// ==========================================
// 1. Core Placement Domain API Routes
// ==========================================

// Dashboard Aggregated Overview
apiRouter.get('/dashboard', (req, res, next) => interviewController.getDashboard(req, res, next));

// Students
apiRouter.get('/students', (req, res, next) => studentController.getStudents(req, res, next));
apiRouter.get('/students/:id', (req, res, next) => studentController.getStudentById(req, res, next));

// Companies
apiRouter.get('/companies', (req, res, next) => companyController.getCompanies(req, res, next));
apiRouter.get('/companies/:id', (req, res, next) => companyController.getCompanyById(req, res, next));

// Rooms
apiRouter.get('/rooms', (req, res, next) => roomController.getRooms(req, res, next));
apiRouter.get('/rooms/:id', (req, res, next) => roomController.getRoomById(req, res, next));

// Panels
apiRouter.get('/panels', (req, res, next) => panelController.getPanels(req, res, next));

// Interviews
apiRouter.get('/interviews', (req, res, next) => interviewController.getInterviews(req, res, next));
apiRouter.patch('/interviews/:id/status', (req, res, next) => interviewController.updateInterviewStatus(req, res, next));
apiRouter.put('/interviews/:id/status', (req, res, next) => interviewController.updateInterviewStatus(req, res, next));
apiRouter.post('/interviews/:id/status', (req, res, next) => interviewController.updateInterviewStatus(req, res, next));
apiRouter.patch('/interviews/:id', (req, res, next) => interviewController.updateInterviewStatus(req, res, next));

// Schedule & Unscheduled
apiRouter.get('/schedule', (req, res, next) => scheduleController.getSchedule(req, res, next));
apiRouter.get('/schedule/grouped', (req, res, next) => interviewController.getSchedule(req, res, next));
apiRouter.get('/unscheduled', (req, res, next) => scheduleController.getUnscheduled(req, res, next));

// Conflicts
apiRouter.get('/conflicts', (req, res, next) => conflictController.getConflicts(req, res, next));
apiRouter.post('/conflicts', validateBody(CreateConflictSchema), (req, res, next) =>
  conflictController.createConflict(req, res, next)
);
apiRouter.post('/conflicts/:id/resolve', (req, res, next) =>
  conflictController.resolveConflict(req, res, next)
);

// Replanning & Replan History
apiRouter.get('/replans', (req, res, next) => replanController.getReplans(req, res, next));
apiRouter.post('/replan/analyze', (req, res, next) =>
  replanController.analyzeImpact(req, res, next)
);
apiRouter.post('/replan', (req, res, next) =>
  replanController.executeReplan(req, res, next)
);

// ==========================================
// 2. Auxiliary System & Engine Endpoints
// ==========================================
apiRouter.get('/status', (req, res, next) => metricsController.getStatus(req, res, next));
apiRouter.get('/metrics', (req, res, next) => metricsController.getMetrics(req, res, next));
apiRouter.get('/schedule/validate', (req, res, next) => scheduleController.validateSchedule(req, res, next));
apiRouter.post('/schedule/generate', validateBody(GenerateScheduleSchema), (req, res, next) =>
  scheduleController.generateSchedule(req, res, next)
);
apiRouter.get('/shortlists', (req, res, next) => datasetController.getShortlists(req, res, next));
apiRouter.get('/weeks', (req, res, next) => datasetController.getWeeks(req, res, next));
apiRouter.get('/weeks/active', (req, res, next) => datasetController.getActiveWeek(req, res, next));
apiRouter.post('/dataset/generate', validateBody(GenerateDatasetSchema), (req, res, next) =>
  datasetController.generateDataset(req, res, next)
);
apiRouter.post('/dataset/reset', (req, res, next) => datasetController.resetAll(req, res, next));
apiRouter.post('/dataset/start-new-week', (req, res, next) => datasetController.startNewWeek(req, res, next));

// Legacy aliases for disruptions & replan engine
apiRouter.get('/disruptions', (req, res, next) => disruptionController.getDisruptions(req, res, next));
apiRouter.post('/disruptions', validateBody(CreateDisruptionSchema), (req, res, next) =>
  disruptionController.createDisruption(req, res, next)
);
apiRouter.post('/disruptions/:id/resolve', (req, res, next) =>
  disruptionController.resolveDisruption(req, res, next)
);
apiRouter.get('/replan/history', (req, res, next) => replanController.getReplans(req, res, next));
