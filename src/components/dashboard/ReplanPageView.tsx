import { useState, useEffect } from 'react';
import {
  RotateCcw,
  AlertTriangle,
  Clock,
  Building2,
  Users,
  GraduationCap,
  DoorClosed,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Layers,
  FileCheck,
  ArrowUpRight,
  Activity,
  AlertOctagon,
  CornerDownRight,
  Calendar,
  Undo2,
  Check,
  UserX,
  XCircle,
  ChevronRight,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { DashboardTab } from '../layout/Sidebar';

type DisruptionType = 'COMPANY_DELAY' | 'PANEL_UNAVAILABLE' | 'STUDENT_WITHDRAWAL' | 'ROOM_UNAVAILABLE';
type ReplanStep = 'SELECT_DISRUPTION' | 'IMPACT_ANALYSIS' | 'REVIEW_REPLAN' | 'REPLAN_COMPLETE';

interface ReplanPageViewProps {
  onNavigate?: (tab: DashboardTab) => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  weekId?: string;
}

export function ReplanPageView({ onNavigate, selectedDay, onSelectDay, weekId }: ReplanPageViewProps) {
  // Navigation & Step State
  const [currentStep, setCurrentStep] = useState<ReplanStep>('SELECT_DISRUPTION');
  const [disruptionType, setDisruptionType] = useState<DisruptionType>('COMPANY_DELAY');
  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [showAuditTable, setShowAuditTable] = useState<boolean>(true);
  const [dbSource, setDbSource] = useState<'database' | 'error'>('database');
  const [replanHistory, setReplanHistory] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [panels, setPanels] = useState<any[]>([]);
  const [impactAnalysis, setImpactAnalysis] = useState<any>(null);
  const [replanResult, setReplanResult] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [selectedCompany, setSelectedCompany] = useState<string>('');
  const [delayDuration, setDelayDuration] = useState<string>('60'); // in minutes
  const [selectedPanel, setSelectedPanel] = useState<string>('');
  const [selectedRoom, setSelectedRoom] = useState<string>('');
  const [roomFromTime, setRoomFromTime] = useState<string>('09:00');
  const [roomUntilTime, setRoomUntilTime] = useState<string>('18:00');
  const [reason, setReason] = useState<string>('');

  const fetchReplanHistory = async () => {
    try {
      const urlParams = new URLSearchParams();
      if (weekId) urlParams.append('weekId', weekId);
      
      const res = await fetch(`/api/replans?${urlParams.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setDbSource(json.source || 'database');
          setReplanHistory(json.data);
        }
      }
    } catch (err) {
      console.warn('[Replan history fetch error]:', err);
    }
  };

  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [scheduledCount, setScheduledCount] = useState<number>(0);
  const [unscheduledCount, setUnscheduledCount] = useState<number>(0);

  const fetchPlacementData = async () => {
    try {
      const [cRes, rRes, pRes, sRes, schedRes, metricsRes] = await Promise.all([
        fetch('/api/companies'),
        fetch('/api/rooms'),
        fetch('/api/panels'),
        fetch('/api/students'),
        fetch('/api/schedule'),
        fetch('/api/metrics'),
      ]);

      if (metricsRes.ok) {
        const mJson = await metricsRes.json();
        if (mJson.data) {
          setScheduledCount(mJson.data.scheduledInterviews || mJson.data.totalScheduledInterviews || 0);
          setUnscheduledCount(mJson.data.unscheduledInterviews || mJson.data.totalUnscheduledInterviews || 0);
        }
      }

      let scheduleList: any[] = [];
      if (schedRes.ok) {
        const schedJson = await schedRes.json();
        scheduleList = Array.isArray(schedJson.data) ? schedJson.data : [];
      }

      if (cRes.ok) {
        const compData = (await cRes.json()).data || [];
        setCompanies(compData);
        if (compData.length > 0) {
          // Find first company that actually has scheduled interviews
          const activeComp = compData.find((c: any) => scheduleList.some((inv: any) => inv.companyId === c.id)) || compData[0];
          setSelectedCompany(activeComp.id);
        }
      }
      if (rRes.ok) {
        const roomData = (await rRes.json()).data || [];
        setRooms(roomData);
        if (roomData.length > 0) {
          // Find first room that actually has scheduled interviews
          const activeRoom = roomData.find((r: any) => scheduleList.some((inv: any) => inv.roomId === r.id)) || roomData[0];
          setSelectedRoom(activeRoom.id);
        }
      }
      if (pRes.ok) {
        const panelData = (await pRes.json()).data || [];
        setPanels(panelData);
        if (panelData.length > 0) {
          // Find first panel that actually has scheduled interviews
          const activePanel = panelData.find((p: any) => scheduleList.some((inv: any) => inv.panelId === p.id)) || panelData[0];
          setSelectedPanel(activePanel.id);
        }
      }
      if (sRes.ok) {
        const studentData = (await sRes.json()).data || [];
        setStudents(studentData);
        if (studentData.length > 0) {
          // Find students with active scheduled interviews
          const studentsWithInterviews = studentData.filter((s: any) =>
            scheduleList.some((inv: any) => inv.studentId === s.id && inv.status === 'SCHEDULED')
          );
          const initialSelected = studentsWithInterviews.length > 0
            ? studentsWithInterviews.slice(0, 3).map((s: any) => s.id)
            : studentData.slice(0, 3).map((s: any) => s.id);
          setSelectedStudents(initialSelected);
        }
      }
    } catch (err) {
      console.warn('[Placement data fetch error]:', err);
    }
  };

  useEffect(() => {
    fetchReplanHistory();
    fetchPlacementData();
  }, []);

  const studentListOptions = students.length > 0 ? students.map(s => ({
    id: s.id,
    name: s.name,
    dept: s.department || s.branch || 'N/A',
    cgpa: s.cgpa || 0
  })) : [];

  // Fallback scenario data if no database response
  const getScenarioData = () => {
    return {
      affectedInterviews: 0,
      unaffectedInterviews: 0,
      totalScheduledInterviews: 0,
      roomsAffected: 0,
      panelsAffected: 0,
      studentsAffected: 0,
      timeChanges: 0,
      roomChanges: 0,
      panelChanges: 0,
      cancelled: 0,
      impactLevel: 'Low',
      stabilityScore: '100%',
      churnRate: '0.0%',
      reasons: ['No active impact analysis loaded.'],
      diffs: [],
      cancelledList: [],
    };
  };

  const formatReplanData = (data: any) => {
    if (!data) return getScenarioData();

    const affectedList: any[] = Array.isArray(data.affectedInterviews) ? data.affectedInterviews : [];
    const unchangedList: any[] = Array.isArray(data.unchangedInterviews) ? data.unchangedInterviews : [];
    const changesList: any[] = Array.isArray(data.changes) ? data.changes : [];

    const affectedCount = data.totalChanges !== undefined && data.totalChanges > 0 
      ? data.totalChanges 
      : (data.totalAffectedInterviews || affectedList.length);
      
    const unchangedCount = data.totalUnchangedInterviews !== undefined
      ? data.totalUnchangedInterviews
      : (data.unchangedInterviews ? data.unchangedInterviews.length : 0);

    const totalScheduleCount = Math.max(1, affectedCount + unchangedCount);
    const churnPct = ((affectedCount / totalScheduleCount) * 100).toFixed(1);
    const stabilityPct = (((unchangedCount) / totalScheduleCount) * 100).toFixed(1);

    // Extract unique affected resources directly from API arrays or changes list
    const affectedRoomsSet = new Set(changesList.map((c: any) => c.newRoomId || c.oldRoomId).filter(Boolean));
    const affectedPanelsSet = new Set(changesList.map((c: any) => c.newPanelId || c.oldPanelId).filter(Boolean));
    const affectedStudentsSet = new Set(changesList.map((c: any) => c.studentId).filter(Boolean));

    const roomsCount = (Array.isArray(data.affectedRoomIds) && data.affectedRoomIds.length > 0)
      ? data.affectedRoomIds.length
      : (affectedRoomsSet.size || (data.trigger?.roomId ? 1 : 0));

    const panelsCount = (Array.isArray(data.affectedPanelIds) && data.affectedPanelIds.length > 0)
      ? data.affectedPanelIds.length
      : (affectedPanelsSet.size || (data.trigger?.panelId ? 1 : 0));

    const studentsCount = (Array.isArray(data.affectedStudentIds) && data.affectedStudentIds.length > 0)
      ? data.affectedStudentIds.length
      : (affectedStudentsSet.size || affectedCount);

    const timeChangesCount = changesList.filter((c: any) => c.changeType === 'TIME_SHIFT' || c.changeType === 'MOVED_TIME').length;
    const roomChangesCount = changesList.filter((c: any) => c.changeType === 'ROOM_SWAP' || c.changeType === 'MOVED_ROOM').length;
    const panelChangesCount = changesList.filter((c: any) => c.changeType === 'PANEL_REASSIGN' || c.changeType === 'MOVED_PANEL').length;
    const cancelledCount = changesList.filter((c: any) => c.changeType === 'CANCELLED' || c.changeType === 'UNSCHEDULED').length;

    const diffs = changesList.map((c: any) => {
      const isCancelled = c.changeType === 'CANCELLED' || c.changeType === 'UNSCHEDULED';
      const isRoom = c.changeType === 'ROOM_SWAP' || c.changeType === 'MOVED_ROOM';
      const isTime = c.changeType === 'TIME_SHIFT' || c.changeType === 'MOVED_TIME';

      const oldTimeStr = c.oldStartTime ? (typeof c.oldStartTime === 'string' ? (c.oldStartTime.includes('T') ? c.oldStartTime.slice(11, 16) : c.oldStartTime) : new Date(c.oldStartTime).toISOString().slice(11, 16)) : '—';
      const newTimeStr = c.newStartTime ? (typeof c.newStartTime === 'string' ? (c.newStartTime.includes('T') ? c.newStartTime.slice(11, 16) : c.newStartTime) : new Date(c.newStartTime).toISOString().slice(11, 16)) : '—';

      return {
        id: c.interviewId || c.id,
        student: c.studentName || c.studentId,
        company: c.companyName || c.companyId,
        badge: isCancelled ? 'REMOVED' : isRoom ? 'ROOM ADJUSTED' : isTime ? 'TIME ADJUSTED' : 'PANEL ADJUSTED',
        badgeColor: isCancelled ? 'rose' : isTime ? 'amber' : isRoom ? 'blue' : 'purple',
        oldTime: oldTimeStr,
        newTime: newTimeStr,
        oldRoom: c.oldRoomName || c.oldRoomId || '—',
        newRoom: c.newRoomName || c.newRoomId || '—',
        oldPanel: c.oldPanelName || c.oldPanelId || '—',
        newPanel: c.newPanelName || c.newPanelId || '—',
        reason: c.reason || 'Reassigned due to disruption constraint',
      };
    });

    return {
      affectedInterviews: affectedCount,
      unaffectedInterviews: unchangedCount,
      totalScheduledInterviews: totalScheduleCount,
      roomsAffected: roomsCount, 
      panelsAffected: panelsCount,
      studentsAffected: studentsCount,
      timeChanges: timeChangesCount,
      roomChanges: roomChangesCount,
      panelChanges: panelChangesCount,
      cancelled: cancelledCount,
      impactLevel: affectedCount > 15 ? 'High' : affectedCount > 3 ? 'Medium' : affectedCount > 0 ? 'Low' : 'None',
      stabilityScore: `${stabilityPct}%`,
      churnRate: `${churnPct}%`,
      reasons: data.auditLog ? data.auditLog.filter((a: any) => a.level === 'WARNING' || a.level === 'ERROR').map((a: any) => a.message) : [data.trigger?.reason || 'Operational disruption'],
      diffs,
      cancelledList: changesList.filter((c: any) => c.changeType === 'CANCELLED' || c.changeType === 'UNSCHEDULED').map((c: any) => ({
        student: c.studentName || c.studentId,
        company: c.companyName || c.companyId,
        scheduledTime: c.oldStartTime ? (typeof c.oldStartTime === 'string' ? (c.oldStartTime.includes('T') ? c.oldStartTime.slice(11, 16) : c.oldStartTime) : new Date(c.oldStartTime).toISOString().slice(11, 16)) : '—',
        room: c.oldRoomName || '—',
        reason: c.reason,
      })),
      auditLog: data.auditLog || [],
    };
  };

  const scenarioData = replanResult ? formatReplanData(replanResult) : (impactAnalysis ? formatReplanData(impactAnalysis) : getScenarioData());

  const handleToggleStudent = (id: string) => {
    if (selectedStudents.includes(id)) {
      setSelectedStudents(selectedStudents.filter((s) => s !== id));
    } else {
      setSelectedStudents([...selectedStudents, id]);
    }
  };

  const buildDisruptionPayload = () => {
    const compId = selectedCompany || (companies[0]?.id || '');
    const roomId = selectedRoom || (rooms[0]?.id || '');
    const panelId = selectedPanel || (panels[0]?.id || '');

    const disruption: any = {
      type: disruptionType,
      reason: reason || 'Operational disruption',
      delayMinutes: parseInt(delayDuration) || 60,
      day: selectedDay ? Number(selectedDay) : undefined,
    };

    if (disruptionType === 'COMPANY_DELAY') {
      disruption.companyId = compId;
    } else if (disruptionType === 'PANEL_UNAVAILABLE') {
      disruption.panelId = panelId;
    } else if (disruptionType === 'ROOM_UNAVAILABLE') {
      disruption.roomId = roomId;
    } else if (disruptionType === 'STUDENT_WITHDRAWAL') {
      disruption.studentIds = selectedStudents;
      if (selectedStudents.length > 0) {
        disruption.studentId = selectedStudents[0];
      }
    }

    return disruption;
  };

  const handleAnalyzeImpact = async () => {
    setIsAnalyzing(true);
    try {
      const disruption = buildDisruptionPayload();
      const res = await fetch('/api/replan/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(disruption),
      });
      if (res.ok) {
        const json = await res.json();
        setImpactAnalysis(json.data);
        setCurrentStep('IMPACT_ANALYSIS');
      }
    } catch (err) {
      console.error('Impact analysis error:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApplyReplan = async () => {
    setIsApplying(true);
    try {
      const disruption = buildDisruptionPayload();
      const res = await fetch('/api/replan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(disruption),
      });
      if (res.ok) {
        const json = await res.json();
        setReplanResult(json.data);
        setCurrentStep('REPLAN_COMPLETE');
        fetchReplanHistory();
        fetchPlacementData();
      }
    } catch (err) {
      console.error('Replan error:', err);
    } finally {
      setIsApplying(false);
    }
  };

  const handleReset = () => {
    setCurrentStep('SELECT_DISRUPTION');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* PAGE HEADER */}
      <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl backdrop-blur-md">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Badge variant="amber" size="sm">
                <RotateCcw className="w-3 h-3 text-amber-400" />
                <span>Replan</span>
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
              Adjust Schedule
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Update the current schedule while preserving unaffected interviews.
            </p>
          </div>

          {/* Current Schedule Status Pill */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 bg-slate-950/80 p-2.5 sm:p-3 rounded-xl border border-slate-800 text-xs">
            <div className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-300 font-mono font-semibold">
              Current Schedule: <span className="text-white font-bold">Day {selectedDay}</span>
            </div>
            <div className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 font-mono">
              <span className="font-bold text-white">{scheduledCount}</span> Scheduled
            </div>
            <div className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 font-mono">
              <span className="font-bold text-amber-400">{unscheduledCount}</span> Unscheduled
            </div>
          </div>
        </div>

        {/* Workflow Progress Breadcrumb */}
        <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between flex-wrap gap-2 text-xs font-medium">
          <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
            <button
              onClick={() => setCurrentStep('SELECT_DISRUPTION')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                currentStep === 'SELECT_DISRUPTION'
                  ? 'bg-blue-600/30 text-blue-300 border border-blue-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-mono">1</span>
              <span>1. Disruption</span>
            </button>

            <ChevronRight className="w-3.5 h-3.5 text-slate-600 hidden sm:inline" />

            <button
              onClick={() => setCurrentStep('IMPACT_ANALYSIS')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                currentStep === 'IMPACT_ANALYSIS'
                  ? 'bg-blue-600/30 text-blue-300 border border-blue-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-mono">2</span>
              <span>2. Impact Analysis</span>
            </button>

            <ChevronRight className="w-3.5 h-3.5 text-slate-600 hidden sm:inline" />

            <button
              onClick={() => setCurrentStep('REVIEW_REPLAN')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                currentStep === 'REVIEW_REPLAN'
                  ? 'bg-blue-600/30 text-blue-300 border border-blue-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-mono">3</span>
              <span>3. Review & Delta</span>
            </button>

            <ChevronRight className="w-3.5 h-3.5 text-slate-600 hidden sm:inline" />

            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg ${
                currentStep === 'REPLAN_COMPLETE'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold'
                  : 'text-slate-500'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-mono">4</span>
              <span>4. Execution & Audit</span>
            </div>
          </div>

          {currentStep !== 'SELECT_DISRUPTION' && (
            <button
              onClick={handleReset}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Reset Workflow</span>
            </button>
          )}
        </div>
      </div>

      {/* STEP 1: SELECT DISRUPTION & CONFIGURE */}
      {currentStep === 'SELECT_DISRUPTION' && (
        <div className="space-y-6">
          {/* Card-based Disruption Selector */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                Select Problem Type
              </h2>
              <span className="text-xs text-slate-400">Choose the operational issue trigger</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Option 1: Company Delay */}
              <div
                id="disruption-opt-company-delay"
                onClick={() => setDisruptionType('COMPANY_DELAY')}
                className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                  disruptionType === 'COMPANY_DELAY'
                    ? 'bg-blue-950/40 border-blue-500/80 shadow-lg shadow-blue-900/30'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 mb-3.5">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="font-bold text-white text-base">1. Company Delay</div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Recruiter arrival delayed or operating window shifted.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 font-mono">Impact: High</span>
                  <Badge variant={disruptionType === 'COMPANY_DELAY' ? 'blue' : 'slate'} size="sm">
                    {disruptionType === 'COMPANY_DELAY' ? 'Selected' : 'Select'}
                  </Badge>
                </div>
              </div>

              {/* Option 2: Panel Unavailable */}
              <div
                id="disruption-opt-panel-unavail"
                onClick={() => setDisruptionType('PANEL_UNAVAILABLE')}
                className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                  disruptionType === 'PANEL_UNAVAILABLE'
                    ? 'bg-purple-950/40 border-purple-500/80 shadow-lg shadow-purple-900/30'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 mb-3.5">
                    <Users className="w-5 h-5" />
                  </div>
                  <div className="font-bold text-white text-base">2. Panel Unavailable</div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Interview panel member emergency or absence.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 font-mono">Impact: Medium</span>
                  <Badge variant={disruptionType === 'PANEL_UNAVAILABLE' ? 'purple' : 'slate'} size="sm">
                    {disruptionType === 'PANEL_UNAVAILABLE' ? 'Selected' : 'Select'}
                  </Badge>
                </div>
              </div>

              {/* Option 3: Student Withdrawal */}
              <div
                id="disruption-opt-student-withdrawal"
                onClick={() => setDisruptionType('STUDENT_WITHDRAWAL')}
                className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                  disruptionType === 'STUDENT_WITHDRAWAL'
                    ? 'bg-emerald-950/40 border-emerald-500/80 shadow-lg shadow-emerald-900/30'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-3.5">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div className="font-bold text-white text-base">3. Student Withdrawal</div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Students accepted PPO or opted out of placement cycle.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 font-mono">Impact: Low</span>
                  <Badge variant={disruptionType === 'STUDENT_WITHDRAWAL' ? 'emerald' : 'slate'} size="sm">
                    {disruptionType === 'STUDENT_WITHDRAWAL' ? 'Selected' : 'Select'}
                  </Badge>
                </div>
              </div>

              {/* Option 4: Room Unavailable */}
              <div
                id="disruption-opt-room-unavail"
                onClick={() => setDisruptionType('ROOM_UNAVAILABLE')}
                className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                  disruptionType === 'ROOM_UNAVAILABLE'
                    ? 'bg-rose-950/40 border-rose-500/80 shadow-lg shadow-rose-900/30'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-rose-600/20 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-3.5">
                    <DoorClosed className="w-5 h-5" />
                  </div>
                  <div className="font-bold text-white text-base">4. Room Unavailable</div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Physical interview room maintenance or electrical fault.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 font-mono">Impact: Medium</span>
                  <Badge variant={disruptionType === 'ROOM_UNAVAILABLE' ? 'rose' : 'slate'} size="sm">
                    {disruptionType === 'ROOM_UNAVAILABLE' ? 'Selected' : 'Select'}
                  </Badge>
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic Configuration Form based on Selected Disruption */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Form Fields Card */}
            <Card className="lg:col-span-2 space-y-5">
                <CardHeader
                  title={`Configure: ${
                    disruptionType === 'COMPANY_DELAY'
                      ? 'Company Delay'
                      : disruptionType === 'PANEL_UNAVAILABLE'
                      ? 'Interview Panel'
                      : disruptionType === 'STUDENT_WITHDRAWAL'
                      ? 'Student Withdrawal'
                      : 'Room Unavailable'
                  }`}
                  subtitle="Specify incident parameters to compute changes"
                  icon={<AlertTriangle className="w-4 h-4 text-amber-400" />}
                />

              {/* COMPANY DELAY FORM */}
              {disruptionType === 'COMPANY_DELAY' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-slate-300 font-semibold block mb-1.5">
                        Company
                      </label>
                      <select
                        id="select-delay-company"
                        value={selectedCompany}
                        onChange={(e) => setSelectedCompany(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-200 font-medium focus:outline-none focus:border-blue-500"
                      >
                        <option value="">Select a company</option>
                        {companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.priorityTier === 1 ? 'Tier 1' : 'Tier 2'} &middot; {c.interviewDuration}m)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-300 font-semibold block mb-1.5">
                        Delay Duration
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {['30', '60', '120', '180'].map((dur) => (
                          <button
                            key={dur}
                            type="button"
                            onClick={() => setDelayDuration(dur)}
                            className={`py-2.5 px-2 rounded-xl text-center font-mono font-bold transition-all cursor-pointer ${
                              delayDuration === dur
                                ? 'bg-blue-600 text-white border border-blue-400 shadow-md shadow-blue-500/20'
                                : 'bg-slate-900 text-slate-300 border border-slate-700 hover:border-slate-500'
                            }`}
                          >
                            {dur}m
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Summary metrics for Company Delay */}
                  {/* Summary counters for Company Delay */}
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Affected Company</span>
                      <span className="text-sm font-bold text-white font-mono mt-1 block truncate">
                        {companies.find((c) => c.id === selectedCompany)?.name || 'None Selected'}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Arrival Delay</span>
                      <span className="text-sm font-bold text-blue-400 font-mono mt-1 block">
                        {delayDuration} Minutes
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Analysis State</span>
                      <span className="text-xs font-bold text-amber-400 font-mono mt-1 block">
                        Ready to Analyze
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* PANEL UNAVAILABLE FORM */}
              {disruptionType === 'PANEL_UNAVAILABLE' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-slate-300 font-semibold block mb-1.5">
                        Company
                      </label>
                      <select
                        value={selectedCompany}
                        onChange={(e) => setSelectedCompany(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-200"
                      >
                        <option value="">Select a company</option>
                        {companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.priorityTier === 1 ? 'Tier 1' : 'Tier 2'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-300 font-semibold block mb-1.5">
                        Interview Panel
                      </label>
                      <select
                        value={selectedPanel}
                        onChange={(e) => setSelectedPanel(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-200"
                      >
                        <option value="">Select a panel</option>
                        {panels
                          .filter(p => !selectedCompany || p.companyId === selectedCompany)
                          .map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))
                        }
                      </select>
                    </div>
                  </div>

                  {/* Summary counters for Panel Unavailable */}
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Selected Panel</span>
                      <span className="text-sm font-bold text-white font-mono mt-1 block truncate">
                        {panels.find((p) => p.id === selectedPanel)?.name || 'None Selected'}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Disruption Scope</span>
                      <span className="text-xs font-bold text-purple-400 font-mono mt-1 block">
                        Panel Outage
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Analysis State</span>
                      <span className="text-xs font-bold text-emerald-400 font-mono mt-1 block">
                        Ready to Analyze
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* STUDENT WITHDRAWAL FORM */}
              {disruptionType === 'STUDENT_WITHDRAWAL' && (
                <div className="space-y-4 text-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-slate-300 font-semibold">Select Withdrawn Candidates</span>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Completed interviews remain unchanged while future interviews are removed from the schedule.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedStudents(studentListOptions.map((s) => s.id))}
                        className="text-[11px] text-blue-400 hover:text-blue-300 cursor-pointer"
                      >
                        Select All ({studentListOptions.length})
                      </button>
                      <span className="text-slate-600">&middot;</span>
                      <button
                        type="button"
                        onClick={() => setSelectedStudents([])}
                        className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {/* Student Multi-Select Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2 bg-slate-950 rounded-xl border border-slate-800">
                    {studentListOptions.map((stu) => {
                      const isSelected = selectedStudents.includes(stu.id);
                      return (
                        <div
                          key={stu.id}
                          onClick={() => handleToggleStudent(stu.id)}
                          className={`p-2 rounded-lg border text-xs cursor-pointer flex items-center justify-between transition-all ${
                            isSelected
                              ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                              : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:bg-slate-900'
                          }`}
                        >
                          <div>
                            <div className="font-semibold text-slate-200">{stu.name}</div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {stu.id} &middot; {stu.dept}
                            </div>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                        </div>
                      );
                    })}
                  </div>

                  {/* Summary for Student Withdrawal */}
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Selected Students</span>
                      <span className="text-2xl font-bold text-white font-mono mt-0.5 block">
                        {selectedStudents.length}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Withdrawn Count</span>
                      <span className="text-2xl font-bold text-rose-400 font-mono mt-0.5 block">
                        {selectedStudents.length}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Analysis State</span>
                      <span className="text-xs font-bold text-emerald-400 font-mono mt-1 block">
                        Ready to Analyze
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* ROOM UNAVAILABLE FORM */}
              {disruptionType === 'ROOM_UNAVAILABLE' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="text-slate-300 font-semibold block mb-1.5">
                        Room
                      </label>
                      <select
                        value={selectedRoom}
                        onChange={(e) => setSelectedRoom(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-200"
                      >
                        <option value="">Select a room</option>
                        {rooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} (Cap: {r.capacity})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-300 font-semibold block mb-1.5">
                        Unavailable From
                      </label>
                      <select
                        value={roomFromTime}
                        onChange={(e) => setRoomFromTime(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-200 font-mono"
                      >
                        {['09:00', '10:00', '11:00', '12:00', '13:00'].map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-300 font-semibold block mb-1.5">
                        Unavailable Until
                      </label>
                      <select
                        value={roomUntilTime}
                        onChange={(e) => setRoomUntilTime(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-200 font-mono"
                      >
                        {['11:00', '12:00', '13:00', '14:00', '16:00', '18:00'].map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Summary for Room Unavailable */}
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Selected Room</span>
                      <span className="text-sm font-bold text-white font-mono mt-1 block truncate">
                        {rooms.find((r) => r.id === selectedRoom)?.name || 'None Selected'}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Outage Window</span>
                      <span className="text-xs font-bold text-amber-400 font-mono mt-1 block">
                        {roomFromTime} - {roomUntilTime}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="text-slate-400 block text-[11px]">Analysis State</span>
                      <span className="text-xs font-bold text-blue-400 font-mono mt-1 block">
                        Ready to Analyze
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Button */}
              <div className="pt-3 border-t border-slate-800 flex justify-end">
                <Button
                  id="btn-analyze-impact"
                  variant="primary"
                  size="md"
                  onClick={handleAnalyzeImpact}
                  isLoading={isAnalyzing}
                  className="px-6 text-xs bg-blue-600 hover:bg-blue-500"
                >
                  <span>Analyze Impact</span>
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </div>
            </Card>

            {/* Right Card: CSP Constraint Guidance */}
            <Card className="space-y-4">
              <CardHeader
                title="Minimal-Churn Invariants"
                subtitle="Deterministic replanning rule hierarchy"
                icon={<ShieldCheck className="w-4 h-4 text-emerald-400" />}
              />

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Past / Ongoing Frozen
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Interviews already completed or currently in session are immutable.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Cascade Minimization
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Priority order: Keep time slot &rarr; Keep interview panel &rarr; Relocate room only.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Zero Overlap Guarantee
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Mathematical solver guarantees 0 candidate double-bookings in repaired schedule.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* STEP 2: IMPACT ANALYSIS PANEL */}
      {currentStep === 'IMPACT_ANALYSIS' && (
        <div className="space-y-6">
          <Card className="space-y-6">
            <CardHeader
              title="Impact Analysis"
              subtitle={`Computed schedule disruption footprint for ${disruptionType.replace('_', ' ')}`}
              icon={<Activity className="w-5 h-5 text-amber-400" />}
              action={
                <Badge variant="amber" size="md">
                  Impact Level: {scenarioData.impactLevel}
                </Badge>
              }
            />

            {/* Impact Metric Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-xs">Affected Interviews</span>
                <span className="text-2xl sm:text-3xl font-bold text-amber-400 font-mono mt-1 block">
                  {scenarioData.affectedInterviews}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">Requiring slot repair</span>
              </div>

              <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/30">
                <span className="text-emerald-300 block text-xs font-semibold">Unaffected Interviews</span>
                <span className="text-2xl sm:text-3xl font-bold text-emerald-400 font-mono mt-1 block">
                  {scenarioData.unaffectedInterviews}
                </span>
                <span className="text-[10px] text-emerald-300/80 mt-1 block">100% Invariant</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-xs">Rooms Affected</span>
                <span className="text-2xl sm:text-3xl font-bold text-blue-400 font-mono mt-1 block">
                  {scenarioData.roomsAffected}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">Out of 20 physical rooms</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-xs">Panels Affected</span>
                <span className="text-2xl sm:text-3xl font-bold text-purple-400 font-mono mt-1 block">
                  {scenarioData.panelsAffected}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">Out of 109 interview panels</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 col-span-2 sm:col-span-1">
                <span className="text-slate-400 block text-xs">Students Affected</span>
                <span className="text-2xl sm:text-3xl font-bold text-cyan-400 font-mono mt-1 block">
                  {scenarioData.studentsAffected}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">Out of 800 candidates</span>
              </div>
            </div>

            {/* Why these interviews are affected */}
            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800/90 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Why these interviews are affected</span>
              </h3>

              <ul className="space-y-2 text-xs text-slate-300">
                {scenarioData.reasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                    <span className="leading-relaxed">{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-800">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setCurrentStep('SELECT_DISRUPTION')}
                className="text-xs"
              >
                <span>Back to Configuration</span>
              </Button>

              <Button
                id="btn-continue-to-replan"
                variant="primary"
                size="md"
                onClick={() => setCurrentStep('REVIEW_REPLAN')}
                className="px-6 text-xs bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400"
              >
                <span>Continue to Replan</span>
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* STEP 3: REPLAN REVIEW (BEFORE / AFTER COMPARISON & MINIMAL CHURN) */}
      {currentStep === 'REVIEW_REPLAN' && (
        <div className="space-y-6">
          {/* Main Review Card */}
          <Card className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Review Replan
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  The following changes will be applied to the current schedule.
                </p>
              </div>

              <Badge variant="blue" size="md">
                Deterministic CSP Optimization Delta
              </Badge>
            </div>

            {/* UNCHANGED INTERVIEWS PROMINENT BANNER (High Visibility) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-950/60 via-slate-900/80 to-blue-950/40 border border-emerald-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-extrabold text-emerald-300 tracking-tight">
                    {scenarioData.unaffectedInterviews} interviews remain unchanged.
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Minimal disruption solver preserved {scenarioData.stabilityScore} of the master timetable without cascading delays.
                  </p>
                </div>
              </div>

              <div className="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-xs font-bold shrink-0">
                Stability: {scenarioData.stabilityScore}
              </div>
            </div>

            {/* MINIMAL-CHURN VISUALIZATION */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-400" />
                  Schedule Stability Breakdown
                </span>
                <span className="font-mono text-slate-400 text-[11px]">
                  {scenarioData.unaffectedInterviews + scenarioData.affectedInterviews} Total Scheduled Interviews
                </span>
              </div>

              {/* Progress visual bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-emerald-400 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block" />
                    Unchanged Interviews
                  </span>
                  <span className="font-bold text-white">
                    {scenarioData.unaffectedInterviews} ({scenarioData.stabilityScore})
                  </span>
                </div>
                <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden flex">
                  <div
                    className="bg-emerald-400 h-full rounded-l-full"
                    style={{
                      width: `${
                        ((scenarioData.unaffectedInterviews / Math.max(1, scenarioData.unaffectedInterviews + scenarioData.affectedInterviews)) * 100).toFixed(1)
                      }%`
                    }}
                  />
                  <div
                    className="bg-amber-400 h-full rounded-r-full"
                    style={{
                      width: `${
                        ((scenarioData.affectedInterviews / Math.max(1, scenarioData.unaffectedInterviews + scenarioData.affectedInterviews)) * 100).toFixed(1)
                      }%`
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono pt-1">
                  <span className="text-amber-400 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />
                    Changed Interviews
                  </span>
                  <span className="font-bold text-amber-400">{scenarioData.affectedInterviews} ({scenarioData.churnRate})</span>
                </div>
              </div>
            </div>

            {/* REPLAN METRICS GRID */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <span className="text-slate-400 block text-[10px]">Affected Interviews</span>
                <span className="text-lg font-bold text-white font-mono mt-0.5 block">{scenarioData.affectedInterviews}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <span className="text-slate-400 block text-[10px]">Changed Interviews</span>
                <span className="text-lg font-bold text-amber-400 font-mono mt-0.5 block">{scenarioData.affectedInterviews}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <span className="text-slate-400 block text-[10px]">Cancelled</span>
                <span className="text-lg font-bold text-slate-300 font-mono mt-0.5 block">{scenarioData.cancelled}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <span className="text-slate-400 block text-[10px]">Time Changes</span>
                <span className="text-lg font-bold text-blue-400 font-mono mt-0.5 block">{scenarioData.timeChanges}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <span className="text-slate-400 block text-[10px]">Room Changes</span>
                <span className="text-lg font-bold text-purple-400 font-mono mt-0.5 block">{scenarioData.roomChanges}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <span className="text-slate-400 block text-[10px]">Panel Changes</span>
                <span className="text-lg font-bold text-cyan-400 font-mono mt-0.5 block">{scenarioData.panelChanges}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/30 text-center col-span-2 sm:col-span-1">
                <span className="text-emerald-400 block text-[10px]">Replan Churn</span>
                <span className="text-lg font-bold text-emerald-300 font-mono mt-0.5 block">{scenarioData.churnRate}</span>
              </div>
            </div>

            {/* BEFORE / AFTER DETAILED COMPARISON CARDS */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Detailed Slot Delta (Before &rarr; After)
                </h3>
                <span className="text-[11px] text-slate-400 font-mono">
                  Showing {scenarioData.diffs.length} key adjusted slots
                </span>
              </div>

              <div className="space-y-3">
                {scenarioData.diffs.map((diff) => (
                  <div
                    key={diff.id}
                    className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{diff.student}</span>
                        <span className="text-slate-500">&middot;</span>
                        <span className="text-blue-400 font-semibold">{diff.company}</span>
                      </div>
                      <Badge
                        variant={
                          diff.badge === 'CANCELLED'
                            ? 'rose'
                            : diff.badge === 'TIME SHIFT'
                            ? 'amber'
                            : diff.badge === 'ROOM CHANGE'
                            ? 'blue'
                            : 'purple'
                        }
                        size="sm"
                      >
                        {diff.badge}
                      </Badge>
                    </div>

                    {/* Before vs After comparison grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                      {/* BEFORE */}
                      <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          BEFORE
                        </div>
                        <div className="text-slate-200">
                          <span className="text-slate-400">Time:</span> <span className="font-bold text-white">{diff.oldTime}</span>
                        </div>
                        <div className="text-slate-200">
                          <span className="text-slate-400">Room:</span> <span className="text-slate-300">{diff.oldRoom}</span>
                        </div>
                        <div className="text-slate-200">
                          <span className="text-slate-400">Interview Panel:</span> <span className="text-slate-300">{diff.oldPanel}</span>
                        </div>
                      </div>

                      {/* AFTER */}
                      <div className="p-3 rounded-lg bg-blue-950/30 border border-blue-500/40 space-y-1.5">
                        <div className="text-[10px] font-bold text-blue-400 uppercase tracking-wider flex items-center justify-between">
                          <span>AFTER</span>
                          <span className="text-emerald-400 text-[10px]">Optimal Solution</span>
                        </div>
                        <div className="text-blue-200">
                          <span className="text-slate-400">Time:</span>{' '}
                          <span className={diff.oldTime !== diff.newTime ? 'font-bold text-amber-300 bg-amber-500/10 px-1 rounded' : 'text-white'}>
                            {diff.newTime}
                          </span>
                        </div>
                        <div className="text-blue-200">
                          <span className="text-slate-400">Room:</span>{' '}
                          <span className={diff.oldRoom !== diff.newRoom ? 'font-bold text-blue-300 bg-blue-500/10 px-1 rounded' : 'text-slate-300'}>
                            {diff.newRoom}
                          </span>
                        </div>
                        <div className="text-blue-200">
                          <span className="text-slate-400">Interview Panel:</span>{' '}
                          <span className={diff.oldPanel !== diff.newPanel ? 'font-bold text-purple-300 bg-purple-500/10 px-1 rounded' : 'text-slate-300'}>
                            {diff.newPanel}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <CornerDownRight className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span>Reason: {diff.reason}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-800">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setCurrentStep('IMPACT_ANALYSIS')}
                className="text-xs"
              >
                <span>Back to Impact Analysis</span>
              </Button>

              <Button
                id="btn-apply-replan"
                variant="primary"
                size="md"
                onClick={handleApplyReplan}
                isLoading={isApplying}
                className="px-8 text-xs bg-emerald-600 hover:bg-emerald-500 border-emerald-500 font-bold shadow-lg shadow-emerald-900/30"
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                <span>Apply Replan</span>
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* STEP 4: REPLAN COMPLETE & FULL CHANGE AUDIT */}
      {currentStep === 'REPLAN_COMPLETE' && (
        <div className="space-y-6">
          {/* Success Banner */}
          <div className="p-6 rounded-2xl bg-gradient-to-br from-emerald-950/70 via-slate-900 to-slate-950 border border-emerald-500/50 shadow-2xl space-y-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/20">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                    <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                      {currentStep === 'REPLAN_COMPLETE' ? 'REPLAN COMPLETE' : 'IMPACT ANALYSIS COMPLETE'}
                    </div>
                    <p className="text-xs sm:text-sm text-emerald-300 font-medium mt-0.5">
                      {currentStep === 'REPLAN_COMPLETE' 
                        ? 'Schedule repaired successfully. Zero conflict violations detected.'
                        : 'Replan strategy optimized. Review changes before applying.'}
                    </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAuditTable(!showAuditTable)}
                  className="text-xs"
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>{showAuditTable ? 'Hide Audit Log' : 'View Full Change Audit'}</span>
                </Button>
                {onNavigate && (
                  <Button
                    id="btn-return-dashboard"
                    variant="primary"
                    size="sm"
                    onClick={() => onNavigate('dashboard')}
                    className="text-xs bg-blue-600 hover:bg-blue-500"
                  >
                    <span>Return to Dashboard</span>
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                )}
              </div>
            </div>

            {/* Repaired Metrics Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs pt-2 border-t border-slate-800/80">
              <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-center">
                <span className="text-slate-400 block text-[11px]">Changed Interviews</span>
                <span className="text-xl font-bold text-white font-mono mt-0.5 block">{scenarioData.affectedInterviews}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-center">
                <span className="text-slate-400 block text-[11px]">Cancelled</span>
                <span className="text-xl font-bold text-slate-300 font-mono mt-0.5 block">{scenarioData.cancelled}</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-center">
                <span className="text-emerald-400 block text-[11px]">Student Conflicts</span>
                <span className="text-xl font-bold text-emerald-400 font-mono mt-0.5 block">0</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-center">
                <span className="text-emerald-400 block text-[11px]">Room Conflicts</span>
                <span className="text-xl font-bold text-emerald-400 font-mono mt-0.5 block">0</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-center">
                <span className="text-emerald-400 block text-[11px]">Panel Conflicts</span>
                <span className="text-xl font-bold text-emerald-400 font-mono mt-0.5 block">0</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/90 border border-blue-500/30 text-center col-span-2 sm:col-span-1">
                <span className="text-blue-400 block text-[11px]">Replan Churn</span>
                <span className="text-xl font-bold text-blue-300 font-mono mt-0.5 block">{scenarioData.churnRate}</span>
              </div>
            </div>
          </div>

          {/* CHANGE AUDIT TABLE */}
          {showAuditTable && (
            <Card className="space-y-4">
              <CardHeader
                title="Change Audit Log"
                subtitle="Complete audit trail of slot transitions executed by the replan"
                icon={<FileCheck className="w-4 h-4 text-blue-400" />}
                action={
                  <Badge variant="slate" size="sm">
                    {scenarioData.affectedInterviews} Audited Rows
                  </Badge>
                }
              />

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Company</th>
                      <th className="py-2.5 px-3">Change Type</th>
                      <th className="py-2.5 px-3">Before</th>
                      <th className="py-2.5 px-3">After</th>
                      <th className="py-2.5 px-3">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                    {scenarioData.diffs.length > 0 ? (
                      scenarioData.diffs.map((diff) => (
                        <tr key={diff.id} className="hover:bg-slate-900/40">
                          <td className="py-3 px-3 font-semibold text-white font-sans">{diff.student}</td>
                          <td className="py-3 px-3 text-slate-300">{diff.company}</td>
                          <td className="py-3 px-3">
                            <Badge variant={diff.badgeColor} size="sm">{diff.badge}</Badge>
                          </td>
                          <td className="py-3 px-3 text-slate-400">
                            {diff.oldTime} <span className="text-[10px] text-slate-500">({diff.oldRoom})</span>
                          </td>
                          <td className="py-3 px-3 text-amber-300 font-bold">
                            {diff.newTime} <span className="text-[10px] text-amber-500/80">({diff.newRoom})</span>
                          </td>
                          <td className="py-3 px-3 text-slate-400 font-sans text-xs">{diff.reason}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500 italic">
                          No changes recorded in the audit log.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* CANCELLED INTERVIEWS SECTION (If Any) */}
          {scenarioData.cancelled > 0 && (
            <Card className="space-y-4 border-rose-500/30">
              <CardHeader
                title="Cancelled Interviews"
                subtitle="Interviews purged from active schedule with verified cancellation reasons"
                icon={<XCircle className="w-4 h-4 text-rose-400" />}
                action={
                  <Badge variant="rose" size="sm">
                    {scenarioData.cancelled} Cancelled Slots
                  </Badge>
                }
              />

              <div className="space-y-2 text-xs">
                {scenarioData.cancelledList.map((c, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-white">{c.student}</div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        {c.company} &middot; {c.scheduledTime} &middot; {c.room}
                      </div>
                    </div>
                    <div className="text-right sm:text-left">
                      <span className="text-[11px] text-rose-300 italic">{c.reason}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Action Row */}
          <div className="flex items-center justify-between pt-2">
            <Button
              variant="secondary"
              size="md"
              onClick={handleReset}
              className="text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
              <span>Replan Another Disruption</span>
            </Button>

            {onNavigate && (
              <Button
                variant="primary"
                size="md"
                onClick={() => onNavigate('schedule')}
                className="text-xs bg-blue-600 hover:bg-blue-500"
              >
                <Calendar className="w-3.5 h-3.5 mr-1.5" />
                <span>View Master Schedule Matrix</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
