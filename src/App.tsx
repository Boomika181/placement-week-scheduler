/**
 * Placement Week Scheduler
 * Coordinator Dashboard
 */

import { useState, useEffect } from 'react';
import { Header } from './components/layout/Header';
import { Sidebar, DashboardTab } from './components/layout/Sidebar';
import { DashboardView } from './components/dashboard/DashboardView';
import { SchedulePageView } from './components/dashboard/SchedulePageView';
import { ConflictsPageView } from './components/dashboard/ConflictsPageView';
import { ReplanPageView } from './components/dashboard/ReplanPageView';
import { CompaniesPageView } from './components/dashboard/CompaniesPageView';
import { StudentsPageView } from './components/dashboard/StudentsPageView';
import { RoomsPageView } from './components/dashboard/RoomsPageView';
import { MetricsPageView } from './components/dashboard/MetricsPageView';
import { PlacementWeek } from './types/domain';

export default function App() {
  const [activeTab, setActiveTab] = useState<DashboardTab>('dashboard');
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [weeks, setWeeks] = useState<PlacementWeek[]>([]);
  const [selectedWeekId, setSelectedWeekId] = useState<string | null>(null);
  const [isLoadingWeeks, setIsLoadingWeeks] = useState(true);
  const [summaryStats, setSummaryStats] = useState({ conflicts: 0, unscheduled: 0 });

  const fetchWeeks = async () => {
    setIsLoadingWeeks(true);
    try {
      const res = await fetch('/api/weeks');
      if (res.ok) {
        const json = await res.json();
        setWeeks(json.data || []);
        
        // Find active week or select latest
        const active = json.data?.find((w: any) => w.status === 'ACTIVE');
        if (active && !selectedWeekId) {
          setSelectedWeekId(active.id);
        } else if (json.data?.length > 0 && !selectedWeekId) {
          setSelectedWeekId(json.data[json.data.length - 1].id);
        }
      }
    } catch (err) {
      console.error('Failed to fetch weeks:', err);
    } finally {
      setIsLoadingWeeks(false);
    }
  };

  const fetchSummaryStats = async () => {
    try {
      const url = selectedWeekId 
        ? `/api/dashboard?weekId=${selectedWeekId}&day=${selectedDay}`
        : `/api/dashboard?day=${selectedDay}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setSummaryStats({
            conflicts: json.data.activeConflicts || 0,
            unscheduled: json.data.unscheduledInterviews || 0
          });
        }
      }
    } catch (err) {
      console.error('Failed to fetch summary stats:', err);
    }
  };

  useEffect(() => {
    fetchWeeks();
  }, []);

  useEffect(() => {
    fetchSummaryStats();
  }, [selectedWeekId, selectedDay]);

  const handleGlobalSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleStartNewWeek = async () => {
    try {
      const res = await fetch('/api/dataset/start-new-week', { method: 'POST' });
      if (res.ok) {
        await fetchWeeks();
        setActiveTab('dashboard');
      }
    } catch (err) {
      console.error('Failed to start new week:', err);
    }
  };

  const currentWeek = weeks.find(w => w.id === selectedWeekId);
  const isActiveWeekSelected = currentWeek?.status === 'ACTIVE';

  return (
    <div className="min-h-screen bg-spotlight-theme text-slate-100 flex flex-col selection:bg-blue-500 selection:text-white">
      {/* Top Coordinator Header */}
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        selectedDay={selectedDay}
        searchQuery={searchQuery}
        onSearchChange={handleGlobalSearch}
        weeks={weeks}
        selectedWeekId={selectedWeekId || ''}
        onSelectWeek={setSelectedWeekId}
      />

      {/* Main Operational Layout Area */}
      <div className="flex-1 flex flex-col md:flex-row w-full max-w-7xl mx-auto">
        {/* Navigation Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => setActiveTab(tab)}
          selectedDay={selectedDay}
          conflictsCount={summaryStats.conflicts}
          unscheduledCount={summaryStats.unscheduled}
        />

        {/* Dynamic Coordinator View */}
        <main className="flex-1 p-4 sm:p-6 overflow-y-auto max-w-full">
          {activeTab === 'dashboard' && (
            <DashboardView
              onNavigate={(tab) => setActiveTab(tab)}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              weekId={selectedWeekId || undefined}
              onStartNewWeek={handleStartNewWeek}
            />
          )}

          {activeTab === 'schedule' && (
            <SchedulePageView 
              selectedDay={selectedDay} 
              onSelectDay={setSelectedDay} 
              weekId={selectedWeekId || undefined}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'conflicts' && (
            <ConflictsPageView 
              onNavigate={(tab) => setActiveTab(tab)} 
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              weekId={selectedWeekId || undefined}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'replan' && (
            <ReplanPageView 
              onNavigate={(tab) => setActiveTab(tab)} 
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              weekId={selectedWeekId || undefined}
            />
          )}

          {activeTab === 'companies' && (
            <CompaniesPageView 
              onNavigate={(tab) => setActiveTab(tab)} 
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              weekId={selectedWeekId || undefined}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'students' && (
            <StudentsPageView 
              onNavigate={(tab) => setActiveTab(tab)} 
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              weekId={selectedWeekId || undefined}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'rooms' && (
            <RoomsPageView 
              onNavigate={(tab) => setActiveTab(tab)} 
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              weekId={selectedWeekId || undefined}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'metrics' && (
            <MetricsPageView 
              onNavigate={(tab) => setActiveTab(tab)} 
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              weekId={selectedWeekId || undefined}
            />
          )}
        </main>
      </div>
    </div>
  );
}

