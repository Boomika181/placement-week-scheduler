/**
 * API layer Request and Response contracts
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
  DisruptionType,
} from './domain';
import { ScheduleQualityMetrics, ScheduleValidationResult, ReplanDiffMetrics } from './metrics';

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  timestamp: string;
}

export interface SystemStatusResponse {
  isInitialized: boolean;
  datasetCounts: {
    students: number;
    companies: number;
    panels: number;
    rooms: number;
    shortlists: number;
  };
  scheduleCounts: {
    scheduled: number;
    completed: number;
    cancelled: number;
    unscheduled: number;
  };
  disruptionsCount: {
    pending: number;
    applied: number;
    resolved: number;
  };
  replanEventsCount: number;
  lastScheduleGeneratedAt?: string | null;
  lastReplanAt?: string | null;
}

export interface GenerateDatasetRequest {
  studentCount?: number;
  companyCount?: number;
  placementDays?: number;
  roomCount?: number;
  randomSeed?: number;
}

export interface GenerateScheduleRequest {
  days?: number[];
  options?: {
    allowOvertime?: boolean;
    tierPriorityWeight?: number;
  };
}

export interface CreateDisruptionRequest {
  type: DisruptionType;
  entityId?: string;
  delayMinutes?: number;
  day?: number;
  startTime?: string;
  endTime?: string;
  details?: string;
}

export interface ExecuteReplanRequest {
  disruptionId?: string;
  freezeCompleted?: boolean;
  preserveTimeSlots?: boolean;
}
