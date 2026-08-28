import { useState, useEffect, useRef } from 'react';
import {
  Bell,
  Search,
  Calendar,
  Building2,
  DoorOpen,
  GraduationCap,
  ArrowRight,
  X,
  Users,
} from 'lucide-react';
import { DashboardTab } from './Sidebar';
import { PlacementWeek } from '../../types/domain';
import { Badge } from '../ui/Badge';

interface HeaderProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  selectedDay: number;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  weeks?: PlacementWeek[];
  selectedWeekId?: string;
  onSelectWeek?: (id: string) => void;
}

interface SearchResults {
  companies: Array<{ id: string; name: string; tier: string }>;
  students: Array<{ id: string; name: string; rollNumber: string }>;
  rooms: Array<{ id: string; name: string }>;
  interviews: Array<{
    id: string;
    day: number;
    companyName: string;
    studentName: string;
    studentRoll: string;
    roomNumber: string;
    panelName: string;
    time: string;
  }>;
}

export function Header({
  activeTab,
  onSelectTab,
  selectedDay,
  searchQuery,
  onSearchChange,
}: HeaderProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch search results when searchQuery changes
  useEffect(() => {
    const cleanQuery = searchQuery.trim();
    if (!cleanQuery) {
      setSearchResults(null);
      setShowDropdown(false);
      return;
    }

    setShowDropdown(true);
    setIsSearching(true);
    const q = cleanQuery.toLowerCase();
    const enc = encodeURIComponent(cleanQuery);

    const timer = setTimeout(async () => {
      try {
        const [cRes, sRes, rRes, iRes] = await Promise.all([
          fetch(`/api/companies?search=${enc}`),
          fetch(`/api/students?search=${enc}`),
          fetch(`/api/rooms?search=${enc}`),
          fetch(`/api/schedule?search=${enc}`),
        ]);

        const compData = cRes.ok ? (await cRes.json()).data || [] : [];
        const stuData = sRes.ok ? (await sRes.json()).data || [] : [];
        const roomData = rRes.ok ? (await rRes.json()).data || [] : [];
        const schedData = iRes.ok ? (await iRes.json()).data || [] : [];

        const matchingCompanies = compData
          .filter((c: any) => c.name.toLowerCase().includes(q))
          .slice(0, 4)
          .map((c: any) => ({
            id: c.id,
            name: c.name,
            tier: c.priorityTier === 1 ? 'Tier 1' : c.priorityTier === 2 ? 'Tier 2' : 'Tier 3',
          }));

        const matchingStudents = stuData
          .filter((s: any) => s.name.toLowerCase().includes(q) || (s.collegeId || s.id).toLowerCase().includes(q))
          .slice(0, 4)
          .map((s: any) => ({
            id: s.id,
            name: s.name,
            rollNumber: s.collegeId || s.id,
          }));

        const matchingRooms = roomData
          .filter((r: any) => (r.name || r.roomNumber || '').toLowerCase().includes(q))
          .slice(0, 4)
          .map((r: any) => ({
            id: r.id,
            name: r.name || r.roomNumber,
          }));

        const matchingInterviews = schedData
          .filter((inv: any) => {
            const compName = (inv.company?.name || inv.companyId || '').toLowerCase();
            const stuName = (inv.student?.name || inv.studentId || '').toLowerCase();
            const stuRoll = (inv.student?.collegeId || '').toLowerCase();
            const roomName = (inv.room?.name || inv.roomId || '').toLowerCase();
            const panelName = (inv.panel?.name || inv.panelId || '').toLowerCase();
            return (
              compName.includes(q) ||
              stuName.includes(q) ||
              stuRoll.includes(q) ||
              roomName.includes(q) ||
              panelName.includes(q)
            );
          })
          .slice(0, 5)
          .map((inv: any) => {
            const startStr =
              typeof inv.startTime === 'string'
                ? inv.startTime.slice(11, 16)
                : new Date(inv.startTime).toISOString().slice(11, 16);
            const endStr =
              typeof inv.endTime === 'string'
                ? inv.endTime.slice(11, 16)
                : new Date(inv.endTime).toISOString().slice(11, 16);
            return {
              id: inv.id,
              day: inv.day,
              companyName: inv.company?.name || inv.companyId,
              studentName: inv.student?.name || inv.studentId,
              studentRoll: inv.student?.collegeId || '',
              roomNumber: inv.room?.name || inv.roomId,
              panelName: inv.panel?.name || inv.panelId,
              time: `Day ${inv.day} · ${startStr} - ${endStr}`,
            };
          });

        setSearchResults({
          companies: matchingCompanies,
          students: matchingStudents,
          rooms: matchingRooms,
          interviews: matchingInterviews,
        });
      } catch (err) {
        console.error('Header search error:', err);
      } finally {
        setIsSearching(false);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      setShowDropdown(false);
      if (activeTab === 'dashboard') {
        onSelectTab('schedule');
      }
    }
  };

  const handleResultClick = (targetTab: DashboardTab) => {
    setShowDropdown(false);
    onSelectTab(targetTab);
  };

  const cleanQuery = searchQuery.trim();
  const hasAnyResults =
    searchResults &&
    (searchResults.companies.length > 0 ||
      searchResults.students.length > 0 ||
      searchResults.rooms.length > 0 ||
      searchResults.interviews.length > 0);

  return (
    <header
      id="dashboard-header"
      className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 py-3"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
        {/* Left: Placement Week — Day X & Live Operations Status */}
        <div className="flex items-center gap-6">
          <div 
            onClick={() => onSelectTab('dashboard')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-bold shadow-sm shadow-blue-500/10 group-hover:scale-105 transition-transform">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white tracking-tight group-hover:text-blue-300 transition-colors">
                  Day {selectedDay}
                </span>
                <span className="text-slate-500">&middot;</span>
                <span className="text-xs font-semibold text-blue-400 font-mono">
                  Placement Portal
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Placement Control Center
              </div>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-semibold text-emerald-300">
              Placement Active
            </span>
          </div>
        </div>

        {/* Center: Search Bar with Live Search Results Dropdown */}
        <div ref={searchRef} className="flex-1 max-w-md hidden md:flex items-center relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none z-10" />
          <input
            id="global-search-input"
            type="text"
            placeholder="Search students, companies, rooms, or interview slots..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onFocus={() => {
              if (cleanQuery) setShowDropdown(true);
            }}
            onKeyDown={handleKeyDown}
            className="w-full pl-9 pr-8 py-1.5 text-xs bg-slate-900/90 border border-slate-800 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => {
                onSearchChange('');
                setShowDropdown(false);
              }}
              className="absolute right-2.5 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Interactive Search Results Dropdown */}
          {showDropdown && cleanQuery && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900/95 backdrop-blur-xl border border-blue-500/30 rounded-2xl shadow-2xl z-50 overflow-hidden text-xs max-h-96 overflow-y-auto divide-y divide-slate-800">
              {isSearching ? (
                <div className="p-4 text-center text-slate-400 font-mono">
                  Searching database for "{cleanQuery}"...
                </div>
              ) : hasAnyResults ? (
                <div className="py-2">
                  {/* Companies Section */}
                  {searchResults!.companies.length > 0 && (
                    <div className="px-3 py-1.5">
                      <span className="text-[10px] font-bold font-mono text-blue-400 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                        <Building2 className="w-3 h-3" /> Companies
                      </span>
                      {searchResults!.companies.map((c) => (
                        <div
                          key={c.id}
                          onClick={() => handleResultClick('companies')}
                          className="px-2.5 py-1.5 hover:bg-slate-800/80 rounded-lg cursor-pointer flex items-center justify-between transition-colors"
                        >
                          <span className="font-semibold text-white">{c.name}</span>
                          <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">{c.tier}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Students Section */}
                  {searchResults!.students.length > 0 && (
                    <div className="px-3 py-1.5 border-t border-slate-800/60">
                      <span className="text-[10px] font-bold font-mono text-purple-400 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                        <GraduationCap className="w-3 h-3" /> Students
                      </span>
                      {searchResults!.students.map((s) => (
                        <div
                          key={s.id}
                          onClick={() => handleResultClick('students')}
                          className="px-2.5 py-1.5 hover:bg-slate-800/80 rounded-lg cursor-pointer flex items-center justify-between transition-colors"
                        >
                          <span className="font-semibold text-white">{s.name}</span>
                          <span className="text-[10px] font-mono text-slate-400">{s.rollNumber}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Rooms Section */}
                  {searchResults!.rooms.length > 0 && (
                    <div className="px-3 py-1.5 border-t border-slate-800/60">
                      <span className="text-[10px] font-bold font-mono text-emerald-400 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                        <DoorOpen className="w-3 h-3" /> Rooms
                      </span>
                      {searchResults!.rooms.map((r) => (
                        <div
                          key={r.id}
                          onClick={() => handleResultClick('rooms')}
                          className="px-2.5 py-1.5 hover:bg-slate-800/80 rounded-lg cursor-pointer flex items-center justify-between transition-colors"
                        >
                          <span className="font-semibold text-white">{r.name}</span>
                          <span className="text-[10px] font-mono text-emerald-400">Available</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Schedule Interviews Section */}
                  {searchResults!.interviews.length > 0 && (
                    <div className="px-3 py-1.5 border-t border-slate-800/60">
                      <span className="text-[10px] font-bold font-mono text-amber-400 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                        <Calendar className="w-3 h-3" /> Schedule & Interviews
                      </span>
                      {searchResults!.interviews.map((inv) => (
                        <div
                          key={inv.id}
                          onClick={() => handleResultClick('schedule')}
                          className="px-2.5 py-1.5 hover:bg-slate-800/80 rounded-lg cursor-pointer flex items-center justify-between transition-colors"
                        >
                          <div>
                            <span className="font-semibold text-white">{inv.companyName}</span>
                            <span className="text-slate-400 ml-2">({inv.studentName})</span>
                          </div>
                          <div className="font-mono text-[10px] text-slate-400 flex items-center gap-2">
                            <span>{inv.time}</span>
                            <span className="bg-slate-800 px-1.5 py-0.5 rounded text-slate-300">{inv.roomNumber}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Quick Nav Footer */}
                  <div className="p-2 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Press Enter for Master Schedule</span>
                    <button
                      onClick={() => handleResultClick('schedule')}
                      className="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1"
                    >
                      View All Results <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 text-center text-slate-400">
                  No matching record found for '{cleanQuery}'.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Notifications & Coordinator Profile */}
        <div className="flex items-center gap-3">
          {/* Notification Button */}
          <div className="relative">
            <button
              id="btn-notifications"
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-all cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-slate-950" />
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl card-glass border border-blue-500/20 p-4 shadow-2xl z-50 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Alerts (2)
                  </span>
                  <button
                    onClick={() => setShowNotifications(false)}
                    className="text-[11px] text-slate-400 hover:text-white"
                  >
                    Close
                  </button>
                </div>
                <div className="space-y-2 text-xs">
                  <div
                    onClick={() => {
                      onSelectTab('conflicts');
                      setShowNotifications(false);
                    }}
                    className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 hover:border-rose-500/40 cursor-pointer"
                  >
                    <div className="font-bold text-rose-300 flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-rose-400" />
                      Company Delay: NovaTech Systems
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">
                      +2 hrs recruiter delay. 18 interviews affected.
                    </p>
                  </div>
                  <div
                    onClick={() => {
                      onSelectTab('conflicts');
                      setShowNotifications(false);
                    }}
                    className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 hover:border-amber-500/40 cursor-pointer"
                  >
                    <div className="font-bold text-amber-300 flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-amber-400" />
                      Room 07 Unavailable
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">
                      Electrical maintenance in Progress. 6 slots reassigned.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Coordinator Profile */}
          <div className="flex items-center gap-2.5 pl-2 border-l border-slate-800">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white text-xs font-bold ring-2 ring-blue-500/20 shadow-md">
              KR
            </div>
            <div className="hidden xl:block text-left">
              <div className="text-xs font-bold text-white leading-none">
                Dr. K. Ramanathan
              </div>
              <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                Head Placement Coordinator
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
