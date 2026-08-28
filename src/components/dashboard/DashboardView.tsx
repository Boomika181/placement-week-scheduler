import { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  DoorOpen,
  Users,
  ChevronRight,
  RefreshCw,
  Database,
  ArrowRight,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { DashboardTab } from '../layout/Sidebar';
import { InterviewRecord } from '../../data/placementData';

interface DashboardViewProps {
  onNavigate: (tab: DashboardTab) => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  onOpenReplanWithDisruption?: (type: string) => void;
  weekId?: string;
  onStartNewWeek?: () => Promise<void>;
  searchQuery?: string;
}

interface DashboardApiData {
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
  scheduleFulfillmentRate: number;
  conflictRate: number;
  disruptionImpact: number;
  day: number;
}

export function DashboardView({
  onNavigate,
  selectedDay,
  onSelectDay,
  onOpenReplanWithDisruption,
  weekId,
  onStartNewWeek,
  searchQuery,
}: DashboardViewProps) {
  const [selectedInterview, setSelectedInterview] = useState<InterviewRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [dbStatus, setDbStatus] = useState<'connected' | 'disconnected'>('connected');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [upcomingInterviews, setUpcomingInterviews] = useState<InterviewRecord[]>([]);
  const [isCompletingWeek, setIsCompletingWeek] = useState(false);
  const [weekInfo, setWeekInfo] = useState<{ weekNumber: number; status: string } | null>(null);
  const [dashboardData, setDashboardData] = useState<DashboardApiData | null>(null);

  const fetchDashboardData = async (dayToFetch: number = selectedDay) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const urlParams = new URLSearchParams({
        day: dayToFetch.toString(),
      });
      if (weekId) urlParams.append('weekId', weekId);

      const [dashRes, schedRes, weekRes] = await Promise.all([
        fetch(`/api/dashboard?${urlParams.toString()}`),
        fetch(`/api/schedule?${urlParams.toString()}`),
        fetch(`/api/weeks/active`),
      ]);

      if (dashRes.ok) {
        const json = await dashRes.json();
        if (json.data) {
          setDashboardData(json.data);
          const isDbConnected = json.source === 'database' || json.data?.source === 'database';
          setDbStatus(isDbConnected ? 'connected' : 'disconnected');
        }
      } else {
        setDbStatus('disconnected');
        setErrorMsg('Failed to load live dashboard statistics from database.');
      }

      if (weekRes.ok) {
        const json = await weekRes.json();
        if (json.data) {
          setWeekInfo({
            weekNumber: json.data.weekNumber,
            status: json.data.status,
          });
        }
      }

      if (schedRes.ok) {
        const schedJson = await schedRes.json();
        if (schedJson.data && Array.isArray(schedJson.data)) {
          const mapped: InterviewRecord[] = schedJson.data.slice(0, 10).map((inv: any) => {
            const startStr = typeof inv.startTime === 'string' ? inv.startTime.slice(11, 16) : new Date(inv.startTime).toISOString().slice(11, 16);
            const endStr = typeof inv.endTime === 'string' ? inv.endTime.slice(11, 16) : new Date(inv.endTime).toISOString().slice(11, 16);
            return {
              id: inv.id,
              time: `${startStr} - ${endStr}`,
              startTime: startStr,
              endTime: endStr,
              day: inv.day,
              companyId: inv.companyId,
              companyName: inv.company?.name || inv.companyId,
              tier: inv.company?.priorityTier === 1 ? 'TIER_1' : inv.company?.priorityTier === 2 ? 'TIER_2' : 'TIER_3',
              studentRoll: inv.student?.collegeId || inv.studentId,
              studentName: inv.student?.name || `Student ${inv.studentId}`,
              studentDept: inv.student?.branch || 'Engineering',
              roomNumber: inv.room?.name || `Room ${inv.roomId}`,
              panelNumber: inv.panel?.name || `Panel ${inv.panelId}`,
              status: inv.status || 'SCHEDULED',
            };
          });
          setUpcomingInterviews(mapped);
        } else {
          setUpcomingInterviews([]);
        }
      }
    } catch (err) {
      console.error('[Dashboard API error]:', err);
      setDbStatus('disconnected');
      setErrorMsg('Database connection error. Please verify PostgreSQL is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(selectedDay);
  }, [selectedDay, weekId]);

  if (loading && !dashboardData) {
    return (
      <div className="p-12 text-center text-slate-400 font-mono text-sm space-y-3 bg-slate-900/40 rounded-2xl border border-slate-800">
        <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-400" />
        <p>Loading Day {selectedDay} operational dashboard data from PostgreSQL...</p>
      </div>
    );
  }

  const activeData = dashboardData;

  return (
    <div className="space-y-6">
      {/* 1. Placement Coordinator Operational Header */}
      <div className="card-glass border-blue-500/25 p-6 rounded-2xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 relative z-10">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Badge variant="blue" size="sm">
                Day {selectedDay} of 4
              </Badge>
              {dbStatus === 'connected' ? (
                <Badge variant="emerald" size="sm">
                  PostgreSQL Database Connected
                </Badge>
              ) : (
                <Badge variant="rose" size="sm">
                  Database Connection Offline
                </Badge>
              )}
              <span className="text-[11px] font-mono text-slate-400 bg-slate-900/80 px-2.5 py-0.5 rounded-full border border-slate-800">
                Showing Day {selectedDay} live operations &middot; Placement Week
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Coordinator Operations Control
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              Real-time schedule monitoring, conflict detection, and live disruption management for campus placement week.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchDashboardData(selectedDay)}
              className="border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Status
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => onNavigate('replan')}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-500/20 text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              Open Replan Tool
            </Button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span className="text-sm font-medium">{errorMsg}</span>
          </div>
          <Button size="sm" variant="outline" onClick={() => fetchDashboardData(selectedDay)} className="border-rose-500/40 text-rose-300 text-xs">
            Retry Connection
          </Button>
        </div>
      )}

      {activeData && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <Card className="p-4 bg-slate-900/60 border-slate-800 hover:border-slate-700 transition-all">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Scheduled</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-white font-mono">{activeData.scheduledInterviews}</div>
            <p className="text-[11px] text-slate-400 mt-1 font-mono">Active interview slots &middot; Day {selectedDay}</p>
          </Card>

          <Card className="p-4 bg-slate-900/60 border-slate-800 hover:border-slate-700 transition-all">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Unscheduled</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold text-amber-400 font-mono">{activeData.unscheduledInterviews}</div>
            <p className="text-[11px] text-slate-400 mt-1 font-mono">Shortlist requirements &middot; Day {selectedDay}</p>
          </Card>

          <Card className="p-4 bg-slate-900/60 border-slate-800 hover:border-slate-700 transition-all">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Active Conflicts</span>
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl font-bold text-rose-400 font-mono">{activeData.activeConflicts}</div>
            <p className="text-[11px] text-slate-400 mt-1 font-mono">Hard collisions &middot; Day {selectedDay}</p>
          </Card>

          <Card className="p-4 bg-slate-900/60 border-slate-800 hover:border-slate-700 transition-all">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Available Rooms</span>
              <DoorOpen className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-2xl font-bold text-blue-400 font-mono">{activeData.availableRooms} / {activeData.totalRooms}</div>
            <p className="text-[11px] text-slate-400 mt-1 font-mono">Physical chambers &middot; Day {selectedDay}</p>
          </Card>

          <Card className="p-4 bg-slate-900/60 border-slate-800 hover:border-slate-700 transition-all">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Active Panels</span>
              <Users className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-bold text-purple-400 font-mono">{activeData.activePanels} / {activeData.totalPanels}</div>
            <p className="text-[11px] text-slate-400 mt-1 font-mono">Interview teams &middot; Day {selectedDay}</p>
          </Card>

          <Card className="p-4 bg-slate-900/60 border-slate-800 hover:border-slate-700 transition-all">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Fulfillment Rate</span>
              <Database className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-2xl font-bold text-cyan-400 font-mono">{activeData.scheduleFulfillmentRate}%</div>
            <p className="text-[11px] text-slate-400 mt-1 font-mono">Requirement coverage &middot; Day {selectedDay}</p>
          </Card>
        </div>
      )}

      {/* 3. Operational Quick Actions & Upcoming Interviews */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Disruption Triggers */}
        <Card className="p-5 bg-slate-900/60 border-slate-800 space-y-4">
          <h2 className="text-sm font-semibold text-white tracking-wide uppercase font-mono flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-blue-400" />
            Quick Disruption Actions
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Trigger live scenario disruptions to analyze immediate schedule impact and execute minimum-churn replanning.
          </p>

          <div className="space-y-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenReplanWithDisruption ? onOpenReplanWithDisruption('COMPANY_DELAY') : onNavigate('replan')}
              className="w-full justify-between bg-slate-800/50 hover:bg-amber-950/30 border-slate-700 hover:border-amber-500/40 text-amber-300 text-xs font-medium py-2.5"
            >
              <span>1. Company Recruiter Delay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenReplanWithDisruption ? onOpenReplanWithDisruption('PANEL_UNAVAILABLE') : onNavigate('replan')}
              className="w-full justify-between bg-slate-800/50 hover:bg-purple-950/30 border-slate-700 hover:border-purple-500/40 text-purple-300 text-xs font-medium py-2.5"
            >
              <span>2. Panel Dropout / Unavailable</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenReplanWithDisruption ? onOpenReplanWithDisruption('STUDENT_WITHDRAWAL') : onNavigate('replan')}
              className="w-full justify-between bg-slate-800/50 hover:bg-rose-950/30 border-slate-700 hover:border-rose-500/40 text-rose-300 text-xs font-medium py-2.5"
            >
              <span>3. Student Withdrawal (PPO Opt-Out)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenReplanWithDisruption ? onOpenReplanWithDisruption('ROOM_UNAVAILABLE') : onNavigate('replan')}
              className="w-full justify-between bg-slate-800/50 hover:bg-blue-950/30 border-slate-700 hover:border-blue-500/40 text-blue-300 text-xs font-medium py-2.5"
            >
              <span>4. Physical Room Maintenance Outage</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </Card>

        {/* Live Upcoming Schedule Stream */}
        <Card className="lg:col-span-2 p-5 bg-slate-900/60 border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white tracking-wide uppercase font-mono flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              Live Day {selectedDay} Interview Stream
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate('schedule')}
              className="text-xs text-blue-400 hover:text-blue-300 p-0 h-auto font-medium flex items-center gap-1"
            >
              View Full Timetable <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          {(() => {
            const cleanQuery = searchQuery?.trim().toLowerCase() || '';
            const filtered = cleanQuery
              ? upcomingInterviews.filter(
                  (inv) =>
                    inv.studentName.toLowerCase().includes(cleanQuery) ||
                    inv.studentRoll.toLowerCase().includes(cleanQuery) ||
                    inv.companyName.toLowerCase().includes(cleanQuery) ||
                    inv.roomNumber.toLowerCase().includes(cleanQuery) ||
                    inv.panelNumber.toLowerCase().includes(cleanQuery)
                )
              : upcomingInterviews;

            if (filtered.length > 0) {
              return (
                <div className="divide-y divide-slate-800/60 max-h-[280px] overflow-y-auto pr-1">
                  {filtered.map((inv) => (
                    <div key={inv.id} className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-800/30 px-2 rounded-lg transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-slate-400 w-24 shrink-0 font-medium">{inv.time}</span>
                        <div>
                          <span className="font-semibold text-white">{inv.companyName}</span>
                          <span className="text-slate-400 ml-2">({inv.studentName})</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">{inv.roomNumber}</span>
                        <span className="px-2 py-0.5 rounded bg-blue-950/60 text-blue-300 border border-blue-500/30">{inv.panelNumber}</span>
                      </div>
                    </div>
                  ))}
                </div>
              );
            }

            return (
              <div className="p-8 text-center text-slate-400 text-xs bg-slate-950/40 rounded-xl border border-slate-800">
                {cleanQuery
                  ? `No matching record found for '${searchQuery?.trim()}'.`
                  : `No active interviews scheduled for Day ${selectedDay} yet. Click "Open Replan Tool" or generate schedule to begin.`}
              </div>
            );
          })()}
        </Card>
      </div>
    </div>
  );
}
