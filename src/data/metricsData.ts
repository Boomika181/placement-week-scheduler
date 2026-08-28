export interface PlacementStats {
  totalInterviews: number;
  scheduled: number;
  unscheduled: number;
  completed: number;
  fulfillmentRate: number; // percentage, e.g. 92.8
  activeConflicts: number;
}

export interface ScheduleStatus {
  label: string;
  value: string;
  percentage: number;
  explanation: string;
  badgeVariant: 'emerald' | 'amber' | 'rose' | 'blue' | 'purple';
}

export interface RoomUtilizationItem {
  id: string;
  name: string;
  building: string;
  utilization: number; // percentage
  status: 'Active' | 'Unavailable' | 'Standby';
  isUnavailable?: boolean;
  unavailableReason?: string;
}

export interface PanelTierUtilization {
  tier: 'Tier 1' | 'Tier 2' | 'Tier 3';
  totalPanels: number;
  activePanels: number;
  utilizationPercentage: number;
  color: string;
}

export interface CompanyPerformanceRecord {
  id: string;
  name: string;
  tier: 'Tier 1' | 'Tier 2' | 'Tier 3';
  shortlisted: number;
  scheduled: number;
  unscheduled: number;
  fulfillmentRate: number;
  status: 'Healthy' | 'At Risk' | 'Capacity Limited';
}

export interface StudentShortlistDistribution {
  category: string;
  studentsCount: number;
  percentage: number;
  color: string;
}

export interface ConflictAttributionItem {
  category: string;
  conflictsCount: number;
  percentage: number;
  description: string;
  color: string;
}

export interface UnscheduledReasonItem {
  reason: string;
  count: number;
  percentage: number;
  color: string;
}

export interface ReplanStabilityMetrics {
  lastReplanEvent: string;
  eventContext: string;
  affectedInterviews: number;
  changedInterviews: number;
  unchangedInterviews: number;
  cancelledInterviews: number;
  timeChanges: number;
  roomChanges: number;
  panelChanges: number;
  scheduleChurnRate: number; // 2.4%
  stabilityScore: number; // 97.6%
}

export interface DayOverviewRecord {
  day: 'Day 1' | 'Day 2' | 'Day 3' | 'Day 4';
  dayNumber: number;
  scheduled: number;
  unscheduled: number;
  completed: number;
  conflicts: number;
  roomUtilization: number;
  panelUtilization: number;
}

export interface OperationalIssue {
  id: string;
  rank: number;
  title: string;
  description: string;
  actionLabel: string;
  targetTab: 'rooms' | 'companies' | 'conflicts' | 'replan' | 'schedule';
  severity: 'high' | 'medium' | 'low';
}

export interface PlacementMetricsStore {
  executive: PlacementStats;
  schedulePerformance: ScheduleStatus[];
  roomUtilization: {
    rooms: RoomUtilizationItem[];
    averageUtilization: number;
    highestUtilizationRoom: string;
    highestUtilizationRate: number;
    unavailableRoomsCount: number;
  };
  panelUtilization: {
    totalPanels: number;
    activePanels: number;
    standbyUnavailable: number;
    averageUtilization: number;
    byTier: PanelTierUtilization[];
  };
  companiesPerformance: CompanyPerformanceRecord[];
  studentDistribution: {
    categories: StudentShortlistDistribution[];
    averageShortlistsPerStudent: number;
    studentsWith5PlusShortlists: number;
    highestShortlistCount: number;
  };
  conflictAttribution: {
    items: ConflictAttributionItem[];
    primaryCause: string;
    totalConflictsAnalyzed: number;
  };
  unscheduledReasons: {
    items: UnscheduledReasonItem[];
    totalUnscheduled: number;
    explanation: string;
  };
  replanStability: ReplanStabilityMetrics;
  dayOverview: DayOverviewRecord[];
  bottlenecks: OperationalIssue[];
}

