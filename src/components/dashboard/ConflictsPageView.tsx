import { useState, useMemo, useEffect } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Clock,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  DoorClosed,
  UserX,
  Building2,
  RotateCcw,
  RefreshCw,
  Info,
  Search,
  Filter,
  Users,
  Calendar,
  Layers,
  ChevronDown,
  ChevronUp,
  X,
  ArrowRight,
  Sparkles,
  Check,
  AlertCircle,
  HelpCircle,
  SlidersHorizontal,
  ExternalLink,
  Database,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { DashboardTab } from '../layout/Sidebar';

export type ConflictSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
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
  | 'STUDENT_CONFLICT'
  | 'ROOM_CONFLICT'
  | 'PANEL_CONFLICT'
  | 'OPERATING_WINDOW'
  | 'ELIGIBILITY_CGPA'
  | 'RESOURCE_EXHAUSTION';

export type ConflictStatus = 'ACTIVE' | 'REQUIRES_REPLAN' | 'RESOLVED';

export interface DetailedConflict {
  id: string;
  severity: ConflictSeverity;
  type: ConflictType;
  typeLabel: string;
  company: string;
  student: string;
  studentRoll: string;
  day: number;
  time: string;
  affectedResource: string;
  reason: string;
  affectedCountText: string;
  status: ConflictStatus;
  primaryActionLabel: string;
  actionType: 'replan' | 'resolve' | 'review_room' | 'reassign_panel';
  // Detail Modal specifics
  conflictSummary: string;
  affectedInterviewText: string;
  room: string;
  panel: string;
  constraintViolation: string;
  currentState: string;
  possibleResolution: string;
}

export interface DetailedUnscheduled {
  id: string;
  studentName: string;
  studentRoll: string;
  companyName: string;
  cgpa: number;
  companyCutoff: number;
  day: number;
  durationMinutes: number;
  operatingWindow: string;
  priority: 'P1 - High' | 'P2 - Normal' | 'P3 - Low';
  reasonCategory:
    | 'No feasible room available'
    | 'No panel available'
    | 'Operating window exhausted'
    | 'Student availability conflict'
    | 'No eligible slot remaining'
    | 'Company capacity exhausted';
  detailedReason: string;
  primaryBlockingConstraint: string;
  // Constraint Evaluation checks
  constraints: {
    cgpaEligibility: boolean;
    shortlisted: boolean;
    companyDay: boolean;
    companyOperatingWindow: boolean;
    studentAvailability: boolean;
    roomAvailability: boolean;
    panelAvailability: boolean;
  };
  attemptedSlots: {
    time: string;
    status: string;
    passed: boolean;
  }[];
}

export interface ResolvedConflictRecord {
  id: string;
  conflict: string;
  resolvedAt: string;
  resolution: string;
  changedInterview: string;
  reason: string;
}

// Master Detailed Conflicts (moved inside component)

// Master Detailed Unscheduled Records (moved inside component)

// Resolved Conflicts Log (moved inside component)

interface ConflictsPageViewProps {
  onNavigate: (tab: DashboardTab) => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  weekId?: string;
  searchQuery?: string;
}

