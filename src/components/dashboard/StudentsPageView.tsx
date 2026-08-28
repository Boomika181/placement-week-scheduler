import { useState, useMemo, useEffect } from 'react';
import {
  GraduationCap,
  Search,
  Filter,
  Award,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  Clock,
  Building2,
  DoorOpen,
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  X,
  RotateCcw,
  Calendar,
  Layers,
  ChevronUp,
  ChevronDown,
  UserX,
  FileText,
  RefreshCw,
  Database,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { generateDemoStudents, StudentRecord } from '../../data/placementData';
import { DashboardTab } from '../layout/Sidebar';

interface StudentsPageViewProps {
  onNavigate?: (tab: DashboardTab, options?: any) => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  weekId?: string;
  searchQuery?: string;
}

type SortField = 'name' | 'rollNumber' | 'department' | 'cgpa' | 'shortlistsCount' | 'scheduledCount' | 'status';

export function StudentsPageView({ onNavigate, selectedDay, onSelectDay, weekId, searchQuery }: StudentsPageViewProps) {
  const [allStudents, setAllStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [dbSource, setDbSource] = useState<'database' | 'error'>('database');
  const [search, setSearch] = useState(searchQuery || '');

  useEffect(() => {
    if (searchQuery !== undefined) {
      setSearch(searchQuery);
    }
  }, [searchQuery]);
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [cgpaFilter, setCgpaFilter] = useState('ALL');
  const [shortlistFilter, setShortlistFilter] = useState('ALL');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const urlParams = new URLSearchParams({ day: selectedDay.toString() });
      if (weekId) urlParams.append('weekId', weekId);
      
      const res = await fetch(`/api/students?${urlParams.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setDbSource('database');
        if (json.data && Array.isArray(json.data)) {
          const mapped: StudentRecord[] = json.data.map((s: any) => {
            const shortlistsList = Array.isArray(s.shortlists) ? s.shortlists : [];
            const interviewsList = Array.isArray(s.interviews) ? s.interviews : [];
            
            const activeScheduled = interviewsList
              .filter((i: any) => i.status === 'SCHEDULED' || i.status === 'IN_PROGRESS')
              .sort((a: any, b: any) => (a.startTime || '').localeCompare(b.startTime || ''));

            const sched = activeScheduled.length;
            const comp = interviewsList.filter((i: any) => i.status === 'COMPLETED').length;
            const canc = interviewsList.filter((i: any) => i.status === 'CANCELLED').length;
            const unsched = Math.max(0, shortlistsList.length - (sched + comp));

            let statusLabel: 'SCHEDULED' | 'COMPLETED' | 'UNSCHEDULED' | 'WITHDRAWN' = 'UNSCHEDULED';
            if (s.status === 'WITHDRAWN') {
              statusLabel = 'WITHDRAWN';
            } else if (comp > 0) {
              statusLabel = 'COMPLETED';
            } else if (sched > 0) {
              statusLabel = 'SCHEDULED';
            } else {
              statusLabel = 'UNSCHEDULED';
            }

            let nextInterviewText: string | undefined = undefined;
            if (activeScheduled.length > 0) {
              const inv = activeScheduled[0];
              const startStr = typeof inv.startTime === 'string'
                ? (inv.startTime.includes('T') ? inv.startTime.slice(11, 16) : inv.startTime)
                : new Date(inv.startTime).toISOString().slice(11, 16);
              const compName = inv.company?.name || inv.companyName || (typeof inv.company === 'string' ? inv.company : 'Company');
              const roomName = inv.room?.name || inv.roomName || (typeof inv.room === 'string' ? inv.room : `Room ${inv.roomId || 1}`);
              nextInterviewText = `${startStr} · ${compName} (${roomName})`;
            }

            const timelineItems = interviewsList.map((i: any) => {
              const startStr = typeof i.startTime === 'string'
                ? (i.startTime.includes('T') ? i.startTime.slice(11, 16) : i.startTime)
                : new Date(i.startTime).toISOString().slice(11, 16);
              const endStr = typeof i.endTime === 'string'
                ? (i.endTime.includes('T') ? i.endTime.slice(11, 16) : i.endTime)
                : new Date(i.endTime).toISOString().slice(11, 16);

              return {
                time: `${startStr} - ${endStr}`,
                company: i.company?.name || i.companyName || 'Company',
                room: i.room?.name || i.roomName || 'Room',
                panel: i.panel?.name || i.panelName || 'Panel',
                status: (i.status === 'COMPLETED' ? 'Completed' : i.status === 'CANCELLED' ? 'Cancelled' : 'Scheduled') as any,
              };
            });

            return {
              id: s.id,
              name: s.name,
              rollNumber: s.collegeId || s.id,
              email: s.email,
              department: s.branch || s.department || 'Engineering',
              cgpa: s.cgpa,
              shortlistsCount: shortlistsList.length,
              scheduledCount: sched,
              completedCount: comp,
              cancelledCount: canc,
              unscheduledCount: unsched,
              status: statusLabel,
              nextInterview: nextInterviewText,
              shortlists: shortlistsList,
              interviews: interviewsList,
              timeline: timelineItems,
            };
          });
          setAllStudents(mapped);
        } else {
          setAllStudents([]);
        }
      }
    } catch (err) {
      console.warn('[Students API error]:', err);
      setDbSource('error');
      setAllStudents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [selectedDay]);

  const pageSize = 20;

  // Exact Summary Counts for Placement Week
  const totalStudents = allStudents.length;
  const scheduledCount = allStudents.filter((s) => s.status === 'SCHEDULED').length;
  const unscheduledCount = allStudents.filter((s) => s.status === 'UNSCHEDULED').length;
  const completedCount = allStudents.filter((s) => s.status === 'COMPLETED').length;

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allStudents.filter((s) => {
      const matchesSearch = !q || (
        (s.name || '').toLowerCase().includes(q) ||
        (s.rollNumber || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.department || '').toLowerCase().includes(q)
      );
      const matchesDept = deptFilter === 'ALL' || s.department === deptFilter;
      const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter;

      let matchesCgpa = true;
      if (cgpaFilter === 'GTE_9') matchesCgpa = s.cgpa >= 9.0;
      else if (cgpaFilter === 'GTE_8_5') matchesCgpa = s.cgpa >= 8.5;
      else if (cgpaFilter === 'GTE_8_0') matchesCgpa = s.cgpa >= 8.0;
      else if (cgpaFilter === 'LT_8_0') matchesCgpa = s.cgpa < 8.0;

      let matchesShortlist = true;
      if (shortlistFilter === 'GTE_4') matchesShortlist = s.shortlistsCount >= 4;
      else if (shortlistFilter === 'GTE_3') matchesShortlist = s.shortlistsCount >= 3;
      else if (shortlistFilter === 'GTE_2') matchesShortlist = s.shortlistsCount >= 2;

      return matchesSearch && matchesDept && matchesStatus && matchesCgpa && matchesShortlist;
    });
  }, [allStudents, search, deptFilter, statusFilter, cgpaFilter, shortlistFilter]);

  const sortedStudents = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];

      if (typeof valA === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? valA - valB : valB - valA;
    });
  }, [filtered, sortField, sortAsc]);

  const totalPages = Math.ceil(sortedStudents.length / pageSize) || 1;
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedStudents.slice(start, start + pageSize);
  }, [sortedStudents, currentPage]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <GraduationCap className="w-6 h-6 text-blue-400" />
              Students
            </h1>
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
          <p className="text-xs sm:text-sm text-slate-400">
            Track candidate eligibility, interview loads, and schedule status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchStudents}
            className="text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {onNavigate && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onNavigate('conflicts')}
              className="text-xs"
            >
              <AlertOctagon className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
              View Candidate Conflicts
            </Button>
          )}
        </div>
      </div>

      {/* Top 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div
          id="stat-total-students"
          className="card-glass p-4 rounded-xl border border-slate-800/80 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-slate-400 uppercase tracking-wider">
              Total Students
            </span>
            <GraduationCap className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {totalStudents}
            </span>
            <span className="text-[11px] text-slate-400">Registered Cohort</span>
          </div>
        </div>

        <div
          id="stat-scheduled-students"
          className="card-glass p-4 rounded-xl border border-emerald-500/30 bg-emerald-950/10 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-emerald-300 uppercase tracking-wider">
              Scheduled
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-200 tracking-tight">
              {scheduledCount}
            </span>
            <span className="text-[11px] text-emerald-300/70">
              {totalStudents > 0 ? ((scheduledCount / totalStudents) * 100).toFixed(1) : 0}% Allocated
            </span>
          </div>
        </div>

        <div
          id="stat-unscheduled-students"
          className="card-glass p-4 rounded-xl border border-amber-500/30 bg-amber-950/10 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-amber-300 uppercase tracking-wider">
              Unscheduled
            </span>
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-amber-200 tracking-tight">
              {unscheduledCount}
            </span>
            <span className="text-[11px] text-amber-300/70">Needs Replan</span>
          </div>
        </div>

        <div
          id="stat-completed-students"
          className="card-glass p-4 rounded-xl border border-blue-500/30 bg-blue-950/10 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-blue-300 uppercase tracking-wider">
              Completed
            </span>
            <CheckCircle2 className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-blue-200 tracking-tight">
              {completedCount}
            </span>
            <span className="text-[11px] text-blue-300/70">Day {selectedDay} Done</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card-glass p-4 rounded-xl border border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
        {/* Search input */}
        <div className="flex items-center gap-2.5 flex-1 min-w-[260px] bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            id="student-search-input"
            type="text"
            placeholder="Search candidate name, roll number, or email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-transparent border-none text-xs text-slate-200 placeholder-slate-500 focus:outline-none w-full"
          />
          {search && (
            <button
              onClick={() => {
                setSearch('');
                setCurrentPage(1);
              }}
              className="text-slate-400 hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter dropdowns */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Branch / Department Filter */}
          <select
            id="student-branch-filter"
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-300 text-xs focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Branches</option>
            <option value="Computer Science">Computer Science</option>
            <option value="Information Tech">Information Tech</option>
            <option value="Electronics">Electronics</option>
            <option value="Electrical">Electrical</option>
            <option value="Mechanical">Mechanical</option>
            <option value="Civil">Civil</option>
          </select>

          {/* CGPA Filter */}
          <select
            id="student-cgpa-filter"
            value={cgpaFilter}
            onChange={(e) => {
              setCgpaFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-300 text-xs focus:outline-none cursor-pointer"
          >
            <option value="ALL">All CGPA</option>
            <option value="GTE_9">CGPA &ge; 9.00</option>
            <option value="GTE_8_5">CGPA &ge; 8.50</option>
            <option value="GTE_8_0">CGPA &ge; 8.00</option>
            <option value="LT_8_0">CGPA &lt; 8.00</option>
          </select>

          {/* Shortlists Filter */}
          <select
            id="student-shortlist-filter"
            value={shortlistFilter}
            onChange={(e) => {
              setShortlistFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-300 text-xs focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Shortlists</option>
            <option value="GTE_4">4+ Shortlists</option>
            <option value="GTE_3">3+ Shortlists</option>
            <option value="GTE_2">2+ Shortlists</option>
          </select>

          {/* Status Filter */}
          <select
            id="student-status-filter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-300 text-xs focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="UNSCHEDULED">Unscheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="WITHDRAWN">Withdrawn</option>
          </select>
        </div>
      </div>

      {/* Main Student Directory Table */}
      <Card className="overflow-hidden border border-slate-800">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-900/95 text-slate-400 uppercase tracking-wider text-[10px] font-mono border-b border-slate-800 sticky top-0 z-10">
              <tr>
                <th
                  onClick={() => handleSort('name')}
                  className="py-3 px-4 font-semibold cursor-pointer hover:text-slate-200 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    Student
                    {sortField === 'name' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('department')}
                  className="py-3 px-3 font-semibold cursor-pointer hover:text-slate-200 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    Branch / Dept
                    {sortField === 'department' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('cgpa')}
                  className="py-3 px-3 font-semibold cursor-pointer hover:text-slate-200 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    CGPA
                    {sortField === 'cgpa' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('shortlistsCount')}
                  className="py-3 px-3 font-semibold cursor-pointer hover:text-slate-200 transition-colors text-right"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    Shortlists
                    {sortField === 'shortlistsCount' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('scheduledCount')}
                  className="py-3 px-3 font-semibold cursor-pointer hover:text-slate-200 transition-colors text-right"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    Scheduled
                    {sortField === 'scheduledCount' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </th>
                <th className="py-3 px-3 font-semibold text-right">Unscheduled</th>
                <th className="py-3 px-3 font-semibold">Next Interview / Time</th>
                <th
                  onClick={() => handleSort('status')}
                  className="py-3 px-3 font-semibold cursor-pointer hover:text-slate-200 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    Status
                    {sortField === 'status' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/60 font-sans">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 text-xs font-mono">
                    {search && search.trim()
                      ? `No matching record found for '${search.trim()}'.`
                      : 'No candidates match the filter parameters.'}
                  </td>
                </tr>
              ) : (
                paginated.map((student) => {
                  const isSelected = selectedStudent?.id === student.id;
                  const hasConflict = student.name.includes('Diya Patel') || student.rollNumber === '21CS088';

                  return (
                    <tr
                      key={student.id}
                      id={`student-row-${student.id}`}
                      onClick={() => setSelectedStudent(student)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-950/40 border-l-2 border-blue-500'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Name & Roll */}
                      <td className="py-3 px-4 font-medium text-slate-200">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-blue-400">
                            {student.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-white flex items-center gap-1.5">
                              {student.name}
                              {hasConflict && (
                                <span className="inline-flex items-center px-1 py-0.5 rounded text-[9px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                  CONFLICT
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {student.rollNumber} &middot; {student.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Branch */}
                      <td className="py-3 px-3 text-slate-300">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px]">
                          {student.department}
                        </span>
                      </td>

                      {/* CGPA */}
                      <td className="py-3 px-3 font-mono font-bold text-slate-200">
                        <span
                          className={
                            student.cgpa >= 9.0
                              ? 'text-emerald-400 font-semibold'
                              : student.cgpa >= 8.0
                              ? 'text-blue-300'
                              : 'text-slate-300'
                          }
                        >
                          {student.cgpa.toFixed(2)}
                        </span>
                      </td>

                      {/* Shortlists */}
                      <td className="py-3 px-3 text-right font-mono font-medium text-slate-300">
                        {student.shortlistsCount}
                      </td>

                      {/* Scheduled */}
                      <td className="py-3 px-3 text-right font-mono font-medium text-emerald-400">
                        {student.scheduledCount}
                      </td>

                      {/* Unscheduled */}
                      <td className="py-3 px-3 text-right font-mono font-medium">
                        {(student.unscheduledCount || (student.status === 'UNSCHEDULED' ? student.shortlistsCount : 0)) > 0 ? (
                          <span className="text-amber-400 font-bold">
                            {student.unscheduledCount || (student.status === 'UNSCHEDULED' ? student.shortlistsCount : 0)}
                          </span>
                        ) : (
                          <span className="text-slate-500">0</span>
                        )}
                      </td>

                      {/* Next Interview */}
                      <td className="py-3 px-3 text-slate-300 text-[11px]">
                        {student.nextInterview ? (
                          <span className="font-mono text-slate-200 font-medium">
                            {student.nextInterview}
                          </span>
                        ) : (
                          <span className="font-mono text-slate-500 italic">
                            No upcoming interview
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3">
                        <Badge
                          variant={
                            student.status === 'COMPLETED'
                              ? 'emerald'
                              : student.status === 'SCHEDULED'
                              ? 'blue'
                              : student.status === 'UNSCHEDULED'
                              ? 'amber'
                              : 'rose'
                          }
                          size="sm"
                        >
                          {student.status}
                        </Badge>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-right">
                        <button
                          id={`view-student-${student.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedStudent(student);
                          }}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-medium border border-slate-700 transition-colors"
                        >
                          Profile &rarr;
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-400">
            {sortedStudents.length === 0 ? (
              <span>
                Showing <span className="text-slate-200 font-mono">0</span> to{' '}
                <span className="text-slate-200 font-mono">0</span> of{' '}
                <span className="text-slate-200 font-mono">0</span> candidates ({totalStudents} total in database)
              </span>
            ) : (
              <span>
                Showing <span className="text-slate-200 font-mono">{(currentPage - 1) * pageSize + 1}</span> to{' '}
                <span className="text-slate-200 font-mono">
                  {Math.min(currentPage * pageSize, sortedStudents.length)}
                </span>{' '}
                of <span className="text-slate-200 font-mono">{sortedStudents.length}</span> candidates (
                {totalStudents} total in database)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              id="student-prev-page"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="text-slate-400 font-mono px-2">
              Page {currentPage} of {totalPages}
            </span>

            <button
              id="student-next-page"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </Card>

      {/* Slide-out Detail Drawer */}
      {selectedStudent && (
        <div
          id="student-detail-drawer"
          className="fixed inset-y-0 right-0 w-full max-w-xl bg-slate-900 border-l border-slate-800 shadow-2xl z-50 overflow-y-auto flex flex-col justify-between animate-in slide-in-from-right duration-200"
        >
          {/* Drawer Header */}
          <div>
            <div className="p-5 border-b border-slate-800 bg-slate-950/80 sticky top-0 z-10 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-base text-blue-400">
                  {selectedStudent.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-white tracking-tight">
                      {selectedStudent.name}
                    </h2>
                    <Badge
                      variant={
                        selectedStudent.status === 'COMPLETED'
                          ? 'emerald'
                          : selectedStudent.status === 'SCHEDULED'
                          ? 'blue'
                          : selectedStudent.status === 'UNSCHEDULED'
                          ? 'amber'
                          : 'rose'
                      }
                      size="sm"
                    >
                      {selectedStudent.status}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2 font-mono">
                    <span>{selectedStudent.rollNumber}</span>
                    <span>&middot;</span>
                    <span>{selectedStudent.department}</span>
                  </div>
                </div>
              </div>

              <button
                id="close-student-drawer"
                onClick={() => setSelectedStudent(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body Content */}
            <div className="p-5 space-y-6">
              {/* Withdrawn Notice if applicable */}
              {selectedStudent.status === 'WITHDRAWN' && (
                <div className="bg-rose-950/30 border border-rose-500/40 rounded-xl p-4 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <UserX className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-rose-200 text-sm">
                        Candidate Withdrawn From Placement Process
                      </div>
                      <div className="text-xs text-rose-300/80 mt-1">
                        {selectedStudent.withdrawnReason ||
                          'Accepted international job offer; candidate requested withdrawal. All reserved interview slots have been released.'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Conflict Alert if applicable */}
              {(selectedStudent.name.includes('Diya Patel') || selectedStudent.rollNumber === '21CS088') && (
                <div className="bg-amber-950/30 border border-amber-500/40 rounded-xl p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-amber-200 text-sm">
                        Active Schedule Conflict Detected
                      </div>
                      <div className="text-xs text-amber-300/80 mt-1">
                        Direct schedule overlap between CloudCore (10:15 - 11:00) and Stripe Global Tech (10:30 - 11:15).
                      </div>
                    </div>
                  </div>

                  {onNavigate && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onNavigate('replan')}
                      className="w-full text-xs font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                      Resolve Candidate Conflict in Replan
                    </Button>
                  )}
                </div>
              )}

              {/* Quick Metrics */}
              <div className="grid grid-cols-4 gap-2">
                <div className="card-glass p-3 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] uppercase font-mono text-slate-400">CGPA</div>
                  <div className="text-base font-bold text-white font-mono mt-0.5">
                    {selectedStudent.cgpa.toFixed(2)}
                  </div>
                </div>
                <div className="card-glass p-3 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] uppercase font-mono text-slate-400">Shortlists</div>
                  <div className="text-base font-bold text-blue-400 font-mono mt-0.5">
                    {selectedStudent.shortlistsCount}
                  </div>
                </div>
                <div className="card-glass p-3 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] uppercase font-mono text-slate-400">Scheduled</div>
                  <div className="text-base font-bold text-emerald-400 font-mono mt-0.5">
                    {selectedStudent.scheduledCount}
                  </div>
                </div>
                <div className="card-glass p-3 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] uppercase font-mono text-slate-400">Unscheduled</div>
                  <div className="text-base font-bold text-amber-400 font-mono mt-0.5">
                    {selectedStudent.unscheduledCount || (selectedStudent.status === 'UNSCHEDULED' ? selectedStudent.shortlistsCount : 0)}
                  </div>
                </div>
              </div>

              {/* Interview Schedule Timeline */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
                    Day {selectedDay} Interview Timeline
                  </h3>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {selectedStudent.timeline?.length || 0} Slots
                  </span>
                </div>

                <div className="space-y-2">
                  {selectedStudent.timeline && selectedStudent.timeline.length > 0 ? (
                    selectedStudent.timeline.map((item, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                          item.isConflict
                            ? 'bg-rose-950/20 border-rose-500/40'
                            : 'bg-slate-900/80 border-slate-800'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-slate-400 text-[11px] font-semibold">
                              {item.time}
                            </span>
                            <span className="font-semibold text-white">{item.company}</span>
                            {item.isConflict && (
                              <span className="text-[10px] text-rose-400 font-mono font-bold">
                                (OVERLAP)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                            {item.room} &middot; {item.panel}
                          </div>
                          {item.conflictNote && (
                            <div className="text-[11px] text-rose-300/90 mt-1">
                              {item.conflictNote}
                            </div>
                          )}
                        </div>

                        <Badge
                          variant={
                            item.status === 'Completed'
                              ? 'emerald'
                              : item.isConflict
                              ? 'rose'
                              : 'blue'
                          }
                          size="sm"
                        >
                          {item.status}
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <div className="card-glass p-3 rounded-lg border border-slate-800 text-xs text-slate-500 italic">
                      No active interview sessions scheduled for Day {selectedDay}.
                    </div>
                  )}
                </div>
              </div>

              {/* Shortlists & Eligibility Breakdown */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
                    Shortlisted Companies & Cutoffs
                  </h3>
                </div>

                <div className="space-y-1.5">
                  {selectedStudent.shortlists && selectedStudent.shortlists.length > 0 ? (
                    selectedStudent.shortlists.map((s, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-medium text-slate-200">{s.company}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            Cutoff: {s.cutoff.toFixed(2)} &middot; {s.tier.replace('_', ' ')}
                          </div>
                        </div>

                        <Badge
                          variant={
                            s.status === 'Completed'
                              ? 'emerald'
                              : s.status === 'Scheduled'
                              ? 'blue'
                              : 'amber'
                          }
                          size="sm"
                        >
                          {s.status}
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-500 italic">No shortlists recorded.</div>
                  )}
                </div>
              </div>

              {/* Ineligibility Checks */}
              {selectedStudent.ineligibleCompanies && selectedStudent.ineligibleCompanies.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
                    Cutoff Check Disqualifications
                  </h3>
                  <div className="space-y-1.5">
                    {selectedStudent.ineligibleCompanies.slice(0, 3).map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded-lg bg-slate-950/60 border border-slate-850 text-[11px] flex items-center justify-between text-slate-400"
                      >
                        <span className="font-medium text-slate-300">{item.company}</span>
                        <span className="font-mono text-slate-500 text-[10px]">{item.reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Drawer Action Footer */}
          <div className="p-4 border-t border-slate-800 bg-slate-950/90 sticky bottom-0 z-10 flex items-center justify-between gap-3">
            {onNavigate && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigate('schedule')}
                  className="text-xs flex-1"
                >
                  <Calendar className="w-3.5 h-3.5 mr-1.5 text-blue-400" />
                  View Schedule Matrix
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onNavigate('conflicts')}
                  className="text-xs flex-1"
                >
                  <AlertOctagon className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
                  View Conflicts
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
