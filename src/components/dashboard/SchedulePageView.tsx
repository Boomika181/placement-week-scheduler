import { useState, useEffect } from 'react';
import {
  Calendar,
  Search,
  Clock,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Zap,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { InterviewRecord } from '../../data/placementData';

interface SchedulePageViewProps {
  selectedDay: number;
  onSelectDay: (day: number) => void;
  weekId?: string;
  searchQuery?: string;
}

export function SchedulePageView({ selectedDay, onSelectDay, weekId, searchQuery }: SchedulePageViewProps) {
  const [companyFilter, setCompanyFilter] = useState<string>('ALL');
  const [roomFilter, setRoomFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('SCHEDULED');
  const [search, setSearch] = useState<string>(searchQuery || '');

  useEffect(() => {
    if (searchQuery !== undefined) {
      setSearch(searchQuery);
    }
  }, [searchQuery]);

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [generating, setGenerating] = useState<boolean>(false);
  const [generateMessage, setGenerateMessage] = useState<string | null>(null);
  const [apiInterviews, setApiInterviews] = useState<InterviewRecord[]>([]);

  // Action Modals State
  const [completeModalInterview, setCompleteModalInterview] = useState<InterviewRecord | null>(null);
  const [cancelModalInterview, setCancelModalInterview] = useState<InterviewRecord | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('Student Withdrawal');
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const formatTimeSlot = (startTime: string | Date, endTime: string | Date) => {
    const s = typeof startTime === 'string' ? startTime.slice(11, 16) || startTime : startTime.toISOString().slice(11, 16);
    const e = typeof endTime === 'string' ? endTime.slice(11, 16) || endTime : endTime.toISOString().slice(11, 16);
    return `${s} - ${e}`;
  };

  const fetchSchedule = async (day: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const urlParams = new URLSearchParams({
        day: day.toString(),
      });
      if (weekId) urlParams.append('weekId', weekId);

      const res = await fetch(`/api/schedule?${urlParams.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data) && json.data.length > 0) {
          const mapped: InterviewRecord[] = json.data.map((inv: any) => {
            const timeStr = formatTimeSlot(inv.startTime, inv.endTime);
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
          setApiInterviews(mapped);
        } else {
          setApiInterviews([]);
        }
      } else {
        setErrorMsg(`Failed to fetch Day ${day} schedule from PostgreSQL database.`);
        setApiInterviews([]);
      }
    } catch (err) {
      console.error('[SchedulePageView fetch error]:', err);
      setErrorMsg(`Failed to connect to backend server for Day ${day} schedule.`);
      setApiInterviews([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchedule(selectedDay);
  }, [selectedDay, weekId]);

  const handleMarkCompleted = async () => {
    if (!completeModalInterview) return;
    setActionLoading(true);
    setErrorMsg(null);
    setModalError(null);
    try {
      const res = await fetch(`/api/interviews/${completeModalInterview.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'COMPLETED' }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToastMsg(`Interview marked as completed.`);
        setCompleteModalInterview(null);
        await fetchSchedule(selectedDay);
      } else {
        const err = json.error || 'Failed to update interview status.';
        console.error('[Status mutation error]:', err);
        setModalError(err);
      }
    } catch (e: any) {
      console.error('[Status mutation error]:', e);
      setModalError('Failed to update interview status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelInterview = async () => {
    if (!cancelModalInterview) return;
    setActionLoading(true);
    setErrorMsg(null);
    setModalError(null);
    try {
      const res = await fetch(`/api/interviews/${cancelModalInterview.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'CANCELLED', reason: cancelReason }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToastMsg(`Interview cancelled successfully.`);
        setCancelModalInterview(null);
        await fetchSchedule(selectedDay);
      } else {
        const err = json.error || 'Failed to cancel interview.';
        console.error('[Status mutation error]:', err);
        setModalError(err);
      }
    } catch (e: any) {
      console.error('[Status mutation error]:', e);
      setModalError('Failed to cancel interview.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateSchedule = async () => {
    setGenerating(true);
    setGenerateMessage(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/schedule/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekId, seed: 42 }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setGenerateMessage(`Schedule generated successfully: ${json.data.scheduledCount} interviews scheduled.`);
        await fetchSchedule(selectedDay);
      } else {
        setErrorMsg(json.error || 'Failed to generate schedule.');
      }
    } catch (err) {
      setErrorMsg('Error triggering scheduling engine.');
    } finally {
      setGenerating(false);
    }
  };

  // Extract unique companies and rooms dynamically from database interviews
  const companyOptions = Array.from(new Set(apiInterviews.map((i) => i.companyName))).sort();
  const roomOptions = Array.from(new Set(apiInterviews.map((i) => i.roomNumber))).sort();

  const filteredInterviews = apiInterviews.filter((i) => {
    if (companyFilter !== 'ALL' && i.companyName !== companyFilter) return false;
    if (roomFilter !== 'ALL' && i.roomNumber !== roomFilter) return false;
    if (statusFilter !== 'ALL' && i.status !== statusFilter) return false;
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      const matchComp = i.companyName.toLowerCase().includes(q);
      const matchStu = i.studentName.toLowerCase().includes(q) || i.studentRoll.toLowerCase().includes(q);
      const matchRoom = i.roomNumber.toLowerCase().includes(q);
      const matchPanel = i.panelNumber.toLowerCase().includes(q);
      if (!matchComp && !matchStu && !matchRoom && !matchPanel) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="card-glass border-blue-500/20 p-5 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded bg-blue-600/20 text-blue-300 text-xs font-mono font-bold border border-blue-500/30">
              Day {selectedDay} Master Timetable
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-400 border border-emerald-500/30 font-medium">
              PostgreSQL Data
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Placement Week Schedule</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Non-overlapping interview allocations across 20 rooms and 109 company panels.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchSchedule(selectedDay)}
            className="border-slate-700 hover:bg-slate-800 text-slate-200 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Schedule
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleGenerateSchedule}
            disabled={generating}
            className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            <Sparkles className={`w-3.5 h-3.5 mr-1.5 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Running Engine...' : 'Run Scheduler'}
          </Button>
        </div>
      </div>

      {/* Day Navigation Selector Bar */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-900/80 border border-slate-800 rounded-xl">
        {[1, 2, 3, 4].map((day) => (
          <button
            key={day}
            onClick={() => onSelectDay(day)}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium font-mono transition-all ${
              selectedDay === day
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20 font-bold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            Placement Day {day}
          </button>
        ))}
      </div>

      {/* Dynamic Day Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        <Card className="p-3 bg-slate-900/60 border-slate-800">
          <span className="text-[11px] text-slate-400 block">Day {selectedDay} Total</span>
          <span className="text-xl font-bold text-white">{apiInterviews.length}</span>
        </Card>
        <Card className="p-3 bg-slate-900/60 border-slate-800">
          <span className="text-[11px] text-slate-400 block">Scheduled</span>
          <span className="text-xl font-bold text-emerald-400">
            {apiInterviews.filter((i) => i.status === 'SCHEDULED').length}
          </span>
        </Card>
        <Card className="p-3 bg-slate-900/60 border-slate-800">
          <span className="text-[11px] text-slate-400 block">Completed</span>
          <span className="text-xl font-bold text-blue-400">
            {apiInterviews.filter((i) => i.status === 'COMPLETED').length}
          </span>
        </Card>
        <Card className="p-3 bg-slate-900/60 border-slate-800">
          <span className="text-[11px] text-slate-400 block">Cancelled</span>
          <span className="text-xl font-bold text-rose-400">
            {apiInterviews.filter((i) => i.status === 'CANCELLED').length}
          </span>
        </Card>
      </div>

      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center justify-between text-xs animate-in fade-in">
          <div className="flex items-center gap-2 font-mono">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button onClick={() => setToastMsg(null)} className="text-emerald-400 hover:text-emerald-200 font-bold ml-4">
            ✕
          </button>
        </div>
      )}

      {generateMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center gap-3 text-xs">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{generateMessage}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span className="text-sm font-medium">{errorMsg}</span>
          </div>
          <Button size="sm" variant="outline" onClick={() => fetchSchedule(selectedDay)} className="border-rose-500/40 text-rose-300 text-xs">
            Retry Connection
          </Button>
        </div>
      )}

      {/* Filters Toolbar */}
      <Card className="p-4 bg-slate-900/60 border-slate-800 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search candidate, roll no, or company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          className="bg-slate-950 border border-slate-800 text-xs text-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-500"
        >
          <option value="ALL">All Companies ({companyOptions.length})</option>
          {companyOptions.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={roomFilter}
          onChange={(e) => setRoomFilter(e.target.value)}
          className="bg-slate-950 border border-slate-800 text-xs text-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-500"
        >
          <option value="ALL">All Rooms ({roomOptions.length})</option>
          {roomOptions.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-950 border border-slate-800 text-xs text-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-500"
        >
          <option value="ALL">All Statuses</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </Card>

      {/* Main Schedule List */}
      <Card className="p-0 overflow-hidden bg-slate-900/60 border-slate-800">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2 font-mono">
            <RefreshCw className="w-4 h-4 animate-spin text-blue-400" />
            Loading Day {selectedDay} schedule from PostgreSQL database...
          </div>
        ) : filteredInterviews.length > 0 ? (
          <div className="divide-y divide-slate-800/60">
            {filteredInterviews.map((inv) => (
              <div
                key={inv.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-center shrink-0 font-mono">
                    <span className="text-xs font-bold text-white block">{inv.time}</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">{inv.companyName}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-950 text-blue-300 border border-blue-500/30 font-semibold">
                        {inv.tier}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2 font-mono">
                      <span>{inv.studentName} ({inv.studentRoll})</span>
                      <span>·</span>
                      <span className="text-slate-400">{inv.studentDept}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 font-mono text-xs">
                  <span className="px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300">
                    {inv.roomNumber}
                  </span>
                  <span className="px-2.5 py-1 rounded bg-purple-950/60 border border-purple-500/30 text-purple-300">
                    {inv.panelNumber}
                  </span>
                  <span className={`px-2.5 py-1 rounded border ${inv.status === 'CANCELLED' ? 'bg-rose-950/60 text-rose-300 border-rose-500/30' : inv.status === 'COMPLETED' ? 'bg-blue-950/60 text-blue-300 border-blue-500/30' : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'}`}>
                    {inv.status}
                  </span>

                  {inv.status === 'SCHEDULED' && (
                    <div className="flex items-center gap-1.5 ml-1.5 font-sans">
                      <button
                        onClick={() => setCompleteModalInterview(inv)}
                        className="px-2.5 py-1 rounded bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 hover:text-emerald-200 text-[11px] font-semibold transition-colors flex items-center gap-1"
                        title="Mark Completed"
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        Complete
                      </button>
                      <button
                        onClick={() => {
                          setCancelModalInterview(inv);
                          setCancelReason('Student Withdrawal');
                        }}
                        className="px-2.5 py-1 rounded bg-rose-950 hover:bg-rose-900 border border-rose-500/40 text-rose-300 hover:text-rose-200 text-[11px] font-semibold transition-colors flex items-center gap-1"
                        title="Cancel Interview"
                      >
                        <AlertTriangle className="w-3 h-3 text-rose-400" />
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center text-slate-400 text-xs space-y-3">
            <p>
              {search && search.trim()
                ? `No matching record found for '${search.trim()}'.`
                : statusFilter === 'COMPLETED'
                ? `No completed interviews found for Day ${selectedDay}.`
                : statusFilter === 'CANCELLED'
                ? `No cancelled interviews found for Day ${selectedDay}.`
                : statusFilter === 'SCHEDULED'
                ? `No scheduled interviews found for Day ${selectedDay}.`
                : `No interviews found for Day ${selectedDay}.`}
            </p>
            {!search && statusFilter !== 'COMPLETED' && statusFilter !== 'CANCELLED' && (
              <Button size="sm" variant="outline" onClick={handleGenerateSchedule} className="border-blue-500/40 text-blue-300">
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                Generate Schedule for Placement Week
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* Mark Completed Confirmation Modal */}
      {completeModalInterview && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-500/40 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Mark Interview as Completed</h3>
                <p className="text-xs text-slate-400">Confirm operational completion for this candidate.</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500">Candidate:</span>
                <span className="text-white font-bold">{completeModalInterview.studentName} ({completeModalInterview.studentRoll})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Company:</span>
                <span className="text-blue-400 font-bold">{completeModalInterview.companyName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Scheduled Slot:</span>
                <span className="text-slate-300 font-bold">{completeModalInterview.time} (Day {selectedDay})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Venue & Panel:</span>
                <span className="text-purple-300 font-bold">{completeModalInterview.roomNumber} · {completeModalInterview.panelNumber}</span>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              This action will lock status to <span className="text-emerald-400 font-mono font-semibold">COMPLETED</span> and record an operational audit entry. Original time slot and venue remain preserved.
            </p>

            {modalError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono">
                {modalError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCompleteModalInterview(null)}
                disabled={actionLoading}
                className="border-slate-700 text-slate-300"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleMarkCompleted}
                disabled={actionLoading}
                className="bg-emerald-600 hover:bg-emerald-500 text-white border-0"
              >
                {actionLoading ? 'Saving...' : 'Confirm Mark Completed'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Interview Confirmation Modal */}
      {cancelModalInterview && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-950 border border-rose-500/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Cancel Interview</h3>
                <p className="text-xs text-slate-400">Specify operational reason for cancellation.</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500">Candidate:</span>
                <span className="text-white font-bold">{cancelModalInterview.studentName} ({cancelModalInterview.studentRoll})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Company:</span>
                <span className="text-blue-400 font-bold">{cancelModalInterview.companyName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Scheduled Slot:</span>
                <span className="text-slate-300 font-bold">{cancelModalInterview.time} (Day {selectedDay})</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">Cancellation Reason *</label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-rose-500 font-sans"
              >
                <option value="Student Withdrawal">Student Withdrawal</option>
                <option value="Company Cancellation">Company Cancellation</option>
                <option value="Panel Unavailable">Panel Unavailable</option>
                <option value="Room Unavailable">Room Unavailable</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {modalError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono">
                {modalError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCancelModalInterview(null)}
                disabled={actionLoading}
                className="border-slate-700 text-slate-300"
              >
                Back
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleCancelInterview}
                disabled={actionLoading}
                className="bg-rose-600 hover:bg-rose-500 text-white border-0"
              >
                {actionLoading ? 'Cancelling...' : 'Confirm Cancel Interview'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
