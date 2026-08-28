export interface CompanyPanel {
  id: string;
  name: string;
  interviewerTitle: string;
  status: 'Active' | 'Unavailable' | 'Standby';
  roomNumber: string;
}

export interface CompanyDisruption {
  type: string;
  duration: string;
  affectedCount: number;
  reason: string;
  details: string;
}

export interface CompanyScheduleSlot {
  time: string;
  student: string;
  studentRoll: string;
  room: string;
  panel: string;
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Delayed';
}

export interface CompanyRecord {
  id: string;
  name: string;
  tier: 'TIER_1' | 'TIER_2' | 'TIER_3';
  minCgpa: number;
  interviewDurationMinutes: number;
  placementDay: number;
  operatingWindowStart: string;
  operatingWindowEnd: string;
  maxPanels: number;
  shortlistedCount: number;
  scheduledCount: number;
  unscheduledCount?: number;
  category: string;
  status: 'Active' | 'Delayed' | 'Completed' | 'At Risk';
  panels?: CompanyPanel[];
  disruptions?: CompanyDisruption | null;
  schedule?: CompanyScheduleSlot[];
}

export interface StudentShortlist {
  company: string;
  tier: 'TIER_1' | 'TIER_2' | 'TIER_3';
  cutoff: number;
  eligible: boolean;
  status: 'Scheduled' | 'Completed' | 'Unscheduled' | 'Pending';
}

export interface StudentInterviewTimelineItem {
  time: string;
  company: string;
  room: string;
  panel: string;
  status: 'Completed' | 'Scheduled' | 'In Progress' | 'Cancelled';
  isConflict?: boolean;
  conflictNote?: string;
}

export interface StudentIneligibilityReason {
  company: string;
  cutoff: number;
  reason: string;
}

export interface StudentRecord {
  id: string;
  rollNumber: string;
  name: string;
  email: string;
  cgpa: number;
  department: string;
  shortlistsCount: number;
  scheduledCount: number;
  unscheduledCount?: number;
  status: 'ELIGIBLE' | 'SCHEDULED' | 'COMPLETED' | 'UNSCHEDULED' | 'WITHDRAWN' | 'PLACED';
  nextInterview?: string;
  eligibleCompanies?: string[];
  ineligibleCompanies?: StudentIneligibilityReason[];
  shortlists?: StudentShortlist[];
  timeline?: StudentInterviewTimelineItem[];
  withdrawnReason?: string;
}

export interface RoomScheduleItem {
  time: string;
  company: string;
  student: string;
  studentRoll: string;
  panel: string;
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Outage';
}

export interface RoomUnavailableInfo {
  reason: string;
  window: string;
  affectedCount: number;
  impactDetails: string;
}

export interface RoomRecord {
  id: string;
  roomNumber: string;
  building: string;
  floor: string;
  capacity: number;
  isAvailable: boolean;
  status: 'OCCUPIED' | 'AVAILABLE' | 'MAINTENANCE';
  currentOccupant?: string;
  currentStudent?: string;
  currentPanel?: string;
  currentTime?: string;
  nextCompany?: string;
  nextStudent?: string;
  nextTime?: string;
  utilization: number;
  totalSlots?: number;
  occupiedSlots?: number;
  availableSlots?: number;
  schedule?: RoomScheduleItem[];
  unavailableInfo?: RoomUnavailableInfo | null;
}

export interface InterviewRecord {
  id: string;
  time: string;
  startTime: string;
  endTime: string;
  day: number;
  companyId: string;
  companyName: string;
  tier: 'TIER_1' | 'TIER_2' | 'TIER_3';
  studentRoll: string;
  studentName: string;
  studentDept: string;
  roomNumber: string;
  panelNumber: string;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'STARTING_SOON' | 'COMPLETED' | 'CANCELLED';
}

export interface ConflictRecord {
  id: string;
  type: 'COMPANY_DELAY' | 'ROOM_UNAVAILABLE' | 'PANEL_UNAVAILABLE' | 'STUDENT_WITHDRAWN' | 'CGPA_VIOLATION';
  title: string;
  description: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  affectedCount: number;
  affectedResource: string;
  recommendedAction: string;
  timestamp: string;
}

export interface UnscheduledRecord {
  id: string;
  studentName: string;
  studentRoll: string;
  companyName: string;
  tier: string;
  reason: 'SLOT_OVERFLOW' | 'PANEL_UNAVAILABLE' | 'TIME_WINDOW_BREACH' | 'STUDENT_CONFLICT' | 'CGPA_CUTOFF';
  reasonDetail: string;
}

