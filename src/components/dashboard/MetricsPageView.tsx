import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  DoorOpen,
  Users,
  Clock,
  Info,
  RefreshCw,
  Database,
  Calendar,
  Layers,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { DashboardTab } from '../layout/Sidebar';

interface MetricsPageViewProps {
  onNavigate?: (tab: DashboardTab, options?: any) => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  weekId?: string;
}

interface MetricsData {
  totalRequiredInterviews: number;
  scheduledInterviews: number;
  unscheduledInterviews: number;
  schedulingSuccessRate: number;
  overallRoomUtilization: number;
  overallPanelUtilization: number;
  averageStudentWaitingTimeMinutes: number;
  replanChurnPercentage: number;
  hasReplanBeenExecuted: boolean;
  activeConflictsCount: number;
  resolvedConflictsCount: number;
  unscheduledReasonBreakdown: Record<string, number>;
  conflictsByType: {
    studentConflicts: number;
    roomConflicts: number;
    panelConflicts: number;
    otherConflicts: number;
  };
  interviewsByDay: Record<number, number>;
}

function formatPercent(val?: number): string {
  if (val === undefined || val === null || isNaN(val)) return '0.00%';
  const num = val > 1 ? val : val * 100;
  return `${num.toFixed(2)}%`;
}

function formatMinutes(val?: number): string {
  if (val === undefined || val === null || isNaN(val)) return '0.00 min';
  return `${val.toFixed(2)} min`;
}

