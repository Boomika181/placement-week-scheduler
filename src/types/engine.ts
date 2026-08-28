/**
 * Engine contracts and solver interface definitions
 * Phase 1 specifies interfaces; actual algorithms will be plugged in in Phase 2.
 */

import {
  Student,
  Company,
  Panel,
  Room,
  Shortlist,
  Interview,
  Disruption,
  ReplanEvent,
  ScheduleChange,
} from './domain';
import { ScheduleValidationResult } from './metrics';

export interface DatasetGenerationConfig {
  companyCount: number; // default: 35
  studentCount: number; // default: 800
  placementDays: number; // default: 7
  roomCount: number; // default: 20
  randomSeed?: number;
}

export interface DatasetGenerationResult {
  companies: Company[];
  students: Student[];
  panels: Panel[];
  rooms: Room[];
  shortlists: Shortlist[];
  generatedAt: string | Date;
  summary: {
    totalStudents: number;
    totalCompanies: number;
    totalShortlists: number;
    totalPanels: number;
    totalRooms: number;
  };
}

export interface SchedulingInput {
  companies: Company[];
  students: Student[];
  panels: Panel[];
  rooms: Room[];
  shortlists: Shortlist[];
  days: number[];
}

export interface SchedulingResult {
  scheduledInterviews: Interview[];
  unscheduledInterviews: Array<{
    studentId: string;
    companyId: string;
    reason: string;
  }>;
  solverExecutionTimeMs: number;
  isFeasible: boolean;
  validationResult: ScheduleValidationResult;
}

export interface ReplanningInput {
  currentSchedule: Interview[];
  disruptions: Disruption[];
  companies: Company[];
  students: Student[];
  panels: Panel[];
  rooms: Room[];
  frozenInterviewIds?: string[];
}

export interface ReplanningResult {
  replanEvent: ReplanEvent;
  updatedSchedule: Interview[];
  scheduleChanges: ScheduleChange[];
  stabilityScore: number; // 0 to 1 scale measuring degree of preservation
  validationResult: ScheduleValidationResult;
}

/**
 * Dataset Generator Interface
 */
export interface IDatasetGenerator {
  generate(config?: Partial<DatasetGenerationConfig>): Promise<DatasetGenerationResult>;
}

/**
 * Scheduling Engine Interface
 */
export interface ISchedulingEngine {
  solve(input: SchedulingInput): Promise<SchedulingResult>;
}

/**
 * Replanning Engine Interface
 */
export interface IReplanningEngine {
  replan(input: ReplanningInput): Promise<ReplanningResult>;
}