// 35 Realistic Recruiting Companies
export const DEMO_COMPANIES: CompanyRecord[] = [
  {
    id: 'COMP-01',
    name: 'NovaTech Systems',
    tier: 'TIER_1',
    minCgpa: 8.5,
    interviewDurationMinutes: 45,
    placementDay: 1,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 48,
    scheduledCount: 42,
    unscheduledCount: 6,
    category: 'Cloud & Systems',
    status: 'Delayed',
    panels: [
      { id: 'Panel N-01', name: 'Cloud Architecture Team', interviewerTitle: 'Sr. Staff Architect', status: 'Active', roomNumber: 'Room 03' },
      { id: 'Panel N-02', name: 'Distributed Storage Core', interviewerTitle: 'Principal Engineer', status: 'Active', roomNumber: 'Room 04' },
      { id: 'Panel N-03', name: 'Systems Engineering Lead', interviewerTitle: 'Engineering Director', status: 'Unavailable', roomNumber: 'Room 12' },
    ],
    disruptions: {
      type: 'Company Delay',
      duration: '2 hours',
      affectedCount: 18,
      reason: 'Recruiter flight delayed due to weather',
      details: 'Arrival shifted by +2 hours. 18 morning interview slots impacted and queued for afternoon replanning window.',
    },
    schedule: [
      { time: '09:00 - 09:45', student: 'Aarav Sharma', studentRoll: '21CS042', room: 'Room 04', panel: 'Panel N-02', status: 'Delayed' },
      { time: '09:45 - 10:30', student: 'Sneha Reddy', studentRoll: '21CS067', room: 'Room 04', panel: 'Panel N-02', status: 'Delayed' },
      { time: '10:45 - 11:30', student: 'Vikram Malhotra', studentRoll: '21EE031', room: 'Room 03', panel: 'Panel N-01', status: 'Delayed' },
      { time: '11:30 - 12:15', student: 'Varun Pillai', studentRoll: '21ME039', room: 'Room 03', panel: 'Panel N-01', status: 'Delayed' },
      { time: '14:00 - 14:45', student: 'Tanya Sen', studentRoll: '21CS145', room: 'Room 04', panel: 'Panel N-01', status: 'Scheduled' },
      { time: '14:45 - 15:30', student: 'Karthik Raja', studentRoll: '21IT064', room: 'Room 03', panel: 'Panel N-02', status: 'Scheduled' },
    ],
  },
  {
    id: 'COMP-02',
    name: 'FinEdge Capital',
    tier: 'TIER_1',
    minCgpa: 8.5,
    interviewDurationMinutes: 45,
    placementDay: 1,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 36,
    scheduledCount: 36,
    unscheduledCount: 0,
    category: 'Quantitative Finance',
    status: 'Active',
    panels: [
      { id: 'Panel F-01', name: 'Algorithmic Trading Strategies', interviewerTitle: 'Head of Quant Research', status: 'Active', roomNumber: 'Room 01' },
      { id: 'Panel F-02', name: 'Low-Latency C++ Engine', interviewerTitle: 'Lead Quant Developer', status: 'Active', roomNumber: 'Room 08' },
      { id: 'Panel F-03', name: 'Risk Analytics & Modeling', interviewerTitle: 'VP Portfolio Analytics', status: 'Active', roomNumber: 'Room 16' },
    ],
    disruptions: null,
    schedule: [
      { time: '09:00 - 09:45', student: 'Diya Patel', studentRoll: '21CS088', room: 'Room 01', panel: 'Panel F-01', status: 'Completed' },
      { time: '09:45 - 10:30', student: 'Ananya Rao', studentRoll: '21IT089', room: 'Room 08', panel: 'Panel F-02', status: 'In Progress' },
      { time: '10:45 - 11:30', student: 'Tanvi Chopra', studentRoll: '21CS118', room: 'Room 01', panel: 'Panel F-01', status: 'Scheduled' },
      { time: '11:30 - 12:15', student: 'Kavita Menon', studentRoll: '21IT045', room: 'Room 08', panel: 'Panel F-02', status: 'Scheduled' },
      { time: '14:00 - 14:45', student: 'Arjun Pillai', studentRoll: '21EE092', room: 'Room 16', panel: 'Panel F-03', status: 'Scheduled' },
    ],
  },
  {
    id: 'COMP-03',
    name: 'CloudCore Infrastructure',
    tier: 'TIER_1',
    minCgpa: 8.0,
    interviewDurationMinutes: 45,
    placementDay: 1,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 44,
    scheduledCount: 40,
    unscheduledCount: 4,
    category: 'Distributed Systems',
    status: 'Active',
    panels: [
      { id: 'Panel C-01', name: 'Kernel & Microservices', interviewerTitle: 'Staff Software Engineer', status: 'Active', roomNumber: 'Room 13' },
      { id: 'Panel C-02', name: 'Cloud Reliability Platform', interviewerTitle: 'SRE Technical Lead', status: 'Active', roomNumber: 'Room 19' },
      { id: 'Panel C-03', name: 'Networking Virtualization', interviewerTitle: 'Principal Cloud Architect', status: 'Active', roomNumber: 'Room 02' },
    ],
    disruptions: null,
    schedule: [
      { time: '09:00 - 09:45', student: 'Rohan Mehta', studentRoll: '21CS015', room: 'Room 02', panel: 'Panel C-03', status: 'In Progress' },
      { time: '09:45 - 10:30', student: 'Karthik Raja', studentRoll: '21IT064', room: 'Room 13', panel: 'Panel C-01', status: 'Scheduled' },
      { time: '10:45 - 11:30', student: 'Gautam Bose', studentRoll: '21CS077', room: 'Room 19', panel: 'Panel C-02', status: 'Scheduled' },
      { time: '11:30 - 12:15', student: 'Pooja Nair', studentRoll: '21CS112', room: 'Room 02', panel: 'Panel C-03', status: 'Scheduled' },
    ],
  },
  {
    id: 'COMP-04',
    name: 'DataPulse Analytics',
    tier: 'TIER_1',
    minCgpa: 8.2,
    interviewDurationMinutes: 45,
    placementDay: 1,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 2,
    shortlistedCount: 32,
    scheduledCount: 32,
    unscheduledCount: 0,
    category: 'Data Science & AI',
    status: 'Completed',
    panels: [
      { id: 'Panel D-01', name: 'Big Data Pipeline Engineering', interviewerTitle: 'Data Engineering Manager', status: 'Active', roomNumber: 'Room 09' },
      { id: 'Panel D-02', name: 'ML Intelligence Systems', interviewerTitle: 'Lead AI Scientist', status: 'Active', roomNumber: 'Room 17' },
    ],
    disruptions: null,
    schedule: [
      { time: '09:00 - 09:45', student: 'Ananya Rao', studentRoll: '21IT089', room: 'Room 09', panel: 'Panel D-01', status: 'Completed' },
      { time: '09:45 - 10:30', student: 'Shruti Deshmukh', studentRoll: '21CS201', room: 'Room 17', panel: 'Panel D-02', status: 'Completed' },
      { time: '10:45 - 11:30', student: 'Meera Joshi', studentRoll: '21CS134', room: 'Room 09', panel: 'Panel D-01', status: 'Completed' },
    ],
  },
  {
    id: 'COMP-05',
    name: 'Nexus AI Research',
    tier: 'TIER_1',
    minCgpa: 8.8,
    interviewDurationMinutes: 50,
    placementDay: 1,
    operatingWindowStart: '09:30',
    operatingWindowEnd: '18:00',
    maxPanels: 2,
    shortlistedCount: 28,
    scheduledCount: 26,
    unscheduledCount: 2,
    category: 'Generative AI',
    status: 'At Risk',
    panels: [
      { id: 'Panel X-01', name: 'Foundation Model Alignment', interviewerTitle: 'Research Scientist', status: 'Active', roomNumber: 'Room 05' },
      { id: 'Panel X-02', name: 'Multimodal Architectures', interviewerTitle: 'Staff ML Researcher', status: 'Active', roomNumber: 'Room 14' },
    ],
    disruptions: {
      type: 'Operating Window Risk',
      duration: '45 mins',
      affectedCount: 2,
      reason: 'Tight schedule boundary near 18:00 cutoff',
      details: '2 shortlisted candidates risk exceeding the 18:00 operating window if interviews run slightly over duration.',
    },
    schedule: [
      { time: '09:30 - 10:20', student: 'Kabir Mehta', studentRoll: '21EC024', room: 'Room 05', panel: 'Panel X-01', status: 'In Progress' },
      { time: '10:45 - 11:35', student: 'Diya Patel', studentRoll: '21CS088', room: 'Room 14', panel: 'Panel X-02', status: 'Scheduled' },
      { time: '11:45 - 12:35', student: 'Siddharth Chopra', studentRoll: '21CS099', room: 'Room 05', panel: 'Panel X-01', status: 'Scheduled' },
    ],
  },
  {
    id: 'COMP-06',
    name: 'Quantix Global',
    tier: 'TIER_1',
    minCgpa: 8.5,
    interviewDurationMinutes: 45,
    placementDay: 2,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 38,
    scheduledCount: 35,
    unscheduledCount: 3,
    category: 'High Frequency Trading',
    status: 'Active',
    panels: [
      { id: 'Panel Q-01', name: 'FPGA Execution Engine', interviewerTitle: 'Hardware Engineering Lead', status: 'Active', roomNumber: 'Room 06' },
      { id: 'Panel Q-02', name: 'Microsecond Protocol Stack', interviewerTitle: 'Sr. Quant Technologist', status: 'Active', roomNumber: 'Room 15' },
      { id: 'Panel Q-03', name: 'Statistical Arbitrage', interviewerTitle: 'Trading Desk Head', status: 'Standby', roomNumber: 'Room 20' },
    ],
    disruptions: null,
    schedule: [
      { time: '09:00 - 09:45', student: 'Pooja Nair', studentRoll: '21CS112', room: 'Room 06', panel: 'Panel Q-01', status: 'Completed' },
      { time: '09:45 - 10:30', student: 'Rahul Kapoor', studentRoll: '21IT023', room: 'Room 15', panel: 'Panel Q-02', status: 'In Progress' },
      { time: '10:45 - 11:30', student: 'Nisha Bhatia', studentRoll: '21CS166', room: 'Room 06', panel: 'Panel Q-01', status: 'Scheduled' },
      { time: '11:30 - 12:15', student: 'Rohan Mehta', studentRoll: '21CS015', room: 'Room 15', panel: 'Panel Q-02', status: 'Scheduled' },
    ],
  },
  {
    id: 'COMP-07',
    name: 'Apex Semiconductor',
    tier: 'TIER_1',
    minCgpa: 8.0,
    interviewDurationMinutes: 45,
    placementDay: 2,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '17:30',
    maxPanels: 3,
    shortlistedCount: 40,
    scheduledCount: 38,
    unscheduledCount: 2,
    category: 'VLSI & Silicon',
    status: 'Active',
    panels: [
      { id: 'Panel A-01', name: 'RTL Architecture & Synthesis', interviewerTitle: 'Chief Silicon Architect', status: 'Active', roomNumber: 'Room 10' },
      { id: 'Panel A-02', name: 'Physical Verification & DFT', interviewerTitle: 'Lead Design Engineer', status: 'Active', roomNumber: 'Room 18' },
      { id: 'Panel A-03', name: 'Firmware & Device Drivers', interviewerTitle: 'Embedded Systems Mgr', status: 'Active', roomNumber: 'Room 08' },
    ],
    disruptions: null,
    schedule: [
      { time: '09:00 - 09:45', student: 'Vikram Malhotra', studentRoll: '21EE031', room: 'Room 10', panel: 'Panel A-01', status: 'Completed' },
      { time: '10:45 - 11:30', student: 'Tanya Sen', studentRoll: '21CS145', room: 'Room 10', panel: 'Panel A-01', status: 'Scheduled' },
      { time: '11:30 - 12:15', student: 'Arjun Pillai', studentRoll: '21EE092', room: 'Room 18', panel: 'Panel A-02', status: 'Scheduled' },
    ],
  },
  {
    id: 'COMP-08',
    name: 'Stripe Global Tech',
    tier: 'TIER_1',
    minCgpa: 8.5,
    interviewDurationMinutes: 45,
    placementDay: 2,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 35,
    scheduledCount: 35,
    unscheduledCount: 0,
    category: 'Payments Infrastructure',
    status: 'Active',
    panels: [
      { id: 'Panel S-01', name: 'Ledger & Transaction Engine', interviewerTitle: 'Staff Backend Engineer', status: 'Active', roomNumber: 'Room 11' },
      { id: 'Panel S-02', name: 'Global Compliance & Fraud', interviewerTitle: 'Security Architect', status: 'Active', roomNumber: 'Room 20' },
      { id: 'Panel S-03', name: 'Developer APIs & SDKs', interviewerTitle: 'API Platform Lead', status: 'Active', roomNumber: 'Room 05' },
    ],
    disruptions: null,
    schedule: [
      { time: '09:00 - 09:45', student: 'Sneha Reddy', studentRoll: '21CS067', room: 'Room 11', panel: 'Panel S-01', status: 'Completed' },
      { time: '10:45 - 11:30', student: 'Divya Menon', studentRoll: '21CS142', room: 'Room 11', panel: 'Panel S-01', status: 'Scheduled' },
      { time: '11:30 - 12:15', student: 'Sneha Reddy', studentRoll: '21CS067', room: 'Room 20', panel: 'Panel S-02', status: 'Scheduled' },
      { time: '14:00 - 14:45', student: 'Bhavna Joshi', studentRoll: '21CS189', room: 'Room 11', panel: 'Panel S-01', status: 'Scheduled' },
    ],
  },
  {
    id: 'COMP-09',
    name: 'Vertex Labs',
    tier: 'TIER_1',
    minCgpa: 8.2,
    interviewDurationMinutes: 45,
    placementDay: 2,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 2,
    shortlistedCount: 30,
    scheduledCount: 28,
    unscheduledCount: 2,
    category: 'Full-Stack & Cloud',
    status: 'Active',
    panels: [
      { id: 'Panel V-01', name: 'Cloud Platform Engineering', interviewerTitle: 'VP Engineering', status: 'Active', roomNumber: 'Room 03' },
      { id: 'Panel V-02', name: 'Scalable Microservices', interviewerTitle: 'Lead Architect', status: 'Active', roomNumber: 'Room 12' },
    ],
    disruptions: null,
  },
  {
    id: 'COMP-10',
    name: 'DataForge Systems',
    tier: 'TIER_1',
    minCgpa: 8.4,
    interviewDurationMinutes: 45,
    placementDay: 2,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 2,
    shortlistedCount: 34,
    scheduledCount: 32,
    unscheduledCount: 2,
    category: 'Big Data & ML Ops',
    status: 'Active',
    panels: [
      { id: 'Panel DF-01', name: 'Distributed Stream Analytics', interviewerTitle: 'Principal Data Engineer', status: 'Active', roomNumber: 'Room 06' },
      { id: 'Panel DF-02', name: 'ML Ops Pipeline Architecture', interviewerTitle: 'ML Ops Director', status: 'Active', roomNumber: 'Room 15' },
    ],
    disruptions: null,
  },
  {
    id: 'COMP-11',
    name: 'Oracle Cloud Systems',
    tier: 'TIER_1',
    minCgpa: 8.0,
    interviewDurationMinutes: 45,
    placementDay: 3,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 42,
    scheduledCount: 40,
    unscheduledCount: 2,
    category: 'Enterprise Cloud',
    status: 'Active',
    panels: [
      { id: 'Panel O-01', name: 'Autonomous Database Core', interviewerTitle: 'Distinguished Engineer', status: 'Active', roomNumber: 'Room 10' },
      { id: 'Panel O-02', name: 'Virtual Networking Group', interviewerTitle: 'Sr. Director of OCI', status: 'Active', roomNumber: 'Room 18' },
    ],
    disruptions: null,
  },
  {
    id: 'COMP-12',
    name: 'Intel Silicon Design',
    tier: 'TIER_1',
    minCgpa: 8.2,
    interviewDurationMinutes: 45,
    placementDay: 3,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '17:30',
    maxPanels: 3,
    shortlistedCount: 36,
    scheduledCount: 34,
    unscheduledCount: 2,
    category: 'Silicon & Microprocessors',
    status: 'Active',
    panels: [
      { id: 'Panel I-01', name: 'CPU Core Microarchitecture', interviewerTitle: 'Lead Processor Designer', status: 'Active', roomNumber: 'Room 01' },
      { id: 'Panel I-02', name: 'SoC Interconnect & Cache', interviewerTitle: 'Principal Silicon Engineer', status: 'Active', roomNumber: 'Room 08' },
    ],
    disruptions: null,
  },
  // Tier 2 Companies (14 Total)
  {
    id: 'COMP-13',
    name: 'HyperScale Networks',
    tier: 'TIER_2',
    minCgpa: 7.5,
    interviewDurationMinutes: 40,
    placementDay: 3,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 52,
    scheduledCount: 48,
    unscheduledCount: 4,
    category: 'Network Engineering',
    status: 'Active',
  },
  {
    id: 'COMP-14',
    name: 'CyberShield Security',
    tier: 'TIER_2',
    minCgpa: 7.5,
    interviewDurationMinutes: 40,
    placementDay: 3,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '17:30',
    maxPanels: 3,
    shortlistedCount: 46,
    scheduledCount: 44,
    unscheduledCount: 2,
    category: 'Cybersecurity',
    status: 'Active',
  },
  {
    id: 'COMP-15',
    name: 'AeroDynamics Lab',
    tier: 'TIER_2',
    minCgpa: 7.2,
    interviewDurationMinutes: 40,
    placementDay: 3,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 2,
    shortlistedCount: 34,
    scheduledCount: 32,
    unscheduledCount: 2,
    category: 'Aerospace & Robotics',
    status: 'Active',
  },
  {
    id: 'COMP-16',
    name: 'Vanguard Robotics',
    tier: 'TIER_2',
    minCgpa: 7.5,
    interviewDurationMinutes: 40,
    placementDay: 4,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 42,
    scheduledCount: 40,
    unscheduledCount: 2,
    category: 'Mechatronics & Vision',
    status: 'Active',
  },
  {
    id: 'COMP-17',
    name: 'Zenith BioTech',
    tier: 'TIER_2',
    minCgpa: 7.0,
    interviewDurationMinutes: 40,
    placementDay: 4,
    operatingWindowStart: '09:30',
    operatingWindowEnd: '18:00',
    maxPanels: 2,
    shortlistedCount: 26,
    scheduledCount: 24,
    unscheduledCount: 2,
    category: 'Bioinformatics',
    status: 'Active',
  },
  {
    id: 'COMP-18',
    name: 'OmniStream Media',
    tier: 'TIER_2',
    minCgpa: 7.5,
    interviewDurationMinutes: 40,
    placementDay: 4,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '17:30',
    maxPanels: 3,
    shortlistedCount: 45,
    scheduledCount: 42,
    unscheduledCount: 3,
    category: 'Video Delivery & CDN',
    status: 'Active',
  },
  {
    id: 'COMP-19',
    name: 'Atlas Automotive AI',
    tier: 'TIER_2',
    minCgpa: 7.5,
    interviewDurationMinutes: 40,
    placementDay: 4,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 40,
    scheduledCount: 38,
    unscheduledCount: 2,
    category: 'Autonomous Driving',
    status: 'Active',
  },
  {
    id: 'COMP-20',
    name: 'QuantumGrid Energy',
    tier: 'TIER_2',
    minCgpa: 7.0,
    interviewDurationMinutes: 35,
    placementDay: 4,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 2,
    shortlistedCount: 30,
    scheduledCount: 30,
    unscheduledCount: 0,
    category: 'Smart Grid & IoT',
    status: 'Active',
  },
  {
    id: 'COMP-21',
    name: 'Solaris Health AI',
    tier: 'TIER_2',
    minCgpa: 7.5,
    interviewDurationMinutes: 40,
    placementDay: 1,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 2,
    shortlistedCount: 32,
    scheduledCount: 30,
    unscheduledCount: 2,
    category: 'MedTech Diagnostics',
    status: 'Active',
  },
  {
    id: 'COMP-22',
    name: 'LogiChain Solutions',
    tier: 'TIER_2',
    minCgpa: 7.2,
    interviewDurationMinutes: 35,
    placementDay: 2,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 45,
    scheduledCount: 42,
    unscheduledCount: 3,
    category: 'Supply Chain Tech',
    status: 'Active',
  },
  {
    id: 'COMP-23',
    name: 'Acuity Microelectronics',
    tier: 'TIER_2',
    minCgpa: 7.5,
    interviewDurationMinutes: 40,
    placementDay: 3,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '17:30',
    maxPanels: 2,
    shortlistedCount: 35,
    scheduledCount: 33,
    unscheduledCount: 2,
    category: 'Embedded Micro',
    status: 'Active',
  },
  {
    id: 'COMP-24',
    name: 'Beacon Insurance Tech',
    tier: 'TIER_2',
    minCgpa: 7.0,
    interviewDurationMinutes: 35,
    placementDay: 4,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 48,
    scheduledCount: 44,
    unscheduledCount: 4,
    category: 'InsurTech',
    status: 'Active',
  },
  {
    id: 'COMP-25',
    name: 'Terraform Geosystems',
    tier: 'TIER_2',
    minCgpa: 7.0,
    interviewDurationMinutes: 35,
    placementDay: 1,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 2,
    shortlistedCount: 28,
    scheduledCount: 26,
    unscheduledCount: 2,
    category: 'Spatial GIS & Sat',
    status: 'Active',
  },
  {
    id: 'COMP-26',
    name: 'Pinnacle ERP Labs',
    tier: 'TIER_2',
    minCgpa: 7.2,
    interviewDurationMinutes: 35,
    placementDay: 2,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 40,
    scheduledCount: 38,
    unscheduledCount: 2,
    category: 'Enterprise SaaS',
    status: 'Active',
  },
  // Tier 3 Companies (9 Total)
  {
    id: 'COMP-27',
    name: 'Orbit Space Technologies',
    tier: 'TIER_3',
    minCgpa: 6.8,
    interviewDurationMinutes: 35,
    placementDay: 3,
    operatingWindowStart: '09:30',
    operatingWindowEnd: '18:00',
    maxPanels: 2,
    shortlistedCount: 30,
    scheduledCount: 28,
    unscheduledCount: 2,
    category: 'Satellite Avionics',
    status: 'Active',
  },
  {
    id: 'COMP-28',
    name: 'SwiftPay Systems',
    tier: 'TIER_3',
    minCgpa: 6.8,
    interviewDurationMinutes: 35,
    placementDay: 4,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 38,
    scheduledCount: 36,
    unscheduledCount: 2,
    category: 'Neo-Banking',
    status: 'Active',
  },
  {
    id: 'COMP-29',
    name: 'GlobalTech Solutions',
    tier: 'TIER_3',
    minCgpa: 6.5,
    interviewDurationMinutes: 30,
    placementDay: 1,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 4,
    shortlistedCount: 85,
    scheduledCount: 80,
    unscheduledCount: 5,
    category: 'IT Consulting & Cloud',
    status: 'Active',
  },
  {
    id: 'COMP-30',
    name: 'InfoSys Digital',
    tier: 'TIER_3',
    minCgpa: 6.5,
    interviewDurationMinutes: 30,
    placementDay: 2,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 4,
    shortlistedCount: 82,
    scheduledCount: 76,
    unscheduledCount: 6,
    category: 'Enterprise Digital',
    status: 'Active',
  },
  {
    id: 'COMP-31',
    name: 'Tata Consultancy Services',
    tier: 'TIER_3',
    minCgpa: 6.5,
    interviewDurationMinutes: 30,
    placementDay: 3,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 4,
    shortlistedCount: 90,
    scheduledCount: 85,
    unscheduledCount: 5,
    category: 'Digital Engineering',
    status: 'Active',
  },
  {
    id: 'COMP-32',
    name: 'Wipro Turbo Labs',
    tier: 'TIER_3',
    minCgpa: 6.5,
    interviewDurationMinutes: 30,
    placementDay: 4,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 4,
    shortlistedCount: 78,
    scheduledCount: 72,
    unscheduledCount: 6,
    category: 'Application Services',
    status: 'Active',
  },
  {
    id: 'COMP-33',
    name: 'LTIMindtree Digital',
    tier: 'TIER_3',
    minCgpa: 6.5,
    interviewDurationMinutes: 30,
    placementDay: 1,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 65,
    scheduledCount: 62,
    unscheduledCount: 3,
    category: 'Data Analytics',
    status: 'Active',
  },
  {
    id: 'COMP-34',
    name: 'TechMahindra Innovation',
    tier: 'TIER_3',
    minCgpa: 6.5,
    interviewDurationMinutes: 30,
    placementDay: 2,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 60,
    scheduledCount: 56,
    unscheduledCount: 4,
    category: 'Telecom & Networks',
    status: 'Active',
  },
  {
    id: 'COMP-35',
    name: 'Hexaware Technologies',
    tier: 'TIER_3',
    minCgpa: 6.5,
    interviewDurationMinutes: 30,
    placementDay: 3,
    operatingWindowStart: '09:00',
    operatingWindowEnd: '18:00',
    maxPanels: 3,
    shortlistedCount: 55,
    scheduledCount: 52,
    unscheduledCount: 3,
    category: 'Automation & AI Ops',
    status: 'Active',
  },
];