export function MetricsPageView({ onNavigate, selectedDay, onSelectDay, weekId }: MetricsPageViewProps) {
  const [loading, setLoading] = useState<boolean>(true);
  const [dbSource, setDbSource] = useState<'database' | 'error'>('database');
  const [metrics, setMetrics] = useState<MetricsData>({
    totalRequiredInterviews: 0,
    scheduledInterviews: 0,
    unscheduledInterviews: 0,
    schedulingSuccessRate: 0,
    overallRoomUtilization: 0,
    overallPanelUtilization: 0,
    averageStudentWaitingTimeMinutes: 0,
    replanChurnPercentage: 0,
    hasReplanBeenExecuted: false,
    activeConflictsCount: 0,
    resolvedConflictsCount: 0,
    unscheduledReasonBreakdown: {},
    conflictsByType: {
      studentConflicts: 0,
      roomConflicts: 0,
      panelConflicts: 0,
      otherConflicts: 0,
    },
    interviewsByDay: { 1: 0, 2: 0, 3: 0, 4: 0 },
  });

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const urlParams = new URLSearchParams();
      if (weekId) urlParams.append('weekId', weekId);

      const res = await fetch(`/api/metrics?${urlParams.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setDbSource('database');
        if (json.data) {
          setMetrics({
            totalRequiredInterviews: json.data.totalRequiredInterviews || json.data.totalShortlistedSlots || 0,
            scheduledInterviews: json.data.scheduledInterviews || json.data.totalScheduledInterviews || 0,
            unscheduledInterviews: json.data.unscheduledInterviews || json.data.totalUnscheduledInterviews || 0,
            schedulingSuccessRate: json.data.schedulingSuccessRate || json.data.schedulingFulfillmentRate || 0,
            overallRoomUtilization: json.data.overallRoomUtilization || json.data.roomUtilizationRate || 0,
            overallPanelUtilization: json.data.overallPanelUtilization || json.data.panelUtilizationRate || 0,
            averageStudentWaitingTimeMinutes: json.data.averageStudentWaitingTimeMinutes || json.data.averageInterviewsPerStudent || 0,
            replanChurnPercentage: json.data.replanChurnPercentage || 0,
            hasReplanBeenExecuted: json.data.hasReplanBeenExecuted || false,
            activeConflictsCount: json.data.activeConflictsCount || json.data.studentConflictRate || 0,
            resolvedConflictsCount: json.data.resolvedConflictsCount || 0,
            unscheduledReasonBreakdown: json.data.unscheduledReasonBreakdown || {},
            conflictsByType: json.data.conflictsByType || {
              studentConflicts: 0,
              roomConflicts: 0,
              panelConflicts: 0,
              otherConflicts: 0,
            },
            interviewsByDay: json.data.interviewsByDay || { 1: 0, 2: 0, 3: 0, 4: 0 },
          });
        }
      } else {
        setDbSource('error');
      }
    } catch (err) {
      console.error('[Metrics API fetch error]:', err);
      setDbSource('error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, [weekId]);

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header & Day Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-mono bg-blue-950/60 text-blue-300 border border-blue-800/60">
              Placement Week Scope &middot; Day {selectedDay} of 4
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-mono bg-emerald-950/80 text-emerald-300 border border-emerald-500/30">
              <Database className="w-3 h-3 text-emerald-400" />
              POSTGRESQL CALCULATED
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-blue-400" />
            Scheduling Metrics & Performance Audit
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Empirical scheduling success, resource utilization rates, student waiting time, and replan churn.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={fetchMetrics} className="text-xs">
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Metrics
          </Button>

          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-blue-600/10 border border-blue-500/20 text-blue-300 font-mono text-xs font-bold">
            <Calendar className="w-3.5 h-3.5" />
            ACTIVE DAY: {selectedDay}
          </div>
        </div>
      </div>

      {/* 2. Core Operational Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* A. Scheduling Success */}
        <Card className="p-4 space-y-2 border-emerald-500/30 bg-emerald-950/10">
          <div className="flex items-center justify-between text-xs text-emerald-400">
            <span className="font-semibold uppercase tracking-wider">A. Scheduling Success</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">{formatPercent(metrics.schedulingSuccessRate)}</div>
          <div className="text-xs text-emerald-300 font-medium">
            Scheduled: {metrics.scheduledInterviews} / {metrics.totalRequiredInterviews}
          </div>
          <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/80 flex items-start gap-1">
            <Info className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
            <span>Percentage of required interviews that received a valid schedule.</span>
          </div>
        </Card>

        {/* D. Room Utilization */}
        <Card className="p-4 space-y-2 border-purple-500/30 bg-purple-950/10">
          <div className="flex items-center justify-between text-xs text-purple-400">
            <span className="font-semibold uppercase tracking-wider">D. Room Utilization</span>
            <DoorOpen className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">{formatPercent(metrics.overallRoomUtilization)}</div>
          <div className="text-xs text-purple-300 font-medium">Occupied room time vs available room capacity</div>
          <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/80 flex items-start gap-1">
            <Info className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
            <span>Percentage of available venue room time occupied by scheduled interviews.</span>
          </div>
        </Card>

        {/* E. Panel Utilization */}
        <Card className="p-4 space-y-2 border-cyan-500/30 bg-cyan-950/10">
          <div className="flex items-center justify-between text-xs text-cyan-400">
            <span className="font-semibold uppercase tracking-wider">E. Panel Utilization</span>
            <Users className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">{formatPercent(metrics.overallPanelUtilization)}</div>
          <div className="text-xs text-cyan-300 font-medium">Active interviewer panel operating load</div>
          <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/80 flex items-start gap-1">
            <Info className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
            <span>Percentage of available panel operating time occupied by scheduled interviews.</span>
          </div>
        </Card>

        {/* F. Average Student Waiting Time */}
        <Card className="p-4 space-y-2 border-blue-500/30 bg-blue-950/10">
          <div className="flex items-center justify-between text-xs text-blue-400">
            <span className="font-semibold uppercase tracking-wider">F. Avg Student Waiting Time</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">
            {formatMinutes(metrics.averageStudentWaitingTimeMinutes)}
          </div>
          <div className="text-xs text-blue-300 font-medium">Average gap between consecutive interviews</div>
          <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/80 flex items-start gap-1">
            <Info className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
            <span>Average gap between a student's consecutive interviews on the same day.</span>
          </div>
        </Card>
      </div>

      {/* 3. Replan Churn & Conflicts Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* G. Replan Churn Card */}
        <Card className="space-y-4 border-slate-800">
          <CardHeader
            title="G. Replan Churn Metric"
            subtitle="Schedule change percentage caused by disruption replanning"
            icon={<RotateCcw className="w-4 h-4 text-purple-400" />}
          />

          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-400 uppercase font-mono block">Replan Churn</span>
              {metrics.hasReplanBeenExecuted ? (
                <div className="text-3xl font-bold text-purple-300 font-mono mt-1">
                  {formatPercent(metrics.replanChurnPercentage)}
                </div>
              ) : (
                <div className="text-lg font-bold text-slate-400 font-mono mt-1">No replans executed</div>
              )}
            </div>
            <div className="text-right text-xs text-slate-300 font-mono">
              <div>Formula:</div>
              <div className="text-purple-300 font-bold">changed interviews / initial scheduled * 100</div>
            </div>
          </div>

          <div className="text-xs text-slate-400 flex items-start gap-1.5 pt-1">
            <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <span>
              Percentage of scheduled interviews changed during replanning. Minimum disruption objective enforces minimal churn.
            </span>
          </div>
        </Card>

        {/* C. Conflicts Breakdown */}
        <Card className="space-y-4 border-slate-800">
          <CardHeader
            title="C. Conflicts Summary"
            subtitle="Active constraint violations vs resolved historical audit records"
            icon={<AlertTriangle className="w-4 h-4 text-rose-400" />}
          />

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
              <span className="text-slate-400 block text-[11px]">Active Conflicts</span>
              <span className="text-2xl font-bold text-rose-400 font-mono">{metrics.activeConflictsCount}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
              <span className="text-slate-400 block text-[11px]">Resolved Conflicts</span>
              <span className="text-2xl font-bold text-emerald-400 font-mono">{metrics.resolvedConflictsCount}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px] font-mono text-center">
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 block">Student Overlaps</span>
              <span className="font-bold text-white">{metrics.conflictsByType.studentConflicts}</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 block">Room Overlaps</span>
              <span className="font-bold text-white">{metrics.conflictsByType.roomConflicts}</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 block">Panel Overlaps</span>
              <span className="font-bold text-white">{metrics.conflictsByType.panelConflicts}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* 4. Unscheduled Reasons Breakdown (Requirement 1 B) */}
      <Card className="space-y-4 border-slate-800">
        <CardHeader
          title="B. Unscheduled Interviews Breakdown"
          subtitle={`Total Unscheduled Requirements: ${metrics.unscheduledInterviews}`}
          icon={<Layers className="w-4 h-4 text-amber-400" />}
        />

        <div className="space-y-2.5 text-xs">
          {Object.entries(metrics.unscheduledReasonBreakdown).map(([reason, count]) => {
            const pct = ((count / Math.max(1, metrics.unscheduledInterviews)) * 100).toFixed(1);
            return (
              <div key={reason} className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5">
                <div className="flex justify-between font-medium">
                  <span className="text-slate-200">{reason}</span>
                  <span className="font-mono text-slate-400">
                    <strong className="text-white">{count}</strong> ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div className="bg-amber-500 h-2 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 5. Placement Day Overview (Requirement 2 & 11) */}
      <Card className="space-y-4 border-slate-800">
        <CardHeader
          title="Daily Distribution across 4 Placement Days"
          subtitle="Scheduled interviews breakdown by day"
          icon={<Calendar className="w-4 h-4 text-blue-400" />}
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
          <div
            onClick={() => onSelectDay(1)}
            className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
              selectedDay === 1 ? 'bg-blue-950/40 border-blue-500/40' : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <span className="text-slate-400 block font-mono">Day 1</span>
            <span className="text-xl font-bold text-white font-mono mt-1 block">
              {metrics.interviewsByDay[1] ?? 0}
            </span>
            <span className="text-[10px] text-emerald-400 font-medium">Scheduled</span>
          </div>

          <div
            onClick={() => onSelectDay(2)}
            className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
              selectedDay === 2 ? 'bg-blue-950/40 border-blue-500/40' : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <span className="text-slate-400 block font-mono">Day 2</span>
            <span className="text-xl font-bold text-white font-mono mt-1 block">
              {metrics.interviewsByDay[2] ?? 0}
            </span>
            <span className="text-[10px] text-emerald-400 font-medium">Scheduled</span>
          </div>

          <div
            onClick={() => onSelectDay(3)}
            className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
              selectedDay === 3 ? 'bg-blue-950/40 border-blue-500/40' : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <span className="text-slate-400 block font-mono">Day 3</span>
            <span className="text-xl font-bold text-white font-mono mt-1 block">
              {metrics.interviewsByDay[3] ?? 0}
            </span>
            <span className="text-[10px] text-emerald-400 font-medium">Scheduled</span>
          </div>

          <div
            onClick={() => onSelectDay(4)}
            className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
              selectedDay === 4 ? 'bg-blue-950/40 border-blue-500/40' : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <span className="text-slate-400 block font-mono">Day 4</span>
            <span className="text-xl font-bold text-white font-mono mt-1 block">
              {metrics.interviewsByDay[4] ?? 0}
            </span>
            <span className="text-[10px] text-emerald-400 font-medium">Scheduled</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
