// Types and Interfaces for Deterministic Scheduling Engine

export type StudentStatus = 'ELIGIBLE' | 'SCHEDULED' | 'COMPLETED' | 'UNSCHEDULED' | 'WITHDRAWN';
export type CompanyStatus = 'ACTIVE' | 'DELAYED' | 'COMPLETED' | 'AT_RISK';
export type InterviewStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'FAILED';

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

export interface SchedulingStudent {
  id: string;
  name: string;
  email: string;
  collegeId: string;
  cgpa: number;
  branch: string;
  status: StudentStatus;
}

export interface SchedulingCompany {
  id: string;
  name: string;
  priorityTier: number; // 1, 2, or 3
  cgpaCutoff: number;
  interviewDuration: number; // in minutes (e.g., 45)
  panelsCount: number;
  day: number; // Placement Day 1-4
  startTime: string; // e.g. "09:00"
  endTime: string; // e.g. "18:00"
  status: CompanyStatus;
}

export interface SchedulingRoom {
  id: string;
  name: string;
  capacity: number;
  available: boolean;
}

export interface SchedulingPanel {
  id: string;
  name: string;
  companyId: string;
  active: boolean;
}

export interface SchedulingShortlist {
  id?: string;
  studentId: string;
  companyId: string;
}

export interface TimeSlot {
  day: number;
  startTime: string; // "09:00"
  endTime: string; // "09:45"
  startMinutes: number; // minutes from midnight, e.g. 540
  endMinutes: number; // minutes from midnight, e.g. 585
  startDate: Date;
  endDate: Date;
}

export interface ScheduledInterview {
  id: string;
  studentId: string;
  companyId: string;
  panelId: string;
  roomId: string;
  day: number;
  startTime: Date;
  endTime: Date;
  status: InterviewStatus;
  student?: SchedulingStudent;
  company?: SchedulingCompany;
  panel?: SchedulingPanel;
  room?: SchedulingRoom;
}

export interface AttemptedSlotAudit {
  time: string;
  status: string;
  passed: boolean;
  failureReason?: string;
}

export interface UnscheduledInterview {
  studentId: string;
  studentName: string;
  studentRoll: string;
  companyId: string;
  companyName: string;
  day: number;
  duration: number;
  reason: string;
  failedConstraints: string[];
  attemptedSlots: number;
  cgpa?: number;
  companyCutoff?: number;
  operatingWindow?: string;
  primaryBlockingConstraint?: string;
  primaryBottleneck?: string;
  secondaryBottlenecks?: string[];
  constraints?: {
    cgpaEligibility: boolean;
    shortlisted: boolean;
    companyDay: boolean;
    companyOperatingWindow: boolean;
    studentAvailability: boolean;
    roomAvailability: boolean;
    panelAvailability: boolean;
  };
  attemptedSlotsAudit?: AttemptedSlotAudit[];
}

export interface SchedulingConflict {
  id: string;
  type: ConflictType;
  severity: ConflictSeverity;
  day: number;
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
    priorityTier?: number;
  } | null;
  room?: {
    id: string;
    name: string;
  } | null;
  panel?: {
    id: string;
    name: string;
  } | null;
  startTime: string;
  endTime: string;
  description: string;
  affectedInterviews: string[];
  recommendedAction: string;
  status: ConflictStatus;
  interviewId?: string | null;
  studentId?: string;
  companyId?: string;
  roomId?: string;
  panelId?: string;
  createdAt: Date;
  resolvedAt?: Date | null;
}

export interface ConstraintResult {
  passed: boolean;
  constraintType: string;
  reason?: string;
}

export interface CandidateAssignment {
  student: SchedulingStudent;
  company: SchedulingCompany;
  panel: SchedulingPanel;
  room: SchedulingRoom;
  slot: TimeSlot;
  score: number;
  scoreBreakdown?: {
    tierBonus: number;
    waitingTimeScore: number;
    roomBalanceScore: number;
    panelBalanceScore: number;
    earlySlotBonus: number;
  };
}

export interface SchedulingInput {
  companies: SchedulingCompany[];
  students: SchedulingStudent[];
  panels: SchedulingPanel[];
  rooms: SchedulingRoom[];
  shortlists: SchedulingShortlist[];
  days?: number[];
}

export interface RoomUtilizationMetric {
  roomName: string;
  totalSlots: number;
  occupiedSlots: number;
  utilizationRate: number; // 0 - 100 percentage
}

export interface PanelUtilizationMetric {
  panelName: string;
  companyName: string;
  scheduledInterviews: number;
  totalHours: number;
}

export interface SchedulingMetrics {
  totalCandidateInterviews: number;
  scheduled: number;
  unscheduled: number;
  schedulingSuccessRate: number; // 0 - 100 percentage
  studentConflicts: number;
  roomConflicts: number;
  panelConflicts: number;
  averageStudentWaitingTime: number; // in minutes
  maximumStudentWaitingTime: number; // in minutes
  roomUtilization: Record<string, RoomUtilizationMetric>;
  panelUtilization: Record<string, PanelUtilizationMetric>;
  interviewsByDay: Record<number, number>;
  interviewsByCompanyTier: Record<number, number>;
}

export interface ScheduleValidationViolation {
  interviewId?: string;
  studentId?: string;
  companyId?: string;
  roomId?: string;
  panelId?: string;
  type: string;
  message: string;
}

export interface ScheduleValidationResult {
  isValid: boolean;
  violations: ScheduleValidationViolation[];
  totalChecked: number;
}

export interface ScheduleResult {
  scheduledInterviews: ScheduledInterview[];
  unscheduledInterviews: UnscheduledInterview[];
  conflicts: SchedulingConflict[];
  metrics: SchedulingMetrics;
  isFeasible: boolean;
  solverExecutionTimeMs: number;
  validationResult: ScheduleValidationResult;
}