// 20 Standard Rooms Inventory with Detailed Status and Daily Schedules
export const DEMO_ROOMS: RoomRecord[] = [
  {
    id: 'R-01',
    roomNumber: 'Room 01',
    building: 'Main Academic Block',
    floor: '1st Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'FinEdge Capital (Diya Patel)',
    currentStudent: 'Diya Patel',
    currentPanel: 'Panel F-01',
    currentTime: '09:00 - 09:45',
    nextCompany: 'Quantix Global',
    nextStudent: 'Pooja Nair',
    nextTime: '11:15 - 12:00',
    utilization: 92,
    totalSlots: 10,
    occupiedSlots: 9,
    availableSlots: 1,
    schedule: [
      { time: '09:00 - 09:45', company: 'FinEdge Capital', student: 'Diya Patel', studentRoll: '21CS088', panel: 'Panel F-01', status: 'Completed' },
      { time: '10:45 - 11:30', company: 'FinEdge Capital', student: 'Tanvi Chopra', studentRoll: '21CS118', panel: 'Panel F-01', status: 'Scheduled' },
      { time: '11:15 - 12:00', company: 'Quantix Global', student: 'Pooja Nair', studentRoll: '21CS112', panel: 'Panel Q-01', status: 'Scheduled' },
      { time: '14:00 - 14:45', company: 'Intel Silicon', student: 'Kabir Mehta', studentRoll: '21EC024', panel: 'Panel I-01', status: 'Scheduled' },
      { time: '15:00 - 15:45', company: 'Intel Silicon', student: 'Vikram Malhotra', studentRoll: '21EE031', panel: 'Panel I-01', status: 'Scheduled' },
    ],
  },
  {
    id: 'R-02',
    roomNumber: 'Room 02',
    building: 'Main Academic Block',
    floor: '1st Floor',
    capacity: 2,
    isAvailable: true,
    status: 'OCCUPIED',
    currentOccupant: 'CloudCore (Rohan Mehta)',
    currentStudent: 'Rohan Mehta',
    currentPanel: 'Panel C-03',
    currentTime: '10:00 - 10:45',
    nextCompany: 'CloudCore Infrastructure',
    nextStudent: 'Pooja Nair',
    nextTime: '11:30 - 12:15',
    utilization: 95,
    totalSlots: 10,
    occupiedSlots: 9,
    availableSlots: 1,
    schedule: [
      { time: '10:00 - 10:45', company: 'CloudCore', student: 'Rohan Mehta', studentRoll: '21CS015', panel: 'Panel C-03', status: 'In Progress' },
      { time: '11:30 - 12:15', company: 'CloudCore', student: 'Pooja Nair', studentRoll: '21CS112', panel: 'Panel C-03', status: 'Scheduled' },
      { time: '14:45 - 15:30', company: 'CloudCore', student: 'Karthik Raja', studentRoll: '21IT031', panel: 'Panel C-03', status: 'Scheduled' },
    ],
  },
  {
    id: 'R-03',
    roomNumber: 'Room 03',
    building: 'Main Academic Block',
    floor: '1st Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'NovaTech Morning Shift',
    currentStudent: 'Vikram Malhotra',
    currentPanel: 'Panel N-01',
    currentTime: '10:45 - 11:30',
    nextCompany: 'Vertex Labs',
    nextStudent: 'Sneha Reddy',
    nextTime: '14:00 - 14:45',
    utilization: 88,
    totalSlots: 10,
    occupiedSlots: 8,
    availableSlots: 2,
    schedule: [
      { time: '10:45 - 11:30', company: 'NovaTech Systems', student: 'Vikram Malhotra', studentRoll: '21EE031', panel: 'Panel N-01', status: 'Scheduled' },
      { time: '11:30 - 12:15', company: 'NovaTech Systems', student: 'Varun Pillai', studentRoll: '21ME039', panel: 'Panel N-01', status: 'Scheduled' },
      { time: '14:00 - 14:45', company: 'Vertex Labs', student: 'Sneha Reddy', studentRoll: '21CS067', panel: 'Panel V-01', status: 'Scheduled' },
    ],
  },
  {
    id: 'R-04',
    roomNumber: 'Room 04',
    building: 'Main Academic Block',
    floor: '1st Floor',
    capacity: 2,
    isAvailable: true,
    status: 'OCCUPIED',
    currentOccupant: 'NovaTech (Aarav Sharma)',
    currentStudent: 'Aarav Sharma',
    currentPanel: 'Panel N-02',
    currentTime: '09:00 - 09:45',
    nextCompany: 'FinEdge Capital',
    nextStudent: 'Tanvi Chopra',
    nextTime: '10:45 - 11:30',
    utilization: 96,
    totalSlots: 10,
    occupiedSlots: 9,
    availableSlots: 1,
    schedule: [
      { time: '09:00 - 09:45', company: 'NovaTech Systems', student: 'Aarav Sharma', studentRoll: '21CS042', panel: 'Panel N-02', status: 'In Progress' },
      { time: '09:45 - 10:30', company: 'NovaTech Systems', student: 'Sneha Reddy', studentRoll: '21CS067', panel: 'Panel N-02', status: 'Scheduled' },
      { time: '14:00 - 14:45', company: 'NovaTech Systems', student: 'Tanya Sen', studentRoll: '21CS049', panel: 'Panel N-01', status: 'Scheduled' },
    ],
  },
  {
    id: 'R-05',
    roomNumber: 'Room 05',
    building: 'Main Academic Block',
    floor: '1st Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'Nexus AI (Kabir Mehta)',
    currentStudent: 'Kabir Mehta',
    currentPanel: 'Panel X-01',
    currentTime: '09:30 - 10:20',
    nextCompany: 'Stripe Global Tech',
    nextStudent: 'Divya Menon',
    nextTime: '11:45 - 12:30',
    utilization: 85,
    totalSlots: 10,
    occupiedSlots: 8,
    availableSlots: 2,
    schedule: [
      { time: '09:30 - 10:20', company: 'Nexus AI Research', student: 'Kabir Mehta', studentRoll: '21EC024', panel: 'Panel X-01', status: 'Completed' },
      { time: '11:45 - 12:35', company: 'Nexus AI Research', student: 'Siddharth Chopra', studentRoll: '21CS099', panel: 'Panel X-01', status: 'Scheduled' },
    ],
  },
  {
    id: 'R-06',
    roomNumber: 'Room 06',
    building: 'Main Academic Block',
    floor: '2nd Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'Quantix Global (Vikram Malhotra)',
    currentStudent: 'Vikram Malhotra',
    currentPanel: 'Panel Q-01',
    currentTime: '11:15 - 12:00',
    nextCompany: 'DataForge Systems',
    nextStudent: 'Rohan Mehta',
    nextTime: '14:00 - 14:45',
    utilization: 90,
    totalSlots: 10,
    occupiedSlots: 9,
    availableSlots: 1,
    schedule: [
      { time: '09:00 - 09:45', company: 'Quantix Global', student: 'Pooja Nair', studentRoll: '21CS112', panel: 'Panel Q-01', status: 'Completed' },
      { time: '10:45 - 11:30', company: 'Quantix Global', student: 'Nisha Bhatia', studentRoll: '21CS166', panel: 'Panel Q-01', status: 'Scheduled' },
    ],
  },
  {
    id: 'R-07',
    roomNumber: 'Room 07',
    building: 'Main Academic Block',
    floor: '2nd Floor',
    capacity: 2,
    isAvailable: false,
    status: 'MAINTENANCE',
    currentOccupant: undefined,
    currentStudent: undefined,
    currentPanel: undefined,
    currentTime: undefined,
    nextCompany: undefined,
    nextStudent: undefined,
    nextTime: undefined,
    utilization: 0,
    totalSlots: 10,
    occupiedSlots: 0,
    availableSlots: 0,
    schedule: [
      { time: '09:30 - 10:15', company: 'FinEdge Capital', student: 'Ananya Rao', studentRoll: '21IT089', panel: 'Panel F-01', status: 'Outage' },
      { time: '10:15 - 11:00', company: 'FinEdge Capital', student: 'Ishaan Gupta', studentRoll: '21IT008', panel: 'Panel F-01', status: 'Outage' },
      { time: '11:00 - 11:45', company: 'FinEdge Capital', student: 'Karthik Raja', studentRoll: '21IT064', panel: 'Panel F-01', status: 'Outage' },
      { time: '11:45 - 12:30', company: 'FinEdge Capital', student: 'Meera Joshi', studentRoll: '21CS134', panel: 'Panel F-01', status: 'Outage' },
      { time: '14:00 - 14:45', company: 'Apex Semiconductor', student: 'Tanya Sen', studentRoll: '21CS145', panel: 'Panel A-01', status: 'Outage' },
      { time: '14:45 - 15:30', company: 'Apex Semiconductor', student: 'Varun Pillai', studentRoll: '21ME039', panel: 'Panel A-01', status: 'Outage' },
    ],
    unavailableInfo: {
      reason: 'Electrical short circuit & AV monitor cabling failure',
      window: '11:00 – 15:00 (Day 1)',
      affectedCount: 6,
      impactDetails: '6 candidate interviews booked in Room 07 are blocked. Replan workflow required to relocate sessions to buffer rooms (Room 03 / Room 15).',
    },
  },
  {
    id: 'R-08',
    roomNumber: 'Room 08',
    building: 'Main Academic Block',
    floor: '2nd Floor',
    capacity: 2,
    isAvailable: true,
    status: 'OCCUPIED',
    currentOccupant: 'FinEdge (Ananya Rao)',
    currentStudent: 'Ananya Rao',
    currentPanel: 'Panel F-02',
    currentTime: '09:45 - 10:30',
    nextCompany: 'Apex Semiconductor',
    nextStudent: 'Varun Pillai',
    nextTime: '11:30 - 12:15',
    utilization: 94,
    totalSlots: 10,
    occupiedSlots: 9,
    availableSlots: 1,
    schedule: [
      { time: '09:45 - 10:30', company: 'FinEdge Capital', student: 'Ananya Rao', studentRoll: '21IT089', panel: 'Panel F-02', status: 'In Progress' },
      { time: '11:30 - 12:15', company: 'FinEdge Capital', student: 'Kavita Menon', studentRoll: '21IT045', panel: 'Panel F-02', status: 'Scheduled' },
    ],
  },
  {
    id: 'R-09',
    roomNumber: 'Room 09',
    building: 'Main Academic Block',
    floor: '2nd Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'DataPulse Candidate',
    currentStudent: 'Diya Patel',
    currentPanel: 'Panel D-01',
    currentTime: '10:15 - 11:00',
    nextCompany: 'DataPulse Analytics',
    nextStudent: 'Meera Joshi',
    nextTime: '11:00 - 11:45',
    utilization: 86,
    totalSlots: 10,
    occupiedSlots: 8,
    availableSlots: 2,
  },
  {
    id: 'R-10',
    roomNumber: 'Room 10',
    building: 'Main Academic Block',
    floor: '2nd Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'Apex Semi Candidate',
    currentStudent: 'Vikram Malhotra',
    currentPanel: 'Panel A-01',
    currentTime: '09:00 - 09:45',
    nextCompany: 'Oracle Cloud Systems',
    nextStudent: 'Aarav Sharma',
    nextTime: '11:30 - 12:15',
    utilization: 89,
    totalSlots: 10,
    occupiedSlots: 8,
    availableSlots: 2,
  },
  {
    id: 'R-11',
    roomNumber: 'Room 11',
    building: 'Turing Science Tower',
    floor: 'Ground Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'Stripe Tech Candidate',
    currentStudent: 'Sneha Reddy',
    currentPanel: 'Panel S-01',
    currentTime: '12:00 - 12:45',
    nextCompany: 'Stripe Tech',
    nextStudent: 'Bhavna Joshi',
    nextTime: '14:00 - 14:45',
    utilization: 91,
    totalSlots: 10,
    occupiedSlots: 9,
    availableSlots: 1,
  },
  {
    id: 'R-12',
    roomNumber: 'Room 12',
    building: 'Turing Science Tower',
    floor: 'Ground Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'NovaTech Standby Room',
    currentStudent: 'Aditya Sen',
    currentPanel: 'Panel N-03',
    currentTime: '14:00 - 14:45',
    nextCompany: 'Vertex Labs',
    nextStudent: 'Pooja Nair',
    nextTime: '15:00 - 15:45',
    utilization: 87,
    totalSlots: 10,
    occupiedSlots: 8,
    availableSlots: 2,
  },
  {
    id: 'R-13',
    roomNumber: 'Room 13',
    building: 'Turing Science Tower',
    floor: '1st Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'CloudCore Candidate',
    currentStudent: 'Karthik Raja',
    currentPanel: 'Panel C-01',
    currentTime: '09:45 - 10:30',
    nextCompany: 'CloudCore Infrastructure',
    nextStudent: 'Ananya Rao',
    nextTime: '11:00 - 11:45',
    utilization: 93,
    totalSlots: 10,
    occupiedSlots: 9,
    availableSlots: 1,
  },
  {
    id: 'R-14',
    roomNumber: 'Room 14',
    building: 'Turing Science Tower',
    floor: '1st Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'Nexus AI Candidate',
    currentStudent: 'Diya Patel',
    currentPanel: 'Panel X-02',
    currentTime: '10:45 - 11:35',
    nextCompany: 'Nexus AI Research',
    nextStudent: 'Siddharth Chopra',
    nextTime: '12:00 - 12:50',
    utilization: 84,
    totalSlots: 10,
    occupiedSlots: 8,
    availableSlots: 2,
  },
  {
    id: 'R-15',
    roomNumber: 'Room 15',
    building: 'Turing Science Tower',
    floor: '1st Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'Quantix Candidate',
    currentStudent: 'Rahul Kapoor',
    currentPanel: 'Panel Q-02',
    currentTime: '09:45 - 10:30',
    nextCompany: 'DataForge Systems',
    nextStudent: 'Tanvi Chopra',
    nextTime: '11:00 - 11:45',
    utilization: 88,
    totalSlots: 10,
    occupiedSlots: 8,
    availableSlots: 2,
  },
  {
    id: 'R-16',
    roomNumber: 'Room 16',
    building: 'Turing Science Tower',
    floor: '2nd Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'FinEdge Candidate',
    currentStudent: 'Arjun Pillai',
    currentPanel: 'Panel F-03',
    currentTime: '14:00 - 14:45',
    nextCompany: 'FinEdge Capital',
    nextStudent: 'Meera Joshi',
    nextTime: '15:00 - 15:45',
    utilization: 90,
    totalSlots: 10,
    occupiedSlots: 9,
    availableSlots: 1,
  },
  {
    id: 'R-17',
    roomNumber: 'Room 17',
    building: 'Turing Science Tower',
    floor: '2nd Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'DataPulse Candidate',
    currentStudent: 'Shruti Deshmukh',
    currentPanel: 'Panel D-02',
    currentTime: '09:45 - 10:30',
    nextCompany: 'DataPulse Analytics',
    nextStudent: 'Gautam Bose',
    nextTime: '11:00 - 11:45',
    utilization: 82,
    totalSlots: 10,
    occupiedSlots: 8,
    availableSlots: 2,
  },
  {
    id: 'R-18',
    roomNumber: 'Room 18',
    building: 'Turing Science Tower',
    floor: '2nd Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'Apex Semi Candidate',
    currentStudent: 'Arjun Pillai',
    currentPanel: 'Panel A-02',
    currentTime: '11:30 - 12:15',
    nextCompany: 'Oracle Cloud Systems',
    nextStudent: 'Karthik Raja',
    nextTime: '14:00 - 14:45',
    utilization: 85,
    totalSlots: 10,
    occupiedSlots: 8,
    availableSlots: 2,
  },
  {
    id: 'R-19',
    roomNumber: 'Room 19',
    building: 'Shannon Lab Complex',
    floor: 'Ground Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'CloudCore Candidate',
    currentStudent: 'Gautam Bose',
    currentPanel: 'Panel C-02',
    currentTime: '10:45 - 11:30',
    nextCompany: 'CloudCore Infrastructure',
    nextStudent: 'Divya Menon',
    nextTime: '12:00 - 12:45',
    utilization: 92,
    totalSlots: 10,
    occupiedSlots: 9,
    availableSlots: 1,
  },
  {
    id: 'R-20',
    roomNumber: 'Room 20',
    building: 'Shannon Lab Complex',
    floor: 'Ground Floor',
    capacity: 2,
    isAvailable: true,
    status: 'AVAILABLE',
    currentOccupant: 'Stripe Tech Candidate',
    currentStudent: 'Sneha Reddy',
    currentPanel: 'Panel S-02',
    currentTime: '11:30 - 12:15',
    nextCompany: 'Quantix Global',
    nextStudent: 'Aarav Sharma',
    nextTime: '14:00 - 14:45',
    utilization: 89,
    totalSlots: 10,
    occupiedSlots: 8,
    availableSlots: 2,
  },
];

