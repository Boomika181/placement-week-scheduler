// Domain Types for Placement Week Scheduler Backend

export type StudentStatus = 'ELIGIBLE' | 'SCHEDULED' | 'COMPLETED' | 'UNSCHEDULED' | 'WITHDRAWN';

export type CompanyStatus = 'ACTIVE' | 'DELAYED' | 'COMPLETED' | 'AT_RISK';

export type InterviewStatus =
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED'
  | 'MOVED'
  | 'DELAYED'
  | 'UNSCHEDULED';

export type ReplanEventType =
  | 'COMPANY_DELAY'
  | 'PANEL_UNAVAILABLE'
  | 'STUDENT_WITHDRAWAL'
  | 'ROOM_UNAVAILABLE'
  | 'MANUAL_REPLAN';

export type ChangeType =
  | 'MOVED_TIME'
  | 'MOVED_ROOM'
  | 'MOVED_PANEL'
  | 'CANCELLED'
  | 'REASSIGNED'
  | 'UNSCHEDULED';

export type ConflictType =
  | 'STUDENT_OVERLAP'
  | 'ROOM_OVERLAP'
  | 'PANEL_OVERLAP'
  | 'COMPANY_WINDOW_VIOLATION'
  | 'CGPA_VIOLATION'
  | 'SHORTLIST_VIOLATION'
  | 'INACTIVE_PANEL'
  | 'UNAVAILABLE_ROOM'
  | 'WRONG_PLACEMENT_DAY'
  | 'WITHDRAWN_STUDENT'
  | 'ROOM_CONFLICT'
  | 'PANEL_CONFLICT'
  | 'OPERATING_WINDOW'
  | 'ELIGIBILITY'
  | 'RESOURCE_EXHAUSTION';

export type ConflictSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type ConflictStatus = 'ACTIVE' | 'RESOLVED';

export interface Student {
  id: string;
  name: string;
  email: string;
  collegeId: string;
  cgpa: number;
  branch: string;
  status: StudentStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
  shortlists?: Shortlist[];
  interviews?: Interview[];
}

export interface Company {
  id: string;
  name: string;
  priorityTier: number; // 1, 2, or 3
  cgpaCutoff: number;
  interviewDuration: number; // in minutes
  panelsCount: number;
  day: number; // 1 to 4
  startTime: string; // "09:00"
  endTime: string; // "17:00"
  status: CompanyStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
  panels?: Panel[];
  shortlists?: Shortlist[];
  interviews?: Interview[];
}

export interface Room {
  id: string;
  name: string;
  capacity: number;
  available: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
  interviews?: Interview[];
}

export interface Panel {
  id: string;
  name: string;
  companyId: string;
  company?: Company;
  active: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
  interviews?: Interview[];
}

export interface Shortlist {
  id: string;
  studentId: string;
  student?: Student;
  companyId: string;
  company?: Company;
  createdAt: Date | string;
}

export interface Interview {
  id: string;
  studentId: string;
  student?: Student;
  companyId: string;
  company?: Company;
  panelId?: string | null;
  panel?: Panel | null;
  roomId?: string | null;
  room?: Room | null;
  day: number;
  startTime: Date | string;
  endTime: Date | string;
  status: InterviewStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
  conflicts?: Conflict[];
  scheduleChanges?: ScheduleChange[];
}

export interface ReplanEvent {
  id: string;
  type: ReplanEventType;
  description: string;
  createdAt: Date | string;
  scheduleChanges?: ScheduleChange[];
}

export interface ScheduleChange {
  id: string;
  replanEventId: string;
  replanEvent?: ReplanEvent;
  interviewId: string;
  interview?: Interview;
  changeType: ChangeType;
  oldRoomId?: string | null;
  newRoomId?: string | null;
  oldPanelId?: string | null;
  newPanelId?: string | null;
  oldStartTime?: Date | string | null;
  newStartTime?: Date | string | null;
  reason: string;
  affectedStudent?: string | null;
  affectedCompany?: string | null;
  createdAt: Date | string;
}

export interface Conflict {
  id: string;
  interviewId?: string | null;
  interview?: Interview | null;
  type: ConflictType;
  severity: ConflictSeverity;
  description: string;
  status: ConflictStatus;
  createdAt: Date | string;
  resolvedAt?: Date | string | null;
}

// API Query & Filter interfaces
export interface QueryFilters {
  day?: number;
  companyId?: string;
  studentId?: string;
  roomId?: string;
  panelId?: string;
  status?: string;
  severity?: ConflictSeverity;
  tier?: number;
  search?: string;
}

// Dashboard Aggregation API Response
export interface DashboardMetricsResponse {
  source: 'database' | 'error';
  totalStudents: number;
  scheduledInterviews: number;
  unscheduledInterviews: number;
  completedInterviews: number;
  movedInterviews: number;
  delayedInterviews: number;
  activeConflicts: number;
  totalRooms: number;
  availableRooms: number;
  occupiedRooms: number;
  totalPanels: number;
  activePanels: number;
  scheduleFulfillmentRate: number; // percentage e.g. 92.8
  conflictRate: number;
  disruptionImpact: number; // percentage
  day: number;
}

// Schedule Room Grouping API Response
export interface ScheduleByRoom {
  roomId: string;
  roomName: string;
  available: boolean;
  interviews: Array<{
    id: string;
    day: number;
    startTime: string;
    endTime: string;
    status: InterviewStatus;
    student: {
      id: string;
      name: string;
      collegeId: string;
      cgpa: number;
      branch: string;
    };
    company: {
      id: string;
      name: string;
      priorityTier: number;
    };
    room: {
      id: string;
      name: string;
    };
    panel?: {
      id: string;
      name: string;
    } | null;
  }>;
}

export interface ScheduleApiResponse {
  source: 'database' | 'error';
  day: number;
  totalScheduled: number;
  rooms: ScheduleByRoom[];
}

// Conflict API Formatted Response
export interface ConflictApiResponseItem {
  id: string;
  type: ConflictType;
  severity: ConflictSeverity;
  status: ConflictStatus;
  day: number;
  startTime: string;
  endTime: string;
  time?: string;
  description: string;
  affectedInterviews: string[];
  recommendedAction: string;
  createdAt: string;
  resolvedAt?: string | null;
  student?: {
    id: string;
    name: string;
    collegeId: string;
    cgpa?: number;
    status?: string;
  } | null;
  company?: {
    id: string;
    name: string;
    priorityTier: number;
  } | null;
  room?: {
    id: string;
    name: string;
  } | null;
  panel?: {
    id: string;
    name: string;
  } | null;
}
