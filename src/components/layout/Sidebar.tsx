import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Calendar,
  AlertOctagon,
  RotateCcw,
  Building2,
  GraduationCap,
  DoorOpen,
  BarChart3,
  Sparkles,
} from 'lucide-react';

export type DashboardTab =
  | 'dashboard'
  | 'schedule'
  | 'conflicts'
  | 'replan'
  | 'companies'
  | 'students'
  | 'rooms'
  | 'metrics';

interface SidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  selectedDay: number;
  conflictsCount?: number;
  unscheduledCount?: number;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  selectedDay,
  conflictsCount = 0,
  unscheduledCount = 0,
}: SidebarProps) {
  const [panelStats, setPanelStats] = useState({ total: 109, active: 109, unavailable: 0 });
  const [roomStats, setRoomStats] = useState({ total: 20, available: 20, occupied: 0 });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [pRes, rRes] = await Promise.all([
          fetch('/api/panels'),
          fetch('/api/rooms'),
        ]);
        if (pRes.ok) {
          const pJson = await pRes.json();
          const pList = pJson.data || [];
          if (pList.length > 0) {
            const total = pList.length;
            const active = pList.filter((p: any) => p.isAvailable !== false && p.active !== false).length;
            const unavail = total - active;
            setPanelStats({ total, active, unavailable: unavail });
          }
        }
        if (rRes.ok) {
          const rJson = await rRes.json();
          const rList = rJson.data || [];
          if (rList.length > 0) {
            const total = rList.length;
            const avail = rList.filter((r: any) => r.isAvailable !== false).length;
            setRoomStats({ total, available: avail, occupied: total - avail });
          }
        }
      } catch (err) {
        console.warn('[Sidebar stats fetch error]:', err);
      }
    };
    fetchStats();
  }, [selectedDay]);

  const mainNav = [
    {
      id: 'dashboard' as DashboardTab,
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'schedule' as DashboardTab,
      label: 'Schedule',
      icon: Calendar,
      badge: `Day ${selectedDay}`,
      badgeVariant: 'blue',
    },
    {
      id: 'conflicts' as DashboardTab,
      label: 'Conflicts',
      icon: AlertOctagon,
      badge: conflictsCount > 0 ? `${conflictsCount}` : '0',
      badgeVariant: conflictsCount > 0 ? 'rose' : 'slate',
    },
    {
      id: 'replan' as DashboardTab,
      label: 'Replan',
      icon: RotateCcw,
      badge: 'Live',
      badgeVariant: 'amber',
    },
    {
      id: 'companies' as DashboardTab,
      label: 'Companies',
      icon: Building2,
      badge: '35',
      badgeVariant: 'slate',
    },
    {
      id: 'students' as DashboardTab,
      label: 'Students',
      icon: GraduationCap,
      badge: '800',
      badgeVariant: 'slate',
    },
    {
      id: 'rooms' as DashboardTab,
      label: 'Rooms',
      icon: DoorOpen,
      badge: `${roomStats.total}`,
      badgeVariant: 'slate',
    },
    {
      id: 'metrics' as DashboardTab,
      label: 'Metrics',
      icon: BarChart3,
      badge: null,
    },
  ];

  return (
    <aside
      id="dashboard-sidebar"
      className="w-full md:w-60 bg-slate-950/90 border-r border-slate-800/80 flex flex-col justify-between p-3.5 shrink-0 min-h-[calc(100vh-4rem)]"
    >
      <div className="space-y-4">
        {/* Brand: PlacementOS */}
        <div 
          onClick={() => onSelectTab('dashboard')}
          className="px-2.5 py-1.5 flex items-center gap-2.5 border-b border-slate-800/80 pb-3 cursor-pointer group"
        >
          <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 shadow-md shadow-blue-500/10 group-hover:scale-105 transition-transform">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-white tracking-tight flex items-center gap-1.5">
              Placement Portal
            </div>
            <div className="text-[10px] text-slate-400 font-mono tracking-wider">
              COORDINATOR PANEL
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="space-y-1">
          {mainNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-btn-${item.id}`}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-blue-600/25 text-blue-300 border border-blue-500/35 shadow-sm shadow-blue-500/10 font-bold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-blue-400' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      item.badgeVariant === 'amber'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                        : item.badgeVariant === 'rose'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                        : item.badgeVariant === 'emerald'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        : item.badgeVariant === 'blue'
                        ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Status Block */}
      <div className="mt-6 pt-3.5 border-t border-slate-800/80 space-y-3 text-xs">
        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white text-xs">Placement Cycle</span>
            <span className="text-[10px] font-mono font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
              Day {selectedDay} / 4
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-emerald-400 font-medium pt-1 border-t border-slate-800/60">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>All Services Active</span>
          </div>
        </div>

        {/* Quick Resource Counters */}
        <div className="space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between text-slate-400 px-1">
            <span>Rooms ({roomStats.total})</span>
            <span className="font-mono text-emerald-400 font-bold">
              {roomStats.available} Avail / {roomStats.occupied} Occ
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400 px-1">
            <span>Interview Panels ({panelStats.total})</span>
            <span className="font-mono text-blue-400 font-bold">
              {panelStats.active} Act / {panelStats.unavailable} Unavail
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