// Upcoming & Live Interviews
export const DEMO_UPCOMING_INTERVIEWS: InterviewRecord[] = [
  {
    id: 'INT-101',
    time: '09:00 - 09:45',
    startTime: '09:00',
    endTime: '09:45',
    day: 1,
    companyId: 'COMP-01',
    companyName: 'NovaTech',
    tier: 'TIER_1',
    studentRoll: '21CS042',
    studentName: 'Aarav Sharma',
    studentDept: 'Computer Science',
    roomNumber: 'Room 04',
    panelNumber: 'Panel N-02',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-102',
    time: '09:30 - 10:15',
    startTime: '09:30',
    endTime: '10:15',
    day: 1,
    companyId: 'COMP-02',
    companyName: 'FinEdge',
    tier: 'TIER_1',
    studentRoll: '21IT089',
    studentName: 'Ananya Rao',
    studentDept: 'Information Tech',
    roomNumber: 'Room 07',
    panelNumber: 'Panel F-01',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-103',
    time: '10:00 - 10:45',
    startTime: '10:00',
    endTime: '10:45',
    day: 1,
    companyId: 'COMP-03',
    companyName: 'CloudCore',
    tier: 'TIER_1',
    studentRoll: '21CS015',
    studentName: 'Rohan Mehta',
    studentDept: 'Computer Science',
    roomNumber: 'Room 02',
    panelNumber: 'Panel C-03',
    status: 'IN_PROGRESS',
  },
  {
    id: 'INT-104',
    time: '10:15 - 11:00',
    startTime: '10:15',
    endTime: '11:00',
    day: 1,
    companyId: 'COMP-04',
    companyName: 'DataPulse',
    tier: 'TIER_1',
    studentRoll: '21CS088',
    studentName: 'Diya Patel',
    studentDept: 'Computer Science',
    roomNumber: 'Room 09',
    panelNumber: 'Panel D-01',
    status: 'STARTING_SOON',
  },
  {
    id: 'INT-105',
    time: '10:45 - 11:35',
    startTime: '10:45',
    endTime: '11:35',
    day: 1,
    companyId: 'COMP-05',
    companyName: 'Nexus AI',
    tier: 'TIER_1',
    studentRoll: '21EC024',
    studentName: 'Kabir Mehta',
    studentDept: 'Electronics',
    roomNumber: 'Room 14',
    panelNumber: 'Panel X-02',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-106',
    time: '11:15 - 12:00',
    startTime: '11:15',
    endTime: '12:00',
    day: 1,
    companyId: 'COMP-06',
    companyName: 'Quantix Global',
    tier: 'TIER_1',
    studentRoll: '21CS112',
    studentName: 'Pooja Nair',
    studentDept: 'Computer Science',
    roomNumber: 'Room 01',
    panelNumber: 'Panel Q-01',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-107',
    time: '11:30 - 12:15',
    startTime: '11:30',
    endTime: '12:15',
    day: 1,
    companyId: 'COMP-07',
    companyName: 'Apex Semi',
    tier: 'TIER_1',
    studentRoll: '21EE031',
    studentName: 'Vikram Malhotra',
    studentDept: 'Electrical',
    roomNumber: 'Room 10',
    panelNumber: 'Panel A-01',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-108',
    time: '12:00 - 12:45',
    startTime: '12:00',
    endTime: '12:45',
    day: 1,
    companyId: 'COMP-08',
    companyName: 'Stripe Tech',
    tier: 'TIER_1',
    studentRoll: '21CS067',
    studentName: 'Sneha Reddy',
    studentDept: 'Computer Science',
    roomNumber: 'Room 11',
    panelNumber: 'Panel S-01',
    status: 'SCHEDULED',
  },
  // Day 2 Upcoming Interviews
  {
    id: 'INT-201',
    time: '09:00 - 09:40',
    startTime: '09:00',
    endTime: '09:40',
    day: 2,
    companyId: 'COMP-14',
    companyName: 'CyberShield Security',
    tier: 'TIER_2',
    studentRoll: '21CS042',
    studentName: 'Aarav Sharma',
    studentDept: 'Computer Science',
    roomNumber: 'Room 02',
    panelNumber: 'Panel SEC-01',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-202',
    time: '09:45 - 10:25',
    startTime: '09:45',
    endTime: '10:25',
    day: 2,
    companyId: 'COMP-15',
    companyName: 'AeroDynamics Lab',
    tier: 'TIER_2',
    studentRoll: '21ME039',
    studentName: 'Varun Pillai',
    studentDept: 'Mechanical',
    roomNumber: 'Room 05',
    panelNumber: 'Panel AERO-01',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-203',
    time: '10:45 - 11:25',
    startTime: '10:45',
    endTime: '11:25',
    day: 2,
    companyId: 'COMP-16',
    companyName: 'Vanguard Robotics',
    tier: 'TIER_2',
    studentRoll: '21EC024',
    studentName: 'Kabir Mehta',
    studentDept: 'Electronics',
    roomNumber: 'Room 03',
    panelNumber: 'Panel ROB-01',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-204',
    time: '11:30 - 12:10',
    startTime: '11:30',
    endTime: '12:10',
    day: 2,
    companyId: 'COMP-18',
    companyName: 'OmniStream Media',
    tier: 'TIER_2',
    studentRoll: '21IT089',
    studentName: 'Ananya Rao',
    studentDept: 'Information Tech',
    roomNumber: 'Room 08',
    panelNumber: 'Panel STR-02',
    status: 'SCHEDULED',
  },
  // Day 3 Upcoming Interviews
  {
    id: 'INT-301',
    time: '09:00 - 09:35',
    startTime: '09:00',
    endTime: '09:35',
    day: 3,
    companyId: 'COMP-22',
    companyName: 'LogiChain Solutions',
    tier: 'TIER_2',
    studentRoll: '21CS088',
    studentName: 'Diya Patel',
    studentDept: 'Computer Science',
    roomNumber: 'Room 01',
    panelNumber: 'Panel LOG-01',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-302',
    time: '09:45 - 10:20',
    startTime: '09:45',
    endTime: '10:20',
    day: 3,
    companyId: 'COMP-23',
    companyName: 'Acuity Microelectronics',
    tier: 'TIER_2',
    studentRoll: '21EE031',
    studentName: 'Vikram Malhotra',
    studentDept: 'Electrical',
    roomNumber: 'Room 06',
    panelNumber: 'Panel MIC-01',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-303',
    time: '10:45 - 11:20',
    startTime: '10:45',
    endTime: '11:20',
    day: 3,
    companyId: 'COMP-26',
    companyName: 'Pinnacle ERP Labs',
    tier: 'TIER_2',
    studentRoll: '21IT064',
    studentName: 'Karthik Raja',
    studentDept: 'Information Tech',
    roomNumber: 'Room 04',
    panelNumber: 'Panel ERP-01',
    status: 'SCHEDULED',
  },
  // Day 4 Upcoming Interviews
  {
    id: 'INT-401',
    time: '09:00 - 09:30',
    startTime: '09:00',
    endTime: '09:30',
    day: 4,
    companyId: 'COMP-29',
    companyName: 'GlobalTech Solutions',
    tier: 'TIER_3',
    studentRoll: '21CS112',
    studentName: 'Pooja Nair',
    studentDept: 'Computer Science',
    roomNumber: 'Room 02',
    panelNumber: 'Panel GT-01',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-402',
    time: '09:45 - 10:15',
    startTime: '09:45',
    endTime: '10:15',
    day: 4,
    companyId: 'COMP-30',
    companyName: 'InfraScale Systems',
    tier: 'TIER_3',
    studentRoll: '21CS015',
    studentName: 'Rohan Mehta',
    studentDept: 'Computer Science',
    roomNumber: 'Room 03',
    panelNumber: 'Panel INF-02',
    status: 'SCHEDULED',
  },
  {
    id: 'INT-403',
    time: '10:45 - 11:15',
    startTime: '10:45',
    endTime: '11:15',
    day: 4,
    companyId: 'COMP-33',
    companyName: 'InnoVibe Mobile',
    tier: 'TIER_3',
    studentRoll: '21EC024',
    studentName: 'Kabir Mehta',
    studentDept: 'Electronics',
    roomNumber: 'Room 07',
    panelNumber: 'Panel MOB-01',
    status: 'SCHEDULED',
  },
];

