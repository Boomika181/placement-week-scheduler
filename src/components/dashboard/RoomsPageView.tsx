import { useState, useMemo, useEffect } from 'react';
import {
  DoorOpen,
  Building,
  CheckCircle2,
  XCircle,
  Search,
  Clock,
  Activity,
  Layers,
  LayoutGrid,
  List,
  AlertTriangle,
  RotateCcw,
  Calendar,
  X,
  Users,
  AlertOctagon,
  Wrench,
  Sparkles,
  RefreshCw,
  Database,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { RoomRecord } from '../../data/placementData';
import { DashboardTab } from '../layout/Sidebar';

interface RoomsPageViewProps {
  onNavigate?: (tab: DashboardTab, options?: any) => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  weekId?: string;
  searchQuery?: string;
}

function parseMinutes(t?: string | Date): number | null {
  if (!t) return null;
  let str = '';
  if (t instanceof Date) {
    str = t.toISOString().slice(11, 16);
  } else if (typeof t === 'string') {
    if (t.includes('T')) {
      str = t.slice(11, 16);
    } else {
      str = t.slice(0, 5);
    }
  } else {
    return null;
  }
  const [h, m] = str.split(':').map(Number);
  return isNaN(h) || isNaN(m) ? null : h * 60 + m;
}

function formatMinutesToTime(m: number): string {
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function RoomsPageView({ onNavigate, selectedDay, onSelectDay, weekId, searchQuery }: RoomsPageViewProps) {
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [dbSource, setDbSource] = useState<'database' | 'error'>('database');
  const [search, setSearch] = useState(searchQuery || '');

  useEffect(() => {
    if (searchQuery !== undefined) {
      setSearch(searchQuery);
    }
  }, [searchQuery]);
  const [buildingFilter, setBuildingFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedRoom, setSelectedRoom] = useState<RoomRecord | null>(null);

  const fetchRooms = async () => {
    setLoading(true);
    try {
      const urlParams = new URLSearchParams({ day: selectedDay.toString() });
      if (weekId) urlParams.append('weekId', weekId);
      
      const res = await fetch(`/api/rooms?${urlParams.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setDbSource('database');
        if (json.data && Array.isArray(json.data)) {
          const mapped: RoomRecord[] = json.data.map((r: any, idx: number) => {
            const isAvailable = r.available ?? r.isAvailable ?? true;
            const rawInterviews = Array.isArray(r.interviews) ? r.interviews : [];
            
            const activeInterviews = rawInterviews
              .filter((i: any) => i.status !== 'CANCELLED')
              .sort((a: any, b: any) => {
                const timeA = typeof a.startTime === 'string' ? a.startTime : (a.startTime ? new Date(a.startTime).toISOString() : '');
                const timeB = typeof b.startTime === 'string' ? b.startTime : (b.startTime ? new Date(b.startTime).toISOString() : '');
                return timeA.localeCompare(timeB);
              });

            const now = new Date();
            const realMinutes = now.getHours() * 60 + now.getMinutes();

            // 1. CURRENT INTERVIEW Selection
            let curr = (realMinutes >= 540 && realMinutes <= 1080)
              ? activeInterviews.find((i: any) => {
                  const startM = parseMinutes(i.startTime);
                  const endM = parseMinutes(i.endTime);
                  if (startM === null || endM === null) return false;
                  return startM <= realMinutes && realMinutes < endM;
                })
              : undefined;

            if (!curr && activeInterviews.length > 0) {
              curr = activeInterviews[0];
            }

            // 2. NEXT INTERVIEW Selection
            let nxt: any = undefined;
            if (curr) {
              const currStartM = parseMinutes(curr.startTime);
              nxt = activeInterviews.find((i: any) => {
                if (i.id === curr.id) return false;
                const startM = parseMinutes(i.startTime);
                if (startM === null) return false;
                return currStartM !== null ? startM > currStartM : true;
              });
            } else if (activeInterviews.length > 1) {
              nxt = activeInterviews[1];
            }

            let status: 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE' = 'AVAILABLE';
            if (!isAvailable) {
              status = 'MAINTENANCE';
            } else if (curr) {
              status = 'OCCUPIED';
            }

            let currentOccupant: string | undefined;
            let currentStudent: string | undefined;
            let currentCompany: string | undefined;
            let currentPanel: string | undefined;
            let currentTime: string | undefined;

            let nextCompany: string | undefined;
            let nextStudent: string | undefined;
            let nextTime: string | undefined;

            let totalMinutes = 0;
            activeInterviews.forEach((i: any) => {
              const startM = parseMinutes(i.startTime);
              const endM = parseMinutes(i.endTime);
              const dur = (endM && startM && endM > startM) ? (endM - startM) : (i.duration || 30);
              totalMinutes += dur;
            });

            const utilization = !isAvailable 
              ? 0 
              : Math.min(100, Math.round((totalMinutes / 540) * 100));

            if (curr) {
              const studentName = curr.student?.name || curr.studentName || (typeof curr.student === 'string' ? curr.student : '');
              const compName = curr.company?.name || curr.companyName || (typeof curr.company === 'string' ? curr.company : '');
              const panelName = curr.panel?.name || curr.panelName || (typeof curr.panel === 'string' ? curr.panel : curr.panelId ? `Panel ${curr.panelId}` : '');

              const startM = parseMinutes(curr.startTime);
              const endM = parseMinutes(curr.endTime);
              const timeStr = (startM !== null && endM !== null) ? `${formatMinutesToTime(startM)} - ${formatMinutesToTime(endM)}` : '';

              currentStudent = studentName;
              currentCompany = compName;
              currentOccupant = studentName ? `${compName} (${studentName})` : compName;
              currentPanel = panelName;
              currentTime = timeStr;
            }

            if (nxt) {
              const nxtStud = nxt.student?.name || nxt.studentName || (typeof nxt.student === 'string' ? nxt.student : '');
              const nxtComp = nxt.company?.name || nxt.companyName || (typeof nxt.company === 'string' ? nxt.company : '');

              const startM = parseMinutes(nxt.startTime);
              const endM = parseMinutes(nxt.endTime);
              const timeStr = (startM !== null && endM !== null) ? `${formatMinutesToTime(startM)} - ${formatMinutesToTime(endM)}` : '';

              nextStudent = nxtStud;
              nextCompany = nxtStud ? `${nxtComp} (${nxtStud})` : nxtComp;
              nextTime = timeStr;
            }

            return {
              id: r.id,
              roomNumber: r.name || r.roomNumber || `Room ${r.id}`,
              building: r.building || (r.name?.includes('CS') ? 'CS Block' : r.name?.includes('Admin') ? 'Admin Wing' : 'Main Academic Block'),
              floor: r.floor || `Floor ${((idx % 3) + 1)}`,
              capacity: r.capacity || 4,
              isAvailable,
              status,
              equipment: ['AV Screen', 'Dual Mics', 'Gigabit Wi-Fi', 'Whiteboard'],
              occupiedSlots: activeInterviews.length,
              availableSlots: Math.max(0, 10 - activeInterviews.length),
              currentOccupant,
              currentStudent,
              currentCompany,
              currentPanel,
              currentTime,
              nextCompany,
              nextStudent,
              nextTime,
              utilization,
              unavailableInfo: !isAvailable ? {
                reason: `Room outage/maintenance active. Cannot host Day ${selectedDay} interviews.`,
                affectedCount: rawInterviews.length,
                window: `Day ${selectedDay} (All Day)`
              } : undefined,
              schedule: activeInterviews.map((i: any) => ({
                id: i.id,
                time: `${i.startTime} - ${i.endTime}`,
                company: i.company?.name || i.companyName || i.company || 'Company',
                student: i.student?.name || i.studentName || i.student || 'Candidate',
                studentRoll: i.student?.rollNumber || i.studentRoll || '',
                panel: i.panel?.name || i.panelName || i.panel || 'Panel',
                status: i.status === 'COMPLETED' ? 'Completed' : i.status === 'CANCELLED' ? 'Cancelled' : 'Scheduled'
              }))
            };
          });
          setRooms(mapped);
        } else {
          setRooms([]);
        }
      }
    } catch (err) {
      console.warn('[Rooms API error]:', err);
      setDbSource('error');
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, [selectedDay]);

  // Summary Metrics Counts
  const totalRooms = rooms.length;
  const availableRooms = rooms.filter((r) => r.isAvailable).length;
  const occupiedRooms = rooms.filter((r) => r.status === 'OCCUPIED').length;
  const unavailableRooms = rooms.filter((r) => !r.isAvailable).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      const matchesSearch = !q || (
        r.roomNumber.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.building.toLowerCase().includes(q) ||
        r.floor.toLowerCase().includes(q) ||
        (r.currentOccupant && r.currentOccupant.toLowerCase().includes(q)) ||
        (r.currentStudent && r.currentStudent.toLowerCase().includes(q)) ||
        (r.nextCompany && r.nextCompany.toLowerCase().includes(q)) ||
        (r.nextStudent && r.nextStudent.toLowerCase().includes(q))
      );
      const matchesBuilding = buildingFilter === 'ALL' || r.building === buildingFilter;
      const matchesStatus = 
        statusFilter === 'ALL' || 
        (statusFilter === 'AVAILABLE' && r.status !== 'MAINTENANCE') ||
        (statusFilter === 'OCCUPIED' && (r.occupiedSlots ?? 0) > 0 && r.status !== 'MAINTENANCE') ||
        (statusFilter === 'MAINTENANCE' && r.status === 'MAINTENANCE');
      return matchesSearch && matchesBuilding && matchesStatus;
    });
  }, [rooms, search, buildingFilter, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <DoorOpen className="w-6 h-6 text-blue-400" />
              Rooms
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
            Monitor room allocation, physical capacity, and active interview sessions across blocks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchRooms}
            className="text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {onNavigate && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onNavigate('replan')}
              className="text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
              Replan Room Outages
            </Button>
          )}
        </div>
      </div>

      {/* Top 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div
          id="stat-total-rooms"
          className="card-glass p-4 rounded-xl border border-slate-800/80 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-slate-400 uppercase tracking-wider">
              Total Rooms
            </span>
            <DoorOpen className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {totalRooms}
            </span>
            <span className="text-[11px] text-slate-400">Interview Chambers</span>
          </div>
        </div>

        <div
          id="stat-available-rooms"
          className="card-glass p-4 rounded-xl border border-emerald-500/30 bg-emerald-950/10 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-emerald-300 uppercase tracking-wider">
              Available
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-200 tracking-tight">
              {availableRooms}
            </span>
            <span className="text-[11px] text-emerald-300/70">Ready for Slots</span>
          </div>
        </div>

        <div
          id="stat-occupied-rooms"
          className="card-glass p-4 rounded-xl border border-blue-500/30 bg-blue-950/10 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-blue-300 uppercase tracking-wider">
              Occupied
            </span>
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-blue-200 tracking-tight">
              {occupiedRooms}
            </span>
            <span className="text-[11px] text-blue-300/70">In Active Session</span>
          </div>
        </div>

        <div
          id="stat-unavailable-rooms"
          className="card-glass p-4 rounded-xl border border-rose-500/30 bg-rose-950/10 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-rose-300 uppercase tracking-wider">
              Unavailable
            </span>
            <Wrench className="w-4 h-4 text-rose-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-rose-200 tracking-tight">
              {unavailableRooms}
            </span>
            <span className="text-[11px] text-rose-300/70">Room 07 Outage</span>
          </div>
        </div>
      </div>

      {/* Search, Filter, and View Mode Bar */}
      <div className="card-glass p-4 rounded-xl border border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
        {/* Search */}
        <div className="flex items-center gap-2.5 flex-1 min-w-[260px] bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            id="room-search-input"
            type="text"
            placeholder="Search room number, building, current occupant or student..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent border-none text-xs text-slate-200 placeholder-slate-500 focus:outline-none w-full"
          />
          {search && (
            <button onClick={() => setSearch('')} className="text-slate-400 hover:text-slate-200">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Building Filter */}
          <select
            id="room-building-filter"
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-300 text-xs focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Academic Blocks</option>
            <option value="Main Academic Block">Main Academic Block</option>
            <option value="Turing Science Tower">Turing Science Tower</option>
            <option value="Shannon Lab Complex">Shannon Lab Complex</option>
          </select>

          {/* Status Filter */}
          <select
            id="room-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-300 text-xs focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">Occupied / In-Session</option>
            <option value="MAINTENANCE">Maintenance / Outage</option>
          </select>

          {/* View Mode Toggle */}
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-1">
            <button
              id="room-view-grid"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded transition-colors ${
                viewMode === 'grid'
                  ? 'bg-blue-600/40 text-blue-300 border border-blue-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              id="room-view-table"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded transition-colors ${
                viewMode === 'table'
                  ? 'bg-blue-600/40 text-blue-300 border border-blue-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Table View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Visual Grid View (20 Rooms) */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filtered.length === 0 ? (
            <div className="col-span-full py-12 text-center text-slate-400 text-xs font-mono">
              {search && search.trim()
                ? `No matching record found for '${search.trim()}'.`
                : 'No rooms match your filter criteria.'}
            </div>
          ) : (
            filtered.map((room) => {
              const isSelected = selectedRoom?.id === room.id;
              const isMaintenance = room.status === 'MAINTENANCE';

              return (
                <div
                  key={room.id}
                  id={`room-card-${room.id}`}
                  onClick={() => setSelectedRoom(room)}
                  className={`card-glass p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between space-y-3.5 ${
                    isMaintenance
                      ? 'border-rose-500/40 bg-rose-950/10 hover:border-rose-400'
                      : isSelected
                      ? 'border-blue-500 bg-blue-950/20 shadow-lg shadow-blue-950/50'
                      : 'border-slate-800 hover:border-slate-700 hover:bg-slate-800/40'
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <DoorOpen className={`w-4 h-4 ${isMaintenance ? 'text-rose-400' : 'text-blue-400'}`} />
                        <h3 className="text-base font-bold text-white tracking-tight">
                          {room.roomNumber}
                        </h3>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {room.building} &middot; <span className="font-mono">{room.floor}</span>
                      </div>
                    </div>

                    <Badge
                      variant={
                        room.status === 'OCCUPIED'
                          ? 'blue'
                          : room.status === 'MAINTENANCE'
                          ? 'rose'
                          : 'emerald'
                      }
                      size="sm"
                    >
                      {room.status === 'OCCUPIED'
                        ? 'In Session'
                        : room.status === 'MAINTENANCE'
                        ? 'Outage'
                        : 'Available'}
                    </Badge>
                  </div>

                  {/* Room Maintenance Outage Banner if applicable */}
                  {isMaintenance ? (
                    <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Facility Outage & Maintenance
                      </div>
                      <div className="text-[10px] text-rose-300/80">
                        {room.unavailableInfo?.reason || `Cannot host Day ${selectedDay} interviews. Physical venue unavailable.`}
                      </div>
                      {onNavigate && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigate('replan');
                          }}
                          className="w-full mt-1 px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-semibold transition-colors"
                        >
                          Reassign in Replan &rarr;
                        </button>
                      )}
                    </div>
                  ) : (
                    /* Current and Next Session Info */
                    <div className="space-y-2 text-xs">
                      {/* Active Current Interview */}
                      <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                        <div className="text-[10px] text-slate-500 font-mono uppercase">
                          Current Interview
                        </div>
                        {room.currentOccupant ? (
                          <>
                            <div className="font-medium text-slate-200 mt-0.5 truncate">
                              {room.currentOccupant}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono flex items-center justify-between mt-0.5">
                              <span>{room.currentPanel}</span>
                              <span className="text-blue-400">{room.currentTime}</span>
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-slate-500 italic mt-0.5">
                            No active interview
                          </div>
                        )}
                      </div>

                      {/* Next Upcoming Interview */}
                      <div className="p-2 rounded-lg bg-slate-900/40 border border-slate-800/60">
                        <div className="text-[10px] text-slate-500 font-mono uppercase">
                          Next Interview
                        </div>
                        {room.nextCompany ? (
                          <>
                            <div className="font-medium text-slate-300 mt-0.5 truncate text-[11px]">
                              {room.nextCompany}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                              {room.nextTime}
                            </div>
                          </>
                        ) : (
                          <div className="text-[11px] text-slate-500 italic mt-0.5">
                            {room.status === 'OCCUPIED' ? `No further interviews on Day ${selectedDay}` : `No upcoming interviews`}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Utilization Progress */}
                  <div className="pt-1 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <span>Capacity: {room.capacity} Panels</span>
                      <span className="font-semibold text-slate-300">
                        {isMaintenance ? '0%' : `${room.utilization}%`} Utilization
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isMaintenance
                            ? 'bg-rose-500'
                            : room.utilization >= 90
                            ? 'bg-blue-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${isMaintenance ? 100 : room.utilization}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Table View of Rooms */
        <Card className="overflow-hidden border border-slate-800">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-900/95 text-slate-400 uppercase tracking-wider text-[10px] font-mono border-b border-slate-800 sticky top-0 z-10">
                <tr>
                  <th className="py-3 px-4 font-semibold">Room</th>
                  <th className="py-3 px-3 font-semibold">Building & Floor</th>
                  <th className="py-3 px-3 font-semibold">Capacity</th>
                  <th className="py-3 px-3 font-semibold">Current Occupant</th>
                  <th className="py-3 px-3 font-semibold">Current Time</th>
                  <th className="py-3 px-3 font-semibold">Next Interview</th>
                  <th className="py-3 px-3 font-semibold text-right">Utilization</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800/60 font-sans">
                {filtered.map((room) => {
                  const isSelected = selectedRoom?.id === room.id;
                  const isMaintenance = room.status === 'MAINTENANCE';

                  return (
                    <tr
                      key={room.id}
                      onClick={() => setSelectedRoom(room)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-950/40 border-l-2 border-blue-500'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-bold text-white flex items-center gap-2">
                        <DoorOpen className={`w-4 h-4 ${isMaintenance ? 'text-rose-400' : 'text-blue-400'}`} />
                        {room.roomNumber}
                      </td>

                      <td className="py-3.5 px-3 text-slate-300">
                        {room.building} <span className="text-slate-500 font-mono text-[11px]">({room.floor})</span>
                      </td>

                      <td className="py-3.5 px-3 text-slate-300 font-mono">
                        {room.capacity} Panels
                      </td>

                      <td className="py-3.5 px-3 text-slate-200">
                        {isMaintenance ? (
                          <span className="text-rose-400 font-medium">OUTAGE: AV Fault</span>
                        ) : (
                          room.currentOccupant || <span className="text-slate-500 italic text-[11px]">No active interview</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-slate-400 font-mono text-[11px]">
                        {isMaintenance ? '---' : room.currentTime || '---'}
                      </td>

                      <td className="py-3.5 px-3 text-slate-300 text-[11px]">
                        {isMaintenance ? '---' : room.nextCompany || '---'}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-200">
                        {isMaintenance ? '0%' : `${room.utilization}%`}
                      </td>

                      <td className="py-3.5 px-3">
                        <Badge
                          variant={
                            room.status === 'OCCUPIED'
                              ? 'blue'
                              : room.status === 'MAINTENANCE'
                              ? 'rose'
                              : 'emerald'
                          }
                          size="sm"
                        >
                          {room.status === 'OCCUPIED' ? 'In Session' : room.status === 'MAINTENANCE' ? 'Outage' : 'Available'}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRoom(room);
                          }}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-medium border border-slate-700 transition-colors"
                        >
                          Details &rarr;
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Slide-out Detail Drawer */}
      {selectedRoom && (
        <div
          id="room-detail-drawer"
          className="fixed inset-y-0 right-0 w-full max-w-xl bg-slate-900 border-l border-slate-800 shadow-2xl z-50 overflow-y-auto flex flex-col justify-between animate-in slide-in-from-right duration-200"
        >
          {/* Drawer Header */}
          <div>
            <div className="p-5 border-b border-slate-800 bg-slate-950/80 sticky top-0 z-10 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-base text-blue-400">
                  <DoorOpen className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-white tracking-tight">
                      {selectedRoom.roomNumber}
                    </h2>
                    <Badge
                      variant={
                        selectedRoom.status === 'OCCUPIED'
                          ? 'blue'
                          : selectedRoom.status === 'MAINTENANCE'
                          ? 'rose'
                          : 'emerald'
                      }
                      size="sm"
                    >
                      {selectedRoom.status === 'OCCUPIED' ? 'In Session' : selectedRoom.status === 'MAINTENANCE' ? 'Outage' : 'Available'}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                    <span>{selectedRoom.building}</span>
                    <span>&middot;</span>
                    <span className="font-mono text-slate-500">{selectedRoom.floor}</span>
                  </div>
                </div>
              </div>

              <button
                id="close-room-drawer"
                onClick={() => setSelectedRoom(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body Content */}
            <div className="p-5 space-y-6">
              {/* Maintenance Outage Report if applicable */}
              {selectedRoom.status === 'MAINTENANCE' && (
                <div className="bg-rose-950/30 border border-rose-500/40 rounded-xl p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-rose-200 text-sm">
                        Facility Maintenance Outage: AV & Power Line Disruption
                      </div>
                      <div className="text-xs text-rose-300/80 mt-1">
                        {selectedRoom.unavailableInfo?.reason ||
                          `Room ${selectedRoom.roomNumber} is undergoing maintenance. No interviews can be hosted for Day ${selectedDay}.`}
                      </div>
                      <div className="text-xs text-slate-300 mt-2 flex items-center gap-3 font-mono">
                        <span>Window: {selectedRoom.unavailableInfo?.window || `Day ${selectedDay} (All Day)`}</span>
                        <span>&middot;</span>
                        <span>Affected: {selectedRoom.unavailableInfo?.affectedCount || 0} interviews</span>
                      </div>
                    </div>
                  </div>

                  {onNavigate && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onNavigate('replan')}
                      className="w-full text-xs font-semibold bg-rose-600 hover:bg-rose-500 border-rose-500 text-white"
                    >
                      <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                      Reassign Blocked Interviews in Replan
                    </Button>
                  )}
                </div>
              )}

              {/* Quick Metrics */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="card-glass p-3 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] uppercase font-mono text-slate-400">Panel Capacity</div>
                  <div className="text-base font-bold text-white font-mono mt-0.5">
                    {selectedRoom.capacity} Parallel
                  </div>
                </div>
                <div className="card-glass p-3 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] uppercase font-mono text-slate-400">Utilization</div>
                  <div className="text-base font-bold text-blue-400 font-mono mt-0.5">
                    {selectedRoom.status === 'MAINTENANCE' ? '0%' : `${selectedRoom.utilization}%`}
                  </div>
                </div>
                <div className="card-glass p-3 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] uppercase font-mono text-slate-400">Total Day Slots</div>
                  <div className="text-base font-bold text-emerald-400 font-mono mt-0.5">
                    {selectedRoom.schedule?.length || 0} Sessions
                  </div>
                </div>
              </div>

              {/* Day Schedule Timeline for this Room */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
                    Day {selectedDay} Room Schedule (09:00 - 18:00)
                  </h3>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {selectedRoom.schedule?.length || 0} Sessions
                  </span>
                </div>

                <div className="space-y-2">
                  {selectedRoom.status === 'MAINTENANCE' ? (
                    <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-950/20 text-center text-xs text-rose-300">
                      All {selectedRoom.unavailableInfo?.affectedCount || 0} scheduled interviews blocked due to physical room outage on Day {selectedDay}.
                    </div>
                  ) : selectedRoom.schedule && selectedRoom.schedule.length > 0 ? (
                    selectedRoom.schedule.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-slate-400 font-semibold">{item.time}</span>
                            <span className="font-medium text-white">{item.company}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                            Candidate: {item.student} {item.studentRoll ? `(${item.studentRoll})` : ''} &middot; {item.panel}
                          </div>
                        </div>

                        <Badge
                          variant={
                            item.status === 'In Progress'
                              ? 'blue'
                              : item.status === 'Completed'
                              ? 'emerald'
                              : 'slate'
                          }
                          size="sm"
                        >
                          {item.status}
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 rounded-xl border border-slate-800/80 bg-slate-900/40 text-center text-xs text-slate-500 italic">
                      No interviews scheduled for this room on Day {selectedDay}.
                    </div>
                  )}
                </div>
              </div>

              {/* Physical Amenities and Specs */}
              <div className="card-glass p-3.5 rounded-xl border border-slate-800 space-y-2 text-xs text-slate-400">
                <div className="font-semibold text-slate-300">Room Specifications</div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-500 block">AV Setup:</span>
                    <span className="text-slate-300">Dual 4K Display, Poly Studio</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Power Infrastructure:</span>
                    <span className="text-slate-300">Dual UPS Backup & Gigabit LAN</span>
                  </div>
                </div>
              </div>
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
                  onClick={() => onNavigate('replan')}
                  className="text-xs flex-1"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
                  Replan Room
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
