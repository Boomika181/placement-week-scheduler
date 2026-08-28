import { 
  ScheduledInterview, 
  SchedulingConflict, 
  SchedulingStudent, 
  SchedulingCompany, 
  SchedulingRoom, 
  SchedulingPanel, 
  TimeSlot 
} from '../scheduling/types';

export type DisruptionType = 
  | 'ROOM_UNAVAILABLE' 
  | 'COMPANY_DELAY'
  | 'COMPANY_LATE' 
  | 'PANEL_UNAVAILABLE'
  | 'STUDENT_WITHDRAWAL'
  | 'STUDENT_WITHDRAWN'
  | 'MANUAL_REPLAN';

export interface DisruptionInput {
  type: DisruptionType | string;
  day?: number;
  reason: string;
  roomId?: string;
  companyId?: string;
  panelId?: string;
  studentId?: string;
  studentIds?: string[];
  delayMinutes?: number;
  manualInterviewIds?: string[];
}

export interface ReplanChange {
  interviewId: string;
  changeType: 'ROOM_SWAP' | 'TIME_SHIFT' | 'PANEL_REASSIGN' | 'CANCELLED' | 'UNSCHEDULED' | 'UNCHANGED';
  oldRoomId?: string;
  newRoomId?: string;
  oldPanelId?: string;
  newPanelId?: string;
  oldStartTime?: Date;
  newStartTime?: Date;
  oldEndTime?: Date;
  newEndTime?: Date;
  reason: string;
  studentId: string;
  companyId: string;
  studentName?: string;
  companyName?: string;
  oldRoomName?: string;
  newRoomName?: string;
  oldPanelName?: string;
  newPanelName?: string;
}

export interface ImpactAnalysis {
  affectedInterviewIds: string[];
  affectedStudentIds: string[];
  affectedRoomIds: string[];
  affectedPanelIds: string[];
  affectedCompanyIds: string[];
  totalAffectedInterviews: number;
  totalAffectedStudents: number;
  totalAffectedResources: number;
  affectedInterviews: ScheduledInterview[];
}

export interface ReplanResult {
  replanId: string;
  trigger: DisruptionInput;
  affectedInterviews: string[];
  unchangedInterviews: string[];
  movedInterviews: string[];
  cancelledInterviews: string[];
  unscheduledInterviews: string[];
  totalAffectedInterviews?: number;
  totalUnchangedInterviews?: number;
  affectedRoomIds?: string[];
  affectedPanelIds?: string[];
  affectedStudentIds?: string[];
  changes: ReplanChange[];
  totalChanges: number;
  totalScheduledInterviews?: number;
  totalDisruptionScore: number;
  replanChurnPercentage: number;
  validation: {
    isValid: boolean;
    errors: string[];
  };
  auditLog: ReplanAuditEntry[];
}

export interface ReplanAuditEntry {
  timestamp: string;
  message: string;
  level: 'INFO' | 'WARNING' | 'ERROR' | 'SUCCESS';
  details?: any;
}