// Active Conflicts & Alerts
export const DEMO_CONFLICTS: ConflictRecord[] = [
  {
    id: 'CONF-01',
    type: 'COMPANY_DELAY',
    title: 'Company Delay Alert',
    description: 'NovaTech recruiter flight delayed; arrival shifted by +2 hours. Affects 18 morning slots.',
    severity: 'HIGH',
    affectedCount: 18,
    affectedResource: 'NovaTech (Panels N-01, N-02, N-03)',
    recommendedAction: 'Shift slots from 09:00-11:00 window to 14:00-16:00 without moving other Tier 1 companies.',
    timestamp: '10 mins ago',
  },
  {
    id: 'CONF-02',
    type: 'ROOM_UNAVAILABLE',
    title: 'Room Unavailable Outage',
    description: 'Room 07 experiencing AV and power line maintenance. Cannot host interviews for Day 1.',
    severity: 'CRITICAL',
    affectedCount: 6,
    affectedResource: 'Room 07 (Main Block, 2nd Floor)',
    recommendedAction: 'Reassign 6 interviews to available buffer rooms (Room 03, Room 15) with minimal time shift.',
    timestamp: '25 mins ago',
  },
  {
    id: 'CONF-03',
    type: 'STUDENT_WITHDRAWN',
    title: 'Student Withdrawal',
    description: 'Ishaan Gupta (21IT008) accepted an international offer and requested placement withdrawal.',
    severity: 'MEDIUM',
    affectedCount: 2,
    affectedResource: 'Candidate 21IT008',
    recommendedAction: 'Release 2 reserved shortlist interview slots and promote waitlisted candidates.',
    timestamp: '1 hour ago',
  },
];