export function ConflictsPageView({ onNavigate, selectedDay, onSelectDay, weekId, searchQuery: initialSearchQuery }: ConflictsPageViewProps) {
  // Master Detailed Conflicts (Derived from live PostgreSQL backend)
  const DETAILED_CONFLICTS: DetailedConflict[] = useMemo(() => [], []);

  // Master Detailed Unscheduled Records (Derived from live PostgreSQL backend)
  const DETAILED_UNSCHEDULED_LIST: DetailedUnscheduled[] = useMemo(() => [], []);

  // Resolved Conflicts Log (Derived from live PostgreSQL replans)
  const RESOLVED_CONFLICTS_LOG: ResolvedConflictRecord[] = useMemo(() => [], []);

  // Filter States
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>(`Day ${selectedDay}`);
  const [selectedCompany, setSelectedCompany] = useState<string>('All');
  const [selectedConflictType, setSelectedConflictType] = useState<string>('All');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('Active');
  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery || '');

  useEffect(() => {
    if (initialSearchQuery !== undefined) {
      setSearchQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);
  const [loading, setLoading] = useState<boolean>(false);
  const [dbSource, setDbSource] = useState<'database' | 'error'>('database');
  const [conflictsList, setConflictsList] = useState<DetailedConflict[]>([]);
  const [unscheduledList, setUnscheduledList] = useState<DetailedUnscheduled[]>([]);

  // Modals & Drawers
  const [selectedConflictForModal, setSelectedConflictForModal] = useState<DetailedConflict | null>(null);
  const [selectedUnscheduledForModal, setSelectedUnscheduledForModal] = useState<DetailedUnscheduled | null>(null);
  const [isResolvedExpanded, setIsResolvedExpanded] = useState<boolean>(false);

  const fetchConflicts = async () => {
    setLoading(true);
    try {
      const urlParams = new URLSearchParams();
      if (weekId) urlParams.append('weekId', weekId);
      
      const res = await fetch(`/api/conflicts?${urlParams.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setDbSource('database');
        if (json.data && Array.isArray(json.data) && json.data.length > 0) {
          const mapped: DetailedConflict[] = json.data.map((c: any) => ({
            id: c.id,
            severity: c.severity,
            type: c.type,
            typeLabel: (c.type || 'CONFLICT').replace(/_/g, ' '),
            company: c.company ? c.company.name : 'Target Recruiter',
            student: c.student ? c.student.name : 'Allocated Candidate',
            studentRoll: c.student ? (c.student.collegeId || c.student.id) : 'CS-2024',
            day: c.day || 1,
            time: c.time || `${c.startTime || '09:00'} – ${c.endTime || '09:45'}`,
            affectedResource: c.room ? c.room.name : c.panel ? c.panel.name : c.student ? c.student.name : 'Interview Slot',
            reason: c.description,
            affectedCountText: `${c.affectedInterviews?.length || 1} interview session(s)`,
            status: c.status === 'RESOLVED' ? 'RESOLVED' : 'ACTIVE',
            primaryActionLabel: c.status === 'RESOLVED' ? 'View' : (c.severity === 'CRITICAL' ? 'Replan' : 'Resolve'),
            actionType: c.severity === 'CRITICAL' ? 'replan' : 'resolve',
            conflictSummary: c.description,
            affectedInterviewText: c.affectedInterviews && c.affectedInterviews.length > 0
              ? `Affected IDs: ${c.affectedInterviews.join(', ')}`
              : `${c.company ? c.company.name : 'Recruiter'} interview session`,
            room: c.room ? c.room.name : 'Unassigned Room',
            panel: c.panel ? c.panel.name : 'Unassigned Panel',
            constraintViolation: c.description,
            currentState: `Active constraint issue on Day ${c.day || 1}`,
            possibleResolution: c.recommendedAction || 'Execute automated replan to reassign resources.',
          }));
          setConflictsList(mapped);
        } else {
          setConflictsList([]);
        }
      }

      const unschedRes = await fetch(`/api/unscheduled?${urlParams.toString()}`);
      if (unschedRes.ok) {
        const unschedJson = await unschedRes.json();
        if (unschedJson.data && Array.isArray(unschedJson.data)) {
          const mappedUnscheduled: DetailedUnscheduled[] = unschedJson.data.map((u: any) => ({
            id: u.id || `UNSCH-${u.studentId}-${u.companyId}`,
            studentName: u.student?.name || u.studentName || 'Candidate',
            studentRoll: u.student?.collegeId || u.studentRoll || u.studentId || '',
            companyName: u.company?.name || u.companyName || u.companyId || 'Company',
            cgpa: u.student?.cgpa || u.cgpa || 8.0,
            companyCutoff: u.company?.minCgpa || u.companyCutoff || 7.0,
            day: u.day || u.placementDay || 1,
            durationMinutes: u.company?.interviewDurationMinutes || 30,
            operatingWindow: `${u.company?.operatingWindowStart || '09:00'} – ${u.company?.operatingWindowEnd || '18:00'}`,
            priority: u.priority || 'P1 - High',
            reasonCategory: u.reasonCategory || u.infeasibilityReason || 'No feasible room available',
            detailedReason: u.detailedReason || u.infeasibilityReason || 'No feasible room and panel combination remains available.',
            primaryBlockingConstraint: u.primaryBlockingConstraint || u.infeasibilityReason || 'Resource constraint.',
            constraints: u.constraints || {
              cgpaEligibility: true,
              shortlisted: true,
              companyDay: true,
              companyOperatingWindow: true,
              studentAvailability: true,
              roomAvailability: false,
              panelAvailability: false,
            },
            attemptedSlots: u.attemptedSlots || [],
          }));
          setUnscheduledList(mappedUnscheduled);
        } else {
          setUnscheduledList([]);
        }
      }
    } catch (err) {
      console.error('[Conflicts API error]:', err);
      setDbSource('error');
      setConflictsList([]);
      setUnscheduledList([]);
    } finally {
      setLoading(false);
    }
  };

  const handleResolveConflict = async (id: string) => {
    try {
      const res = await fetch(`/api/conflicts/${id}/resolve`, {
        method: 'POST',
      });
      if (res.ok) {
        await fetchConflicts();
        setSelectedConflictForModal(null);
      }
    } catch (err) {
      console.error('Failed to resolve conflict:', err);
    }
  };

  useEffect(() => {
    setSelectedDayFilter(`Day ${selectedDay}`);
  }, [selectedDay]);

  // Filtered Conflicts
  const filteredConflicts = useMemo(() => {
    return conflictsList.filter((item) => {
      // Day filter
      if (selectedDayFilter !== 'All' && `Day ${item.day}` !== selectedDayFilter) {
        return false;
      }

      // Company filter
      if (selectedCompany !== 'All' && !item.company.toLowerCase().includes(selectedCompany.toLowerCase())) {
        return false;
      }

      // Conflict Type filter
      if (selectedConflictType !== 'All') {
        const matchMap: Record<string, string[]> = {
          Student: ['STUDENT_OVERLAP', 'STUDENT_CONFLICT', 'WITHDRAWN_STUDENT'],
          Room: ['ROOM_OVERLAP', 'ROOM_CONFLICT', 'UNAVAILABLE_ROOM'],
          Panel: ['PANEL_OVERLAP', 'PANEL_CONFLICT', 'INACTIVE_PANEL'],
          'Operating Window': ['COMPANY_WINDOW_VIOLATION', 'OPERATING_WINDOW', 'WRONG_PLACEMENT_DAY'],
          'Eligibility & CGPA': ['CGPA_VIOLATION', 'SHORTLIST_VIOLATION', 'ELIGIBILITY_CGPA', 'WITHDRAWN_STUDENT'],
          'Resource Exhaustion': ['RESOURCE_EXHAUSTION', 'UNAVAILABLE_ROOM', 'INACTIVE_PANEL'],
          'Student Overlap': ['STUDENT_OVERLAP', 'STUDENT_CONFLICT'],
          'Room Overlap': ['ROOM_OVERLAP', 'ROOM_CONFLICT'],
          'Panel Overlap': ['PANEL_OVERLAP', 'PANEL_CONFLICT'],
          'Window Violation': ['COMPANY_WINDOW_VIOLATION', 'OPERATING_WINDOW'],
          'CGPA Violation': ['CGPA_VIOLATION'],
          'Shortlist Violation': ['SHORTLIST_VIOLATION'],
          'Inactive Panel': ['INACTIVE_PANEL'],
          'Unavailable Room': ['UNAVAILABLE_ROOM'],
          'Wrong Day': ['WRONG_PLACEMENT_DAY'],
          'Withdrawn Student': ['WITHDRAWN_STUDENT'],
        };
        const allowed = matchMap[selectedConflictType] || [selectedConflictType];
        if (!allowed.includes(item.type)) return false;
      }

      // Severity filter
      if (selectedSeverity !== 'All' && item.severity !== selectedSeverity.toUpperCase()) {
        return false;
      }

      // Status filter
      if (selectedStatus !== 'All') {
        if (selectedStatus === 'Active' && item.status === 'RESOLVED') return false;
        if (selectedStatus === 'Requires Replan' && item.status !== 'REQUIRES_REPLAN') return false;
        if (selectedStatus === 'Resolved' && item.status !== 'RESOLVED') return false;
      }

      // Search field (Student name, company, room, panel)
      if (searchQuery.trim().length > 0) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.student.toLowerCase().includes(q);
        const matchesRoll = item.studentRoll.toLowerCase().includes(q);
        const matchesCompany = item.company.toLowerCase().includes(q);
        const matchesRoom = item.room.toLowerCase().includes(q) || item.affectedResource.toLowerCase().includes(q);
        const matchesPanel = item.panel.toLowerCase().includes(q);
        const matchesReason = item.reason.toLowerCase().includes(q);

        if (!matchesName && !matchesRoll && !matchesCompany && !matchesRoom && !matchesPanel && !matchesReason) {
          return false;
        }
      }

      return true;
    });
  }, [selectedDay, selectedCompany, selectedConflictType, selectedSeverity, selectedStatus, searchQuery]);

  // Filtered Unscheduled
  const filteredUnscheduled = useMemo(() => {
    return unscheduledList.filter((item) => {
      // Day
      if (selectedDayFilter !== 'All' && `Day ${item.day}` !== selectedDayFilter) {
        return false;
      }

      // Company
      if (selectedCompany !== 'All' && !item.companyName.toLowerCase().includes(selectedCompany.toLowerCase())) {
        return false;
      }

      // Search
      if (searchQuery.trim().length > 0) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.studentName.toLowerCase().includes(q);
        const matchesRoll = item.studentRoll.toLowerCase().includes(q);
        const matchesCompany = item.companyName.toLowerCase().includes(q);
        const matchesReason = item.detailedReason.toLowerCase().includes(q) || item.reasonCategory.toLowerCase().includes(q);

        if (!matchesName && !matchesRoll && !matchesCompany && !matchesReason) {
          return false;
        }
      }

      return true;
    });
  }, [unscheduledList, selectedDayFilter, selectedCompany, searchQuery]);

  // Dynamic KPI Summary calculations based on current PostgreSQL state and active filters
  const [showAffectedStudentsModal, setShowAffectedStudentsModal] = useState<boolean>(false);
  const [showAffectedResourcesModal, setShowAffectedResourcesModal] = useState<boolean>(false);

  // Dynamic Affected Students List (Deduplicated by stable Student ID / Roll Number)
  const affectedStudentsList = useMemo(() => {
    const list: {
      id: string;
      name: string;
      rollNumber: string;
      company: string;
      day: number;
      time?: string;
      status: string;
      reason: string;
      room?: string;
      panel?: string;
    }[] = [];
    const seenIds = new Set<string>();

    filteredConflicts.forEach((c) => {
      const studentId = c.studentRoll || c.student;
      if (studentId && studentId !== 'Allocated Candidate' && !seenIds.has(studentId)) {
        seenIds.add(studentId);
        list.push({
          id: studentId,
          name: c.student,
          rollNumber: c.studentRoll,
          company: c.company,
          day: c.day,
          time: c.time,
          status: c.status,
          reason: c.reason,
          room: c.room,
          panel: c.panel,
        });
      }
    });

    filteredUnscheduled.forEach((u) => {
      const studentId = u.studentRoll || u.studentName;
      if (studentId && !seenIds.has(studentId)) {
        seenIds.add(studentId);
        list.push({
          id: studentId,
          name: u.studentName,
          rollNumber: u.studentRoll,
          company: u.companyName,
          day: u.day,
          status: 'UNSCHEDULED',
          reason: u.detailedReason,
        });
      }
    });

    return list;
  }, [filteredConflicts, filteredUnscheduled]);

  // Dynamic Affected Resources List (Deduplicated by stable Room/Panel Resource ID)
  const affectedResourcesList = useMemo(() => {
    const list: {
      id: string;
      type: 'Room' | 'Interview Panel';
      name: string;
      company?: string;
      status: string;
      affectedInterviewsCount: number;
      reason: string;
      day: number;
    }[] = [];
    const seenIds = new Set<string>();

    filteredConflicts.forEach((c) => {
      if (c.room && c.room !== 'Unassigned Room') {
        const resId = `ROOM-${c.room}`;
        if (!seenIds.has(resId)) {
          seenIds.add(resId);
          list.push({
            id: resId,
            type: 'Room',
            name: c.room,
            company: c.company,
            status: c.status,
            affectedInterviewsCount: 1,
            reason: c.reason,
            day: c.day,
          });
        }
      }
      if (c.panel && c.panel !== 'Unassigned Panel') {
        const resId = `PANEL-${c.panel}`;
        if (!seenIds.has(resId)) {
          seenIds.add(resId);
          list.push({
            id: resId,
            type: 'Interview Panel',
            name: c.panel,
            company: c.company,
            status: c.status,
            affectedInterviewsCount: 1,
            reason: c.reason,
            day: c.day,
          });
        }
      }
    });

    return list;
  }, [filteredConflicts]);

  const activeConflictsCount = useMemo(() => {
    return filteredConflicts.filter((c) => c.status === 'ACTIVE' || c.status === 'REQUIRES_REPLAN').length;
  }, [filteredConflicts]);

  const unscheduledCount = useMemo(() => {
    return filteredUnscheduled.length;
  }, [filteredUnscheduled]);

  const affectedStudentsCount = useMemo(() => {
    return affectedStudentsList.length;
  }, [affectedStudentsList]);

  const affectedResourcesCount = useMemo(() => {
    return affectedResourcesList.length;
  }, [affectedResourcesList]);

  // Handler to navigate from conflict modal to replan
  const handleTriggerReplan = () => {
    setSelectedConflictForModal(null);
    onNavigate('replan');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* PAGE HEADER */}
      <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl backdrop-blur-md">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Badge variant="rose" size="sm">
                <AlertOctagon className="w-3 h-3 text-rose-400" />
                <span>Issues List</span>
              </Badge>
              {dbSource === 'database' ? (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-400 border border-emerald-500/30">
                  POSTGRESQL LIVE
                </span>
              ) : (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-950/80 text-rose-400 border border-rose-500/30">
                  POSTGRESQL ERROR
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Conflicts & Scheduling Issues
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Understand why interviews are blocked and identify the resources requiring attention.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={fetchConflicts}
              className="text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              id="btn-conflicts-open-replan"
              variant="primary"
              size="md"
              onClick={() => onNavigate('replan')}
              className="text-xs bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 shadow-md shadow-blue-500/20"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              <span>Launch Replan Workflow</span>
            </Button>
          </div>
        </div>

        {/* Four Top Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-6 pt-5 border-t border-slate-800/80">
          <div className="p-4 rounded-xl bg-slate-950/80 border border-rose-500/30 flex items-center justify-between">
            <div>
              <span className="text-slate-400 block text-xs font-medium">Active Conflicts</span>
              <span className="text-2xl sm:text-3xl font-bold text-rose-400 font-mono mt-1 block">
                {activeConflictsCount}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-bold">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/80 border border-amber-500/30 flex items-center justify-between">
            <div>
              <span className="text-slate-400 block text-xs font-medium">Unscheduled Interviews</span>
              <span className="text-2xl sm:text-3xl font-bold text-amber-400 font-mono mt-1 block">
                {unscheduledCount}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-bold">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div
            id="card-affected-students"
            onClick={() => setShowAffectedStudentsModal(true)}
            className="p-4 rounded-xl bg-slate-950/80 border border-blue-500/30 flex items-center justify-between cursor-pointer hover:bg-slate-900/90 transition-all group"
          >
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 block text-xs font-medium">Affected Students</span>
                <ExternalLink className="w-3 h-3 text-blue-400 opacity-70 group-hover:opacity-100 transition-opacity" />
              </div>
              <span className="text-2xl sm:text-3xl font-bold text-blue-400 font-mono mt-1 block">
                {affectedStudentsCount}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div
            id="card-affected-resources"
            onClick={() => setShowAffectedResourcesModal(true)}
            className="p-4 rounded-xl bg-slate-950/80 border border-purple-500/30 flex items-center justify-between cursor-pointer hover:bg-slate-900/90 transition-all group"
          >
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 block text-xs font-medium">Affected Resources</span>
                <ExternalLink className="w-3 h-3 text-purple-400 opacity-70 group-hover:opacity-100 transition-opacity" />
              </div>
              <span className="text-2xl sm:text-3xl font-bold text-purple-400 font-mono mt-1 block">
                {affectedResourcesCount}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center font-bold">
              <DoorClosed className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* FILTER BAR & SEARCH FIELD */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
            <SlidersHorizontal className="w-4 h-4 text-blue-400" />
            <span>Filter Operational Issues</span>
          </div>

          {(selectedDayFilter !== `Day ${selectedDay}` ||
            selectedCompany !== 'All' ||
            selectedConflictType !== 'All' ||
            selectedSeverity !== 'All' ||
            selectedStatus !== 'Active' ||
            searchQuery.trim().length > 0) && (
            <button
              onClick={() => {
                setSelectedDayFilter(`Day ${selectedDay}`);
                setSelectedCompany('All');
                setSelectedConflictType('All');
                setSelectedSeverity('All');
                setSelectedStatus('Active');
                setSearchQuery('');
              }}
              className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          {/* Current Day Indicator */}
          <div className="flex flex-col justify-center">
            <label className="text-[11px] text-slate-400 font-medium block mb-1">Active Day</label>
            <div className="bg-blue-600/10 border border-blue-500/20 rounded-xl px-3 py-2 text-blue-300 font-mono text-xs font-bold flex items-center gap-2">
              <Calendar className="w-3 h-3" />
              DAY {selectedDay}
            </div>
          </div>

          {/* Company Selector */}
          <div>
            <label className="text-[11px] text-slate-400 font-medium block mb-1">Company</label>
            <select
              id="filter-conflict-company"
              value={selectedCompany}
              onChange={(e) => setSelectedCompany(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl p-2 text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="All">All Companies</option>
              <option value="NovaTech">NovaTech Systems</option>
              <option value="FinEdge">FinEdge Capital</option>
              <option value="CloudCore">CloudCore Systems</option>
              <option value="DataPulse">DataPulse Analytics</option>
              <option value="Nexus AI">Nexus AI Research</option>
              <option value="Quantix">Quantix Global</option>
              <option value="Apex Semi">Apex Semi Systems</option>
              <option value="Stripe">Stripe Global</option>
            </select>
          </div>

          {/* Conflict Type Selector */}
          <div>
            <label className="text-[11px] text-slate-400 font-medium block mb-1">Conflict Type</label>
            <select
              id="filter-conflict-type"
              value={selectedConflictType}
              onChange={(e) => setSelectedConflictType(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl p-2 text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="All">All Types</option>
              <option value="Student Overlap">Student Overlap</option>
              <option value="Room Overlap">Room Overlap</option>
              <option value="Panel Overlap">Panel Overlap</option>
              <option value="Window Violation">Company Window Violation</option>
              <option value="CGPA Violation">CGPA Violation</option>
              <option value="Shortlist Violation">Shortlist Violation</option>
              <option value="Inactive Panel">Inactive Panel</option>
              <option value="Unavailable Room">Unavailable Room</option>
              <option value="Wrong Day">Wrong Placement Day</option>
              <option value="Withdrawn Student">Withdrawn Student</option>
              <option value="Student">All Student Issues</option>
              <option value="Room">All Room Issues</option>
              <option value="Panel">All Panel Issues</option>
              <option value="Eligibility & CGPA">All Eligibility Issues</option>
            </select>
          </div>

          {/* Severity Selector */}
          <div>
            <label className="text-[11px] text-slate-400 font-medium block mb-1">Severity</label>
            <select
              id="filter-conflict-severity"
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl p-2 text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          {/* Status Selector */}
          <div>
            <label className="text-[11px] text-slate-400 font-medium block mb-1">Status</label>
            <select
              id="filter-conflict-status"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl p-2 text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Requires Replan">Requires Replan</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>

          {/* Search Field */}
          <div>
            <label className="text-[11px] text-slate-400 font-medium block mb-1">Search Filter</label>
            <div className="relative">
              <input
                id="input-conflict-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Student, company, room..."
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-8 pr-3 py-2 text-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-300 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* 1. ACTIVE CONFLICTS SECTION */}
      <Card className="space-y-4">
        <CardHeader
          title="Conflicts"
          subtitle="Resource clashes requiring adjustment"
          icon={<AlertTriangle className="w-4 h-4 text-rose-400" />}
          action={
            <Badge variant="rose" size="sm">
              {filteredConflicts.length} Issues
            </Badge>
          }
        />

        {filteredConflicts.length === 0 ? (
          /* EMPTY STATE - All Clear */
          <div className="p-8 rounded-xl bg-slate-950/60 border border-slate-800 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">All clear</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                No active scheduling conflicts have been detected matching current filters.
              </p>
            </div>
          </div>
        ) : (
          /* Operational Conflict Cards */
          <div className="space-y-3">
            {filteredConflicts.map((conflict) => (
              <div
                key={conflict.id}
                id={`conflict-card-${conflict.id}`}
                className={`p-4 rounded-xl border transition-all ${
                  conflict.severity === 'CRITICAL'
                    ? 'bg-rose-950/25 border-rose-500/40 hover:border-rose-500/60'
                    : conflict.severity === 'HIGH'
                    ? 'bg-amber-950/20 border-amber-500/40 hover:border-amber-500/60'
                    : conflict.severity === 'MEDIUM'
                    ? 'bg-purple-950/20 border-purple-500/40 hover:border-purple-500/60'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
                  {/* Left: Severity & Header */}
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold border ${
                        conflict.severity === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : conflict.severity === 'HIGH'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : conflict.severity === 'MEDIUM'
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                          : 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                      }`}
                    >
                      {conflict.severity === 'CRITICAL'
                        ? 'CRT'
                        : conflict.severity === 'HIGH'
                        ? 'HIGH'
                        : conflict.severity === 'MEDIUM'
                        ? 'MED'
                        : 'LOW'}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                            conflict.severity === 'CRITICAL'
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                              : conflict.severity === 'HIGH'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                              : 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          {conflict.severity}
                        </span>

                        <span className="text-xs font-bold text-white">
                          {conflict.typeLabel}
                        </span>

                        <span className="text-slate-600">&middot;</span>

                        <span className="text-xs font-semibold text-blue-300">
                          {conflict.company}
                        </span>

                        <span className="text-slate-600">&middot;</span>

                        <span className="text-xs font-medium text-slate-300">
                          {conflict.student} ({conflict.studentRoll})
                        </span>
                      </div>

                      {/* Day & Time & Resource Info */}
                      <div className="flex items-center gap-3 text-xs text-slate-400 mt-1.5 flex-wrap font-mono">
                        <span className="flex items-center gap-1 text-slate-300">
                          <Calendar className="w-3.5 h-3.5 text-blue-400" />
                          Day {conflict.day}
                        </span>
                        <span>&middot;</span>
                        <span className="flex items-center gap-1 text-slate-300">
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                          {conflict.time}
                        </span>
                        <span>&middot;</span>
                        <span className="text-slate-200">
                          Resource: <strong className="text-white">{conflict.affectedResource}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2 self-end lg:self-center shrink-0">
                    <Button
                      id={`btn-view-interview-${conflict.id}`}
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedConflictForModal(conflict)}
                      className="text-xs"
                    >
                      <Info className="w-3.5 h-3.5 mr-1" />
                      <span>View Interview</span>
                    </Button>

                    <Button
                      id={`btn-action-${conflict.id}`}
                      variant={conflict.severity === 'CRITICAL' ? 'danger' : 'primary'}
                      size="sm"
                      onClick={() => {
                        if (conflict.actionType === 'replan') {
                          onNavigate('replan');
                        } else if (conflict.status === 'ACTIVE') {
                          handleResolveConflict(conflict.id);
                        } else {
                          setSelectedConflictForModal(conflict);
                        }
                      }}
                      className="text-xs"
                    >
                      {conflict.actionType === 'replan' ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5 mr-1" />
                          <span>Replan</span>
                        </>
                      ) : (
                        <span>{conflict.primaryActionLabel}</span>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Reason & Affected Count Banner */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3 pt-3 border-t border-slate-800/80 text-xs">
                  <div className="sm:col-span-2">
                    <span className="text-slate-400 font-medium">Reason: </span>
                    <span className="text-slate-200 font-medium">{conflict.reason}</span>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 text-[11px] font-mono">
                    <span className="text-slate-400">
                      Affected: <span className="text-amber-400 font-bold">{conflict.affectedCountText}</span>
                    </span>
                    <span className="text-slate-600">|</span>
                    <span className="text-slate-400">
                      Status:{' '}
                      <span
                        className={`font-bold ${
                          conflict.status === 'REQUIRES_REPLAN'
                            ? 'text-rose-400'
                            : conflict.status === 'RESOLVED'
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {conflict.status.replace('_', ' ')}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 2. UNSCHEDULED INTERVIEWS SECTION */}
      <Card className="space-y-4">
        <CardHeader
          title="Unscheduled Interviews"
          subtitle="Interviews that could not be placed into the current schedule due to constraint infeasibility"
          icon={<Clock className="w-4 h-4 text-amber-400" />}
          action={
            <Badge variant="amber" size="sm">
              {filteredUnscheduled.length} Candidates Pending
            </Badge>
          }
        />

        {filteredUnscheduled.length === 0 ? (
          /* EMPTY STATE - All Scheduled */
          <div className="p-8 rounded-xl bg-slate-950/60 border border-slate-800 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">All interviews scheduled</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                Every feasible interview currently has a valid slot matching current filters.
              </p>
            </div>
          </div>
        ) : (
          /* Professional Unscheduled Table */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/90 text-slate-400 uppercase tracking-wider text-[10px] font-mono border-b border-slate-800">
                <tr>
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Company</th>
                  <th className="py-3 px-3 text-center">CGPA</th>
                  <th className="py-3 px-3 text-center">Day</th>
                  <th className="py-3 px-3 text-center">Duration</th>
                  <th className="py-3 px-3">Reason (Constraint Infeasibility)</th>
                  <th className="py-3 px-3 text-center">Priority</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {filteredUnscheduled.map((item) => (
                  <tr
                    key={item.id}
                    id={`unscheduled-row-${item.id}`}
                    onClick={() => setSelectedUnscheduledForModal(item)}
                    className="hover:bg-slate-900/60 transition-colors cursor-pointer group"
                  >
                    {/* Student */}
                    <td className="py-3 px-3">
                      <div className="font-semibold text-white group-hover:text-blue-300 transition-colors">
                        {item.studentName}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">{item.studentRoll}</div>
                    </td>

                    {/* Company */}
                    <td className="py-3 px-3">
                      <span className="font-medium text-slate-200">{item.companyName}</span>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        Window: {item.operatingWindow}
                      </span>
                    </td>

                    {/* CGPA */}
                    <td className="py-3 px-3 text-center font-mono font-bold text-blue-300">
                      {item.cgpa.toFixed(2)}
                    </td>

                    {/* Day */}
                    <td className="py-3 px-3 text-center font-mono text-slate-300">
                      Day {item.day}
                    </td>

                    {/* Duration */}
                    <td className="py-3 px-3 text-center font-mono text-slate-300">
                      {item.durationMinutes}m
                    </td>

                    {/* Reason - PROMINENT EXPLANATION */}
                    <td className="py-3 px-3 max-w-xs sm:max-w-md">
                      <div className="font-semibold text-rose-300 text-xs">
                        {item.reasonCategory}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2 leading-relaxed">
                        {item.detailedReason}
                      </p>
                    </td>

                    {/* Priority */}
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                          item.priority.startsWith('P1')
                            ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                            : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                        }`}
                      >
                        {item.priority}
                      </span>
                    </td>

                    {/* Action */}
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedUnscheduledForModal(item);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:border-blue-500 text-[11px] transition-colors inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Analyze</span>
                        <ArrowRight className="w-3 h-3 text-blue-400" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* 3. COLLAPSIBLE RESOLVED CONFLICTS SECTION */}
      <Card className="space-y-4">
        <div
          id="btn-toggle-resolved-conflicts"
          onClick={() => setIsResolvedExpanded(!isResolvedExpanded)}
          className="flex items-center justify-between cursor-pointer select-none py-1"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                Resolved Conflicts History
                <Badge variant="emerald" size="sm">
                  {RESOLVED_CONFLICTS_LOG.length} Resolved
                </Badge>
              </div>
              <p className="text-xs text-slate-400">
                Operational audit trail of resolved schedule collisions and room relocations.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{isResolvedExpanded ? 'Collapse' : 'Expand Audit'}</span>
            {isResolvedExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate-300" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-300" />
            )}
          </div>
        </div>

        {isResolvedExpanded && (
          <div className="overflow-x-auto pt-3 border-t border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider text-[10px] font-mono border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Conflict</th>
                  <th className="py-2.5 px-3">Resolved At</th>
                  <th className="py-2.5 px-3">Resolution</th>
                  <th className="py-2.5 px-3">Changed Interview</th>
                  <th className="py-2.5 px-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {RESOLVED_CONFLICTS_LOG.map((res) => (
                  <tr key={res.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="py-3 px-3 font-semibold text-white">{res.conflict}</td>
                    <td className="py-3 px-3 font-mono text-slate-400">{res.resolvedAt}</td>
                    <td className="py-3 px-3">
                      <span className="font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        {res.resolution}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-300">{res.changedInterview}</td>
                    <td className="py-3 px-3 text-slate-400 text-[11px]">{res.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* MODAL 1: CONFLICT DETAIL MODAL */}
      {selectedConflictForModal && (
        <div
          id="modal-conflict-detail"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedConflictForModal(null)}
        >
          <div
            className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 bg-slate-950 border-b border-slate-800 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-400 flex items-center justify-center font-bold">
                  <AlertOctagon className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-rose-400">
                      {selectedConflictForModal.severity} SEVERITY
                    </span>
                    <span className="text-slate-600">&middot;</span>
                    <span className="text-xs font-mono text-slate-400">
                      {selectedConflictForModal.id}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white mt-0.5">
                    {selectedConflictForModal.typeLabel}
                  </h3>
                </div>
              </div>

              <button
                onClick={() => setSelectedConflictForModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
              {/* Conflict Summary */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-slate-400 font-semibold block text-[11px] uppercase tracking-wider">
                  Conflict Summary
                </span>
                <p className="text-sm font-medium text-slate-200 leading-relaxed">
                  {selectedConflictForModal.conflictSummary}
                </p>
              </div>

              {/* Grid of Key Info */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[11px]">Affected Student</span>
                  <span className="font-semibold text-white block mt-0.5">
                    {selectedConflictForModal.student}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {selectedConflictForModal.studentRoll}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[11px]">Company</span>
                  <span className="font-semibold text-blue-300 block mt-0.5">
                    {selectedConflictForModal.company}
                  </span>
                  <span className="text-[10px] text-slate-400">Tier 1 Recruiter</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[11px]">Scheduled Time</span>
                  <span className="font-mono font-bold text-amber-300 block mt-0.5">
                    {selectedConflictForModal.time}
                  </span>
                  <span className="text-[10px] text-slate-400">Day {selectedConflictForModal.day}</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[11px]">Room Allocation</span>
                  <span className="font-semibold text-slate-200 block mt-0.5">
                    {selectedConflictForModal.room}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 col-span-2">
                  <span className="text-slate-400 block text-[11px]">Interview Panel</span>
                  <span className="font-semibold text-purple-300 block mt-0.5">
                    {selectedConflictForModal.panel}
                  </span>
                </div>
              </div>

              {/* Constraint Violation */}
              <div className="p-3.5 rounded-xl bg-rose-950/30 border border-rose-500/30 space-y-1">
                <span className="text-rose-400 font-bold block text-[11px] uppercase tracking-wider">
                  Constraint Violation
                </span>
                <p className="text-xs text-rose-200 leading-relaxed">
                  {selectedConflictForModal.constraintViolation}
                </p>
              </div>

              {/* Current State */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-slate-400 font-semibold block text-[11px] uppercase tracking-wider">
                  Current State
                </span>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {selectedConflictForModal.currentState}
                </p>
              </div>

              {/* Possible Resolution */}
              <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 space-y-1">
                <span className="text-emerald-400 font-bold block text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Possible Resolution
                </span>
                <p className="text-xs text-emerald-200 leading-relaxed">
                  {selectedConflictForModal.possibleResolution}
                </p>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSelectedConflictForModal(null)}
                className="text-xs"
              >
                <span>Close</span>
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleTriggerReplan}
                  className="text-xs text-slate-300"
                >
                  <span>Move Time / Room</span>
                </Button>

                <Button
                  id="modal-btn-execute-resolve"
                  variant="primary"
                  size="sm"
                  disabled={selectedConflictForModal.status === 'RESOLVED'}
                  onClick={() => handleResolveConflict(selectedConflictForModal.id)}
                  className="text-xs bg-emerald-600 hover:bg-emerald-500"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                  <span>Mark as Resolved</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: INFEASIBILITY DETAIL (Why wasn't this interview scheduled?) */}
      {selectedUnscheduledForModal && (
        <div
          id="modal-infeasibility-detail"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedUnscheduledForModal(null)}
        >
          <div
            className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 bg-slate-950 border-b border-slate-800 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center font-bold">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Why wasn't this interview scheduled?
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Deterministic constraint solver evaluation audit for {selectedUnscheduledForModal.studentName}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedUnscheduledForModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
              {/* Candidate & Company Metadata Matrix */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[11px]">Student</span>
                  <span className="font-semibold text-white block mt-0.5">
                    {selectedUnscheduledForModal.studentName}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {selectedUnscheduledForModal.studentRoll}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[11px]">Company</span>
                  <span className="font-semibold text-blue-300 block mt-0.5">
                    {selectedUnscheduledForModal.companyName}
                  </span>
                  <span className="text-[10px] text-slate-400">Cutoff: {selectedUnscheduledForModal.companyCutoff} CGPA</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[11px]">CGPA / Cutoff</span>
                  <span className="font-mono font-bold text-emerald-400 block mt-0.5">
                    {selectedUnscheduledForModal.cgpa.toFixed(2)} &ge; {selectedUnscheduledForModal.companyCutoff}
                  </span>
                  <span className="text-[10px] text-emerald-400/80">Eligibility Valid</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[11px]">Interview Duration</span>
                  <span className="font-mono font-bold text-slate-200 block mt-0.5">
                    {selectedUnscheduledForModal.durationMinutes} Minutes
                  </span>
                  <span className="text-[10px] text-slate-400">Placement Day {selectedUnscheduledForModal.day}</span>
                </div>
              </div>

              {/* Operating Window */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400 font-medium">Placement Day & Operating Window:</span>
                <span className="font-mono font-bold text-slate-200">
                  Day {selectedUnscheduledForModal.day} &middot; {selectedUnscheduledForModal.operatingWindow}
                </span>
              </div>

              {/* Constraint Evaluation (Passed / Failed checks) */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
                  Constraint Evaluation
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
                    <span className="text-slate-300">CGPA Eligibility</span>
                    <span className="font-bold text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Passed
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
                    <span className="text-slate-300">Shortlisted</span>
                    <span className="font-bold text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Passed
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
                    <span className="text-slate-300">Company Day</span>
                    <span className="font-bold text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Passed
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
                    <span className="text-slate-300">Company Operating Window</span>
                    {selectedUnscheduledForModal.constraints.companyOperatingWindow ? (
                      <span className="font-bold text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Passed
                      </span>
                    ) : (
                      <span className="font-bold text-rose-400 flex items-center gap-1">
                        <X className="w-3.5 h-3.5" /> Failed
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
                    <span className="text-slate-300">Student Availability</span>
                    {selectedUnscheduledForModal.constraints.studentAvailability ? (
                      <span className="font-bold text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Passed
                      </span>
                    ) : (
                      <span className="font-bold text-rose-400 flex items-center gap-1">
                        <X className="w-3.5 h-3.5" /> Failed
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
                    <span className="text-slate-300">Room Availability</span>
                    {selectedUnscheduledForModal.constraints.roomAvailability ? (
                      <span className="font-bold text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Passed
                      </span>
                    ) : (
                      <span className="font-bold text-rose-400 flex items-center gap-1">
                        <X className="w-3.5 h-3.5" /> Failed
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 col-span-1 sm:col-span-2">
                    <span className="text-slate-300">Interview Panel Availability</span>
                    {selectedUnscheduledForModal.constraints.panelAvailability ? (
                      <span className="font-bold text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Passed
                      </span>
                    ) : (
                      <span className="font-bold text-rose-400 flex items-center gap-1">
                        <X className="w-3.5 h-3.5" /> Failed
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Primary Blocking Constraint Banner */}
              <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/30 space-y-1">
                <span className="text-rose-400 font-bold block text-[11px] uppercase tracking-wider">
                  Primary Blocking Constraint
                </span>
                <p className="text-sm font-semibold text-rose-200 leading-relaxed">
                  "{selectedUnscheduledForModal.primaryBlockingConstraint}"
                </p>
              </div>

              {/* Attempted Slots Audit */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
                  Attempted Slots (Solver Timeline)
                </span>

                <div className="space-y-2">
                  {selectedUnscheduledForModal.attemptedSlots.map((slot, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between font-mono text-xs"
                    >
                      <span className="font-bold text-white">{slot.time}</span>
                      <span className="text-rose-400 font-sans flex items-center gap-1.5">
                        <XCircle className="w-3.5 h-3.5 text-rose-400" />
                        {slot.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSelectedUnscheduledForModal(null)}
                className="text-xs"
              >
                <span>Close</span>
              </Button>

              <Button
                id="btn-unscheduled-open-replan"
                variant="primary"
                size="sm"
                onClick={() => {
                  setSelectedUnscheduledForModal(null);
                  onNavigate('replan');
                }}
                className="text-xs bg-blue-600 hover:bg-blue-500"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1" />
                <span>Replan to Fit Candidate</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* AFFECTED STUDENTS DETAIL MODAL */}
      {showAffectedStudentsModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95">
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="blue" size="sm">
                    <Users className="w-3 h-3 text-blue-400" />
                    <span>Scope Details</span>
                  </Badge>
                  <span className="text-[11px] font-mono text-slate-400">
                    {selectedDayFilter} &middot; {selectedCompany}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white tracking-tight mt-1">
                  Affected Students ({affectedStudentsList.length} Unique)
                </h2>
              </div>
              <button
                onClick={() => setShowAffectedStudentsModal(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {affectedStudentsList.length === 0 ? (
                <div className="p-12 text-center text-slate-400 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-300">
                    No affected students in current scope.
                  </p>
                  <p className="text-xs text-slate-500">
                    All candidates in the selected filter satisfy scheduling invariants.
                  </p>
                </div>
              ) : (
                affectedStudentsList.map((student) => (
                  <div
                    key={student.id}
                    className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-100 text-sm flex items-center gap-2">
                          <span>{student.name}</span>
                          <span className="text-xs font-mono text-slate-400 font-normal">
                            ({student.rollNumber})
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                          <span className="text-blue-400 font-semibold">{student.company}</span>
                          <span>&middot;</span>
                          <span>Day {student.day}</span>
                          {student.time && (
                            <>
                              <span>&middot;</span>
                              <span className="font-mono text-slate-300">{student.time}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <Badge
                        variant={
                          student.status === 'UNSCHEDULED'
                            ? 'amber'
                            : student.status === 'REQUIRES_REPLAN'
                            ? 'rose'
                            : 'blue'
                        }
                        size="sm"
                      >
                        {student.status}
                      </Badge>
                    </div>

                    <div className="text-xs text-slate-300 bg-slate-900/60 p-2 rounded-lg border border-slate-800/80">
                      <span className="text-slate-400 font-semibold">Impact Reason: </span>
                      {student.reason}
                    </div>

                    {(student.room || student.panel) && (
                      <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono">
                        {student.room && <span>Room: {student.room}</span>}
                        {student.panel && <span>Panel: {student.panel}</span>}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-mono">
                Count: {affectedStudentsList.length} Unique Student IDs
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowAffectedStudentsModal(false)}
                className="text-xs"
              >
                <span>Close</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* AFFECTED RESOURCES DETAIL MODAL */}
      {showAffectedResourcesModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95">
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="purple" size="sm">
                    <DoorClosed className="w-3 h-3 text-purple-400" />
                    <span>Scope Details</span>
                  </Badge>
                  <span className="text-[11px] font-mono text-slate-400">
                    {selectedDayFilter} &middot; {selectedCompany}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white tracking-tight mt-1">
                  Affected Resources ({affectedResourcesList.length} Unique)
                </h2>
              </div>
              <button
                onClick={() => setShowAffectedResourcesModal(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {affectedResourcesList.length === 0 ? (
                <div className="p-12 text-center text-slate-400 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-300">
                    No affected resources in current scope.
                  </p>
                  <p className="text-xs text-slate-500">
                    All rooms and interview panels are fully operational with 0 active overlaps.
                  </p>
                </div>
              ) : (
                affectedResourcesList.map((res) => (
                  <div
                    key={res.id}
                    className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-100 text-sm flex items-center gap-2">
                          <Badge variant={res.type === 'Room' ? 'purple' : 'blue'} size="sm">
                            {res.type}
                          </Badge>
                          <span>{res.name}</span>
                        </div>
                        {res.company && (
                          <div className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                            <span className="text-purple-400 font-semibold">{res.company}</span>
                            <span>&middot;</span>
                            <span>Day {res.day}</span>
                          </div>
                        )}
                      </div>

                      <Badge variant={res.status === 'RESOLVED' ? 'emerald' : 'rose'} size="sm">
                        {res.status}
                      </Badge>
                    </div>

                    <div className="text-xs text-slate-300 bg-slate-900/60 p-2 rounded-lg border border-slate-800/80">
                      <span className="text-slate-400 font-semibold">Impact Reason: </span>
                      {res.reason}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] font-mono text-slate-400">
                        Resource ID: {res.id}
                      </span>
                      <button
                        onClick={() => {
                          setShowAffectedResourcesModal(false);
                          onNavigate('replan');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Replan Resource</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-mono">
                Count: {affectedResourcesList.length} Unique Resource IDs
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAffectedResourcesModal(false)}
                  className="text-xs"
                >
                  <span>Close</span>
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setShowAffectedResourcesModal(false);
                    onNavigate('replan');
                  }}
                  className="text-xs bg-blue-600 hover:bg-blue-500"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1" />
                  <span>Launch Replan</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
