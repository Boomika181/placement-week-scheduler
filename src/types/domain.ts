/**
 * Domain types for The Placement Week Scheduler
 * Core Entities: Student, Company, Panel, Room, Shortlist, Interview, Disruption, ReplanEvent, ScheduleChange
 */

export enum StudentStatus {
  ELIGIBLE = 'ELIGIBLE',
  SCHEDULED = 'SCHEDULED',
  WITHDRAWN = 'WITHDRAWN',
  PLACED = 'PLACED',
}

export enum CompanyTier {
  TIER_1 = 'TIER_1',
  TIER_2 = 'TIER_2',
  TIER_3 = 'TIER_3',
}

export enum InterviewStatus {
  SCHEDULED = 'SCHEDULED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  MOVED = 'MOVED',
  DELAYED = 'DELAYED',
  UNSCHEDULED = 'UNSCHEDULED',
}

export enum DisruptionType {
  COMPANY_LATE = 'COMPANY_LATE',
  PANEL_UNAVAILABLE = 'PANEL_UNAVAILABLE',
  STUDENT_WITHDRAWN = 'STUDENT_WITHDRAWN',
  ROOM_UNAVAILABLE = 'ROOM_UNAVAILABLE',
}

export enum DisruptionStatus {
  PENDING = 'PENDING',
  APPLIED = 'APPLIED',
  RESOLVED = 'RESOLVED',
}

export enum ChangeType {
  MOVED_TIME = 'MOVED_TIME',
  MOVED_ROOM = 'MOVED_ROOM',
  MOVED_PANEL = 'MOVED_PANEL',
  CANCELLED = 'CANCELLED',
  REASSIGNED = 'REASSIGNED',
  UNSCHEDULED = 'UNSCHEDULED',
}

export interface Student {
  id: string;
  rollNumber: string;
  name: string;
  email: string;
  cgpa: number;
  department: string;
  status: StudentStatus;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface PlacementWeek {
  id: string;
  weekNumber: number;
  startDate: string | Date;
  endDate: string | Date;
  status: 'ACTIVE' | 'COMPLETED';
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface Company {
  id: string;
  name: string;
  tier: CompanyTier;
  minCgpa: number;
  interviewDurationMinutes: number;
  placementDay: number; // 1 | 2 | 3 | 4
  operatingWindowStart: string; // "09:00"
  operatingWindowEnd: string; // "18:00"
  maxPanels: number;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface Panel {
  id: string;
  companyId: string;
  panelNumber: number;
  name?: string | null;
  isAvailable: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface Room {
  id: string;
  roomNumber: string;
  building: string;
  capacity: number;
  isAvailable: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface Shortlist {
  id: string;
  studentId: string;
  companyId: string;
  preferenceRank: number;
  priorityScore: number;
  createdAt?: string | Date;
}

export interface Interview {
  id: string;
  weekId: string;
  studentId: string;
  companyId: string;
  panelId: string | null;
  roomId: string | null;
  day: number; // 1-4
  startTime: string | Date;
  endTime: string | Date;
  status: InterviewStatus;
  unscheduledReason?: string | null;
  replanVersion: number;
  student?: any;
  company?: any;
  panel?: any;
  room?: any;
  studentName?: string;
  companyName?: string;
  panelName?: string;
  roomName?: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface Disruption {
  id: string;
  weekId?: string | null;
  type: DisruptionType;
  entityId?: string | null;
  delayMinutes?: number | null;
  day?: number | null;
  startTime?: string | Date | null;
  endTime?: string | Date | null;
  details?: string | null;
  status: DisruptionStatus;
  createdAt?: string | Date;
}

export interface ScheduleSnapshot {
  interviewId: string;
  studentId: string;
  companyId: string;
  panelId: string | null;
  roomId: string | null;
  day: number;
  startTime: string | Date;
  endTime: string | Date;
  status: InterviewStatus;
}

export enum ReplanEventType {
  COMPANY_DELAY = 'COMPANY_DELAY',
  PANEL_UNAVAILABLE = 'PANEL_UNAVAILABLE',
  STUDENT_WITHDRAWAL = 'STUDENT_WITHDRAWAL',
  ROOM_UNAVAILABLE = 'ROOM_UNAVAILABLE',
  MANUAL_REPLAN = 'MANUAL_REPLAN',
}

export interface ReplanEvent {
  id: string;
  weekId?: string | null;
  type: ReplanEventType;
  description: string;
  disruptionId?: string | null;
  timestamp: string | Date;
  executionTimeMs: number;
  affectedInterviewsCount: number;
  frozenInterviewsCount: number;
  rescheduledCount: number;
  cancelledCount: number;
  validated: boolean;
  validationErrors?: string[] | null;
  createdAt?: string | Date;
}

export enum ConflictType {
  STUDENT_OVERLAP = 'STUDENT_OVERLAP',
  ROOM_CONFLICT = 'ROOM_CONFLICT',
  PANEL_CONFLICT = 'PANEL_CONFLICT',
  OPERATING_WINDOW = 'OPERATING_WINDOW',
  ELIGIBILITY = 'ELIGIBILITY',
  RESOURCE_EXHAUSTION = 'RESOURCE_EXHAUSTION',
}

export enum ConflictSeverity {
  CRITICAL = 'CRITICAL',
  HIGH = 'HIGH',
  MEDIUM = 'MEDIUM',
  LOW = 'LOW',
}

export enum ConflictStatus {
  ACTIVE = 'ACTIVE',
  RESOLVED = 'RESOLVED',
}

export interface Conflict {
  id: string;
  weekId?: string | null;
  interviewId?: string | null;
  type: ConflictType;
  severity: ConflictSeverity;
  description: string;
  status: ConflictStatus;
  createdAt: string | Date;
  resolvedAt?: string | Date | null;
}

export interface ScheduleChange {
  id: string;
  replanEventId: string;
  interviewId: string;
  changeType: ChangeType;
  beforeState: ScheduleSnapshot;
  afterState: ScheduleSnapshot;
  reason: string;
  createdAt?: string | Date;
}