// Unscheduled Shortlists Breakdown
export const DEMO_UNSCHEDULED: UnscheduledRecord[] = [
  {
    id: 'UNSCH-01',
    studentName: 'Tanya Sen',
    studentRoll: '21CS145',
    companyName: 'NovaTech',
    tier: 'TIER_1',
    reason: 'SLOT_OVERFLOW',
    reasonDetail: 'All 3 panels of NovaTech reached 100% capacity limit on Day 1.',
  },
  {
    id: 'UNSCH-02',
    studentName: 'Karthik Raja',
    studentRoll: '21IT064',
    companyName: 'FinEdge Capital',
    tier: 'TIER_1',
    reason: 'STUDENT_CONFLICT',
    reasonDetail: 'Direct clash with Stripe Global interview occurring in identical time window.',
  },
  {
    id: 'UNSCH-03',
    studentName: 'Aditya Sen',
    studentRoll: '21EC082',
    companyName: 'Nexus AI',
    tier: 'TIER_1',
    reason: 'TIME_WINDOW_BREACH',
    reasonDetail: 'Company operating window terminates at 18:00; student only available post-17:45.',
  },
  {
    id: 'UNSCH-04',
    studentName: 'Shruti Deshmukh',
    studentRoll: '21CS201',
    companyName: 'Quantix Global',
    tier: 'TIER_1',
    reason: 'SLOT_OVERFLOW',
    reasonDetail: 'Quantix panels exhausted high-priority interview slots.',
  },
  {
    id: 'UNSCH-05',
    studentName: 'Varun Pillai',
    studentRoll: '21ME039',
    companyName: 'Apex Semi',
    tier: 'TIER_1',
    reason: 'PANEL_UNAVAILABLE',
    reasonDetail: 'Panel A-03 unavailable during student free slot window.',
  },
];