export const CENTRALIZED_DEMO_METRICS: PlacementMetricsStore = {
  executive: {
    totalInterviews: 800,
    scheduled: 742,
    unscheduled: 38,
    completed: 20,
    fulfillmentRate: 92.8,
    activeConflicts: 2,
  },

  schedulePerformance: [
    {
      label: 'Schedule Fulfillment',
      value: '92.8%',
      percentage: 92.8,
      explanation: 'Percentage of feasible interviews currently assigned a valid slot.',
      badgeVariant: 'emerald',
    },
    {
      label: 'Unscheduled Rate',
      value: '4.8%',
      percentage: 4.8,
      explanation: 'Percentage of interviews without a valid schedule.',
      badgeVariant: 'amber',
    },
    {
      label: 'Conflict Rate',
      value: '0.25%',
      percentage: 0.25,
      explanation: 'Percentage of scheduled interviews involved in detected conflicts.',
      badgeVariant: 'rose',
    },
    {
      label: 'Completion Rate',
      value: '2.5%',
      percentage: 2.5,
      explanation: 'Percentage of scheduled interviews already completed.',
      badgeVariant: 'blue',
    },
  ],

  roomUtilization: {
    rooms: [
      { id: 'R01', name: 'Room 01', building: 'Main Academic Block (1F)', utilization: 82, status: 'Active' },
      { id: 'R02', name: 'Room 02', building: 'Main Academic Block (1F)', utilization: 91, status: 'Active' },
      { id: 'R03', name: 'Room 03', building: 'Main Academic Block (1F)', utilization: 74, status: 'Active' },
      { id: 'R04', name: 'Room 04', building: 'Main Academic Block (1F)', utilization: 88, status: 'Active' },
      { id: 'R05', name: 'Room 05', building: 'Main Academic Block (1F)', utilization: 95, status: 'Active' },
      { id: 'R06', name: 'Room 06', building: 'Main Academic Block (2F)', utilization: 79, status: 'Active' },
      { id: 'R07', name: 'Room 07', building: 'Main Academic Block (2F)', utilization: 0, status: 'Unavailable', isUnavailable: true, unavailableReason: 'AV Hardware & Circuit Outage' },
      { id: 'R08', name: 'Room 08', building: 'Main Academic Block (2F)', utilization: 86, status: 'Active' },
      { id: 'R09', name: 'Room 09', building: 'Turing Science Tower (1F)', utilization: 81, status: 'Active' },
      { id: 'R10', name: 'Room 10', building: 'Turing Science Tower (1F)', utilization: 78, status: 'Active' },
    ],
    averageUtilization: 84,
    highestUtilizationRoom: 'Room 05',
    highestUtilizationRate: 95,
    unavailableRoomsCount: 1,
  },

  panelUtilization: {
    totalPanels: 109,
    activePanels: 109,
    standbyUnavailable: 0,
    averageUtilization: 87,
    byTier: [
      { tier: 'Tier 1', totalPanels: 47, activePanels: 47, utilizationPercentage: 92, color: '#a855f7' },
      { tier: 'Tier 2', totalPanels: 42, activePanels: 42, utilizationPercentage: 86, color: '#3b82f6' },
      { tier: 'Tier 3', totalPanels: 20, activePanels: 20, utilizationPercentage: 78, color: '#06b6d4' },
    ],
  },

  companiesPerformance: [
    { id: 'COM-001', name: 'NovaTech', tier: 'Tier 1', shortlisted: 250, scheduled: 238, unscheduled: 12, fulfillmentRate: 95.2, status: 'At Risk' },
    { id: 'COM-002', name: 'CloudCore', tier: 'Tier 1', shortlisted: 220, scheduled: 215, unscheduled: 5, fulfillmentRate: 97.7, status: 'Healthy' },
    { id: 'COM-003', name: 'FinEdge Capital', tier: 'Tier 1', shortlisted: 180, scheduled: 174, unscheduled: 6, fulfillmentRate: 96.7, status: 'Healthy' },
    { id: 'COM-004', name: 'Stripe Tech', tier: 'Tier 1', shortlisted: 190, scheduled: 182, unscheduled: 8, fulfillmentRate: 95.8, status: 'Capacity Limited' },
    { id: 'COM-005', name: 'Nexus AI Labs', tier: 'Tier 1', shortlisted: 160, scheduled: 153, unscheduled: 7, fulfillmentRate: 95.6, status: 'Healthy' },
    { id: 'COM-006', name: 'Apex Semiconductor', tier: 'Tier 2', shortlisted: 140, scheduled: 134, unscheduled: 6, fulfillmentRate: 95.7, status: 'Healthy' },
    { id: 'COM-007', name: 'DataPulse Analytics', tier: 'Tier 2', shortlisted: 110, scheduled: 107, unscheduled: 3, fulfillmentRate: 97.3, status: 'Healthy' },
    { id: 'COM-008', name: 'Quantix Research', tier: 'Tier 2', shortlisted: 95, scheduled: 91, unscheduled: 4, fulfillmentRate: 95.8, status: 'Healthy' },
    { id: 'COM-009', name: 'HyperScale Cloud', tier: 'Tier 3', shortlisted: 85, scheduled: 80, unscheduled: 5, fulfillmentRate: 94.1, status: 'Capacity Limited' },
    { id: 'COM-010', name: 'CyberVault Systems', tier: 'Tier 3', shortlisted: 70, scheduled: 68, unscheduled: 2, fulfillmentRate: 97.1, status: 'Healthy' },
  ],

  studentDistribution: {
    categories: [
      { category: '1 Company', studentsCount: 320, percentage: 40.0, color: '#3b82f6' },
      { category: '2 Companies', studentsCount: 240, percentage: 30.0, color: '#6366f1' },
      { category: '3 Companies', studentsCount: 130, percentage: 16.25, color: '#8b5cf6' },
      { category: '4 Companies', studentsCount: 68, percentage: 8.5, color: '#ec4899' },
      { category: '5+ Companies', studentsCount: 42, percentage: 5.25, color: '#f43f5e' },
    ],
    averageShortlistsPerStudent: 2.8,
    studentsWith5PlusShortlists: 42,
    highestShortlistCount: 7,
  },

  conflictAttribution: {
    items: [
      { category: 'Room Availability', conflictsCount: 12, percentage: 31.6, description: 'Interviews hindered due to room capacity & outages', color: '#f43f5e' },
      { category: 'Panel Availability', conflictsCount: 9, percentage: 23.7, description: 'Interviewer shift limits and unavailability', color: '#f97316' },
      { category: 'Student Overlap', conflictsCount: 7, percentage: 18.4, description: 'Multi-shortlisted candidate concurrent interview collisions', color: '#eab308' },
      { category: 'Company Operating Window', conflictsCount: 6, percentage: 15.8, description: 'Outside strict recruiter start/end boundaries', color: '#a855f7' },
      { category: 'Resource Exhaustion', conflictsCount: 4, percentage: 10.5, description: 'All parallel slots consumed in target building block', color: '#3b82f6' },
      { category: 'Eligibility', conflictsCount: 0, percentage: 0.0, description: 'CGPA or department prerequisite violations', color: '#64748b' },
    ],
    primaryCause: 'Room Availability',
    totalConflictsAnalyzed: 38,
  },

  unscheduledReasons: {
    items: [
      { reason: 'No feasible room', count: 16, percentage: 42.1, color: '#f43f5e' },
      { reason: 'No panel availability', count: 9, percentage: 23.7, color: '#f97316' },
      { reason: 'Operating window exhausted', count: 6, percentage: 15.8, color: '#eab308' },
      { reason: 'Student conflict', count: 4, percentage: 10.5, color: '#a855f7' },
      { reason: 'Other constraints', count: 3, percentage: 7.9, color: '#64748b' },
    ],
    totalUnscheduled: 38,
    explanation: 'This analysis identifies the constraint responsible for preventing an interview from receiving a feasible slot.',
  },

  replanStability: {
    lastReplanEvent: 'No replans executed',
    eventContext: 'No schedule adjustments have been triggered yet for this placement week.',
    affectedInterviews: 0,
    changedInterviews: 0,
    unchangedInterviews: 742,
    cancelledInterviews: 0,
    timeChanges: 0,
    roomChanges: 0,
    panelChanges: 0,
    scheduleChurnRate: 0.0,
    stabilityScore: 100.0,
  },

  dayOverview: [
    { day: 'Day 1', dayNumber: 1, scheduled: 110, unscheduled: 5, completed: 5, conflicts: 0, roomUtilization: 82, panelUtilization: 85 },
    { day: 'Day 2', dayNumber: 2, scheduled: 105, unscheduled: 4, completed: 0, conflicts: 1, roomUtilization: 85, panelUtilization: 88 },
    { day: 'Day 3', dayNumber: 3, scheduled: 108, unscheduled: 6, completed: 0, conflicts: 0, roomUtilization: 84, panelUtilization: 86 },
    { day: 'Day 4', dayNumber: 4, scheduled: 102, unscheduled: 5, completed: 0, conflicts: 1, roomUtilization: 80, panelUtilization: 82 },
  ],

  bottlenecks: [
    {
      id: 'BOT-01',
      rank: 1,
      title: 'Room Availability',
      description: '7 interviews waiting for feasible rooms in Main Academic Block due to Room 07 maintenance.',
      actionLabel: 'View Rooms',
      targetTab: 'rooms',
      severity: 'high',
    },
    {
      id: 'BOT-02',
      rank: 2,
      title: 'Panel Capacity',
      description: '5 interviews waiting for available recruiter panels during NovaTech afternoon slots.',
      actionLabel: 'View Companies',
      targetTab: 'companies',
      severity: 'medium',
    },
    {
      id: 'BOT-03',
      rank: 3,
      title: 'Operating Window',
      description: '6 interviews cannot fit inside company strict operating windows (09:00 - 18:00).',
      actionLabel: 'View Conflicts',
      targetTab: 'conflicts',
      severity: 'medium',
    },
  ],
};

export const executiveMetrics = CENTRALIZED_DEMO_METRICS.executive;