// Generate 800 Realistic Students for Directory with Detailed Relational Profile
export const generateDemoStudents = (): StudentRecord[] => {
  const departments = ['Computer Science', 'Information Tech', 'Electronics', 'Electrical', 'Mechanical', 'Civil'];
  const firstNames = ['Aarav', 'Diya', 'Rohan', 'Ananya', 'Kabir', 'Sneha', 'Vikram', 'Pooja', 'Ishaan', 'Tanya', 'Karthik', 'Shruti', 'Varun', 'Aditya', 'Meera', 'Rahul', 'Nisha', 'Gautam', 'Divya', 'Siddharth', 'Bhavna', 'Arjun', 'Tanvi', 'Manish', 'Kavita'];
  const lastNames = ['Sharma', 'Patel', 'Verma', 'Rao', 'Mehta', 'Reddy', 'Malhotra', 'Nair', 'Gupta', 'Sen', 'Raja', 'Deshmukh', 'Pillai', 'Iyer', 'Kapoor', 'Bose', 'Chopra', 'Joshi', 'Menon', 'Bhatia'];

  const students: StudentRecord[] = [];
  for (let i = 1; i <= 800; i++) {
    const dept = departments[i % departments.length];
    const deptCode = dept === 'Computer Science' ? 'CS' : dept === 'Information Tech' ? 'IT' : dept === 'Electronics' ? 'EC' : dept === 'Electrical' ? 'EE' : dept === 'Mechanical' ? 'ME' : 'CE';
    const rollNumber = `21${deptCode}${String(i).padStart(3, '0')}`;
    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[(i * 7) % lastNames.length];
    const name = `${fn} ${ln}`;
    const email = `${fn.toLowerCase()}.${ln.toLowerCase()}${i}@university.edu`;
    const cgpa = Number(Math.min(9.95, (6.2 + ((i * 37) % 38) / 10)).toFixed(2));
    
    // Status distribution matching top cards:
    // 20 Completed, 38 Unscheduled, 742 Scheduled (with some Withdrawn)
    let status: 'ELIGIBLE' | 'SCHEDULED' | 'COMPLETED' | 'UNSCHEDULED' | 'WITHDRAWN' | 'PLACED' = 'SCHEDULED';
    let nextInterview = '14:00 · NovaTech (Room 04)';
    let withdrawnReason: string | undefined = undefined;

    if (i <= 20) {
      status = 'COMPLETED';
      nextInterview = 'None (All Completed)';
    } else if (i > 20 && i <= 58) {
      status = 'UNSCHEDULED';
      nextInterview = 'Pending Replan / Waitlisted';
    } else {
      status = 'SCHEDULED';
      const hours = 9 + (i % 8);
      const minutes = (i % 2 === 0) ? '00' : '30';
      const comp = DEMO_COMPANIES[i % DEMO_COMPANIES.length].name;
      const rm = DEMO_ROOMS[i % DEMO_ROOMS.length].roomNumber;
      nextInterview = `${String(hours).padStart(2, '0')}:${minutes} · ${comp} (${rm})`;
    }

    // Curate realistic eligibility list
    const eligibleCompanies: string[] = [];
    const ineligibleCompanies: StudentIneligibilityReason[] = [];
    
    DEMO_COMPANIES.slice(0, 10).forEach(comp => {
      if (cgpa >= comp.minCgpa) {
        eligibleCompanies.push(comp.name);
      } else {
        ineligibleCompanies.push({
          company: comp.name,
          cutoff: comp.minCgpa,
          reason: `CGPA ${cgpa.toFixed(2)} < required cutoff ${comp.minCgpa.toFixed(2)}`,
        });
      }
    });

    // Curate shortlists
    const shortlists: StudentShortlist[] = [
      {
        company: 'NovaTech Systems',
        tier: 'TIER_1',
        cutoff: 8.5,
        eligible: cgpa >= 8.5,
        status: (status as string) === 'WITHDRAWN' ? 'Unscheduled' : (cgpa >= 8.5 ? (i <= 20 ? 'Completed' : 'Scheduled') : 'Unscheduled'),
      },
      {
        company: 'FinEdge Capital',
        tier: 'TIER_1',
        cutoff: 8.5,
        eligible: cgpa >= 8.5,
        status: (status as string) === 'WITHDRAWN' ? 'Unscheduled' : (cgpa >= 8.5 ? 'Scheduled' : 'Pending'),
      },
      {
        company: 'CloudCore Infrastructure',
        tier: 'TIER_1',
        cutoff: 8.0,
        eligible: cgpa >= 8.0,
        status: (status as string) === 'WITHDRAWN' ? 'Unscheduled' : (cgpa >= 8.0 ? 'Scheduled' : 'Pending'),
      },
      {
        company: 'Apex Semiconductor',
        tier: 'TIER_1',
        cutoff: 8.0,
        eligible: cgpa >= 8.0,
        status: (status as string) === 'WITHDRAWN' ? 'Unscheduled' : (cgpa >= 8.0 ? 'Pending' : 'Pending'),
      },
    ];

    // Curate timeline
    const timeline: StudentInterviewTimelineItem[] = [];
    if ((status as string) !== 'WITHDRAWN') {
      timeline.push({
        time: '09:00 - 09:45',
        company: 'NovaTech Systems',
        room: 'Room 04',
        panel: 'Panel N-02',
        status: i <= 20 ? 'Completed' : 'Scheduled',
      });
      timeline.push({
        time: '10:15 - 11:00',
        company: 'CloudCore Infrastructure',
        room: 'Room 02',
        panel: 'Panel C-03',
        status: i <= 20 ? 'Completed' : 'Scheduled',
      });
      timeline.push({
        time: '12:00 - 12:45',
        company: 'FinEdge Capital',
        room: 'Room 07',
        panel: 'Panel F-01',
        status: i <= 20 ? 'Completed' : 'Scheduled',
      });
    }

    // Special conflict case for Diya Patel (21CS088) or Aarav Sharma
    if (rollNumber === '21CS088' || name.includes('Diya Patel')) {
      timeline.push({
        time: '10:30 - 11:15',
        company: 'Stripe Global Tech',
        room: 'Room 11',
        panel: 'Panel S-01',
        status: 'Scheduled',
        isConflict: true,
        conflictNote: 'Overlaps with CloudCore interview slot (10:15 - 11:00)',
      });
    }

    students.push({
      id: `STU-${String(i).padStart(4, '0')}`,
      rollNumber,
      name,
      email,
      cgpa,
      department: dept,
      shortlistsCount: shortlists.length,
      scheduledCount: (status as string) === 'WITHDRAWN' ? 0 : (status === 'UNSCHEDULED' ? 0 : timeline.length),
      unscheduledCount: status === 'UNSCHEDULED' ? shortlists.length : ((status as string) === 'WITHDRAWN' ? shortlists.length : 0),
      status,
      nextInterview,
      eligibleCompanies,
      ineligibleCompanies,
      shortlists,
      timeline,
      withdrawnReason,
    });
  }
  return students;
};

// Demo Timeline Grid Data for Schedule Preview
export const DEMO_TIMELINE_SLOTS = [
  { time: '09:00 - 09:45', r1: 'NovaTech (Aarav S.)', r2: 'FinEdge (Diya P.)', r3: 'CloudCore (Rohan M.)', r4: 'NovaTech (Vikram M.)', r5: 'DataPulse (Ananya R.)', r6: 'Nexus AI (Kabir M.)', r7: 'MAINTENANCE', r8: 'Quantix (Pooja N.)' },
  { time: '09:45 - 10:30', r1: 'NovaTech (Sneha R.)', r2: 'FinEdge (Ananya R.)', r3: 'CloudCore (Karthik R.)', r4: 'NovaTech (Varun P.)', r5: 'DataPulse (Shruti D.)', r6: 'Nexus AI (Aditya S.)', r7: 'MAINTENANCE', r8: 'Quantix (Rahul K.)' },
  { time: '10:45 - 11:30', r1: 'Apex Semi (Tanya S.)', r2: 'Stripe Tech (Divya M.)', r3: 'CloudCore (Gautam B.)', r4: 'FinEdge (Tanvi C.)', r5: 'DataPulse (Meera J.)', r6: 'Nexus AI (Siddharth)', r7: 'MAINTENANCE', r8: 'Quantix (Nisha B.)' },
  { time: '11:30 - 12:15', r1: 'Apex Semi (Arjun P.)', r2: 'Stripe Tech (Sneha R.)', r3: 'CloudCore (Pooja N.)', r4: 'FinEdge (Kavita M.)', r5: 'HyperScale (Aarav S.)', r6: 'Nexus AI (Diya P.)', r7: 'MAINTENANCE', r8: 'Quantix (Rohan M.)' },
  { time: '14:00 - 14:45', r1: 'NovaTech Replan (TBD)', r2: 'NovaTech Replan (TBD)', r3: 'NovaTech Replan (TBD)', r4: 'Stripe Tech (Bhavna)', r5: 'HyperScale (Karthik)', r6: 'Apex Semi (Manish)', r7: 'MAINTENANCE', r8: 'Stripe Tech (Vikram)' },
  { time: '14:45 - 15:30', r1: 'NovaTech Replan (TBD)', r2: 'NovaTech Replan (TBD)', r3: 'NovaTech Replan (TBD)', r4: 'Stripe Tech (Pooja)', r5: 'HyperScale (Rahul)', r6: 'Apex Semi (Ananya)', r7: 'MAINTENANCE', r8: 'Stripe Tech (Diya)' },
];

export const DEMO_STUDENTS: StudentRecord[] = generateDemoStudents();
export const DEMO_INTERVIEWS: InterviewRecord[] = DEMO_UPCOMING_INTERVIEWS;

// Alias exports for controllers and modules
export const demoCompanies = DEMO_COMPANIES;
export const demoRooms = DEMO_ROOMS;
export const demoStudents = DEMO_STUDENTS;
export const demoConflicts = DEMO_CONFLICTS;
export const demoInterviews = DEMO_INTERVIEWS;


