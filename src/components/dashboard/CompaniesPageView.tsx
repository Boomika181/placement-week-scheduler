import { useState, useMemo, useEffect } from 'react';
import {
  Building2,
  Search,
  Filter,
  Users,
  Clock,
  Award,
  AlertTriangle,
  ArrowRight,
  X,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Calendar,
  Layers,
  MapPin,
  Mail,
  Phone,
  CheckCircle2,
  AlertOctagon,
  RefreshCw,
  Database,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { CompanyRecord } from '../../data/placementData';
import { DashboardTab } from '../layout/Sidebar';

interface CompaniesPageViewProps {
  onNavigate?: (tab: DashboardTab, options?: any) => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  weekId?: string;
  searchQuery?: string;
}

type SortField = 'name' | 'tier' | 'minCgpa' | 'interviewDurationMinutes' | 'shortlistedCount' | 'scheduledCount' | 'status';

export function CompaniesPageView({ onNavigate, selectedDay, onSelectDay, weekId, searchQuery }: CompaniesPageViewProps) {
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [dbSource, setDbSource] = useState<'database' | 'error'>('database');
  const [search, setSearch] = useState(searchQuery || '');

  useEffect(() => {
    if (searchQuery !== undefined) {
      setSearch(searchQuery);
    }
  }, [searchQuery]);
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedCompany, setSelectedCompany] = useState<CompanyRecord | null>(null);

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const urlParams = new URLSearchParams();
      if (weekId) urlParams.append('weekId', weekId);
      
      const res = await fetch(`/api/companies?${urlParams.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setDbSource('database');
        if (json.data && Array.isArray(json.data)) {
          const mapped: CompanyRecord[] = json.data.map((c: any) => {
            const tierStr =
              c.priorityTier === 1 || c.priorityTier === 'TIER_1' || c.tier === 'TIER_1'
                ? 'TIER_1'
                : c.priorityTier === 2 || c.priorityTier === 'TIER_2' || c.tier === 'TIER_2'
                ? 'TIER_2'
                : 'TIER_3';

            const minCgpa = typeof c.cgpaCutoff === 'number' ? c.cgpaCutoff : typeof c.minCgpa === 'number' ? c.minCgpa : 7.0;
            const duration = c.interviewDuration || c.interviewDurationMinutes || 30;
            const day = c.day || c.placementDay || 1;
            const start = c.startTime || c.operatingWindowStart || '09:00';
            const end = c.endTime || c.operatingWindowEnd || '18:00';
            const panelsCount = c.panelsCount || c.maxPanels || (c.panels ? c.panels.length : 1);
            const shortCount = Array.isArray(c.shortlists) ? c.shortlists.length : typeof c.shortlistedCount === 'number' ? c.shortlistedCount : 0;
            const schedCount = Array.isArray(c.interviews) ? c.interviews.length : typeof c.scheduledCount === 'number' ? c.scheduledCount : 0;

            return {
              id: c.id,
              name: c.name || `Company ${c.id}`,
              tier: tierStr as any,
              minCgpa,
              interviewDurationMinutes: duration,
              placementDay: day,
              operatingWindowStart: start,
              operatingWindowEnd: end,
              maxPanels: panelsCount,
              shortlistedCount: shortCount,
              scheduledCount: schedCount,
              unscheduledCount: Math.max(0, shortCount - schedCount),
              category: c.category || 'Technology',
              status: c.status === 'ACTIVE' || c.status === 'Active' ? 'Active' : c.status === 'DELAYED' ? 'Delayed' : 'Active',
              panels: Array.isArray(c.panels)
                ? c.panels.map((p: any) => ({
                    id: p.id,
                    name: p.name || `Panel ${p.panelNumber || 1}`,
                    interviewerTitle: 'Technical Interviewer',
                    status: p.active ?? p.isAvailable ? 'Active' : 'Unavailable',
                    roomNumber: 'Room 01',
                  }))
                : undefined,
            };
          });
          setCompanies(mapped);
        } else {
          setCompanies([]);
        }
      }
    } catch (err) {
      console.warn('[Companies API error]:', err);
      setDbSource('error');
      setCompanies([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, [weekId]);

  // Summary Metrics Counts
  const totalCompanies = companies.length;
  const tier1Count = companies.filter((c) => c.tier === 'TIER_1').length;
  const tier2Count = companies.filter((c) => c.tier === 'TIER_2').length;
  const tier3Count = companies.filter((c) => c.tier === 'TIER_3').length;

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const filteredAndSorted = useMemo(() => {
    return companies
      .filter((c) => {
        const matchesSearch =
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.category.toLowerCase().includes(search.toLowerCase()) ||
          c.id.toLowerCase().includes(search.toLowerCase());
        const matchesTier = tierFilter === 'ALL' || c.tier === tierFilter;
        const matchesStatus =
          statusFilter === 'ALL' ||
          (statusFilter === 'DELAYED' && c.disruptions != null) ||
          (statusFilter === 'ACTIVE' && c.status === 'Active') ||
          (statusFilter === 'COMPLETED' && c.status === 'Completed') ||
          (statusFilter === 'AT_RISK' && c.status === 'At Risk');
        return matchesSearch && matchesTier && matchesStatus;
      })
      .sort((a, b) => {
        let valA: any = a[sortField];
        let valB: any = b[sortField];

        if (sortField === 'tier') {
          const tierRank: Record<string, number> = { TIER_1: 1, TIER_2: 2, TIER_3: 3 };
          valA = tierRank[a.tier] || 99;
          valB = tierRank[b.tier] || 99;
        }

        if (typeof valA === 'string') {
          return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        return sortAsc ? valA - valB : valB - valA;
      });
  }, [companies, search, tierFilter, statusFilter, sortField, sortAsc]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Building2 className="w-6 h-6 text-blue-400" />
              Companies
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
            Manage recruiter requirements, interview capacity and placement-day allocation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchCompanies}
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
              Replan Disruptions
            </Button>
          )}
        </div>
      </div>

      {/* Top 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div
          id="stat-total-companies"
          className="card-glass p-4 rounded-xl border border-slate-800/80 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-slate-400 uppercase tracking-wider">
              Total Companies
            </span>
            <Building2 className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {totalCompanies}
            </span>
            <span className="text-[11px] text-slate-400">Recruiters</span>
          </div>
        </div>

        <div
          id="stat-tier1-companies"
          className="card-glass p-4 rounded-xl border border-purple-500/30 bg-purple-950/10 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-purple-300 uppercase tracking-wider">
              Tier 1
            </span>
            <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-purple-200 tracking-tight">
              {tier1Count}
            </span>
            <span className="text-[11px] text-purple-300/70">High Priority</span>
          </div>
        </div>

        <div
          id="stat-tier2-companies"
          className="card-glass p-4 rounded-xl border border-blue-500/30 bg-blue-950/10 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-blue-300 uppercase tracking-wider">
              Tier 2
            </span>
            <span className="w-2 h-2 rounded-full bg-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-blue-200 tracking-tight">
              {tier2Count}
            </span>
            <span className="text-[11px] text-blue-300/70">Core Technical</span>
          </div>
        </div>

        <div
          id="stat-tier3-companies"
          className="card-glass p-4 rounded-xl border border-slate-700/60 bg-slate-900/40 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-medium text-slate-400 uppercase tracking-wider">
              Tier 3
            </span>
            <span className="w-2 h-2 rounded-full bg-slate-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-slate-200 tracking-tight">
              {tier3Count}
            </span>
            <span className="text-[11px] text-slate-400">Mass / Niche</span>
          </div>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="card-glass p-4 rounded-xl border border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
        {/* Search input */}
        <div className="flex items-center gap-2.5 flex-1 min-w-[260px] bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            id="company-search-input"
            type="text"
            placeholder="Search company name, domain (e.g. Fintech, AI), or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent border-none text-xs text-slate-200 placeholder-slate-500 focus:outline-none w-full"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="text-slate-400 hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {/* Tier Filter */}
          <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 rounded-lg p-1">
            <span className="text-slate-400 text-[11px] px-2">Tier:</span>
            {(['ALL', 'TIER_1', 'TIER_2', 'TIER_3'] as const).map((tier) => (
              <button
                key={tier}
                id={`filter-tier-${tier.toLowerCase()}`}
                onClick={() => setTierFilter(tier)}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                  tierFilter === tier
                    ? 'bg-blue-600/40 text-blue-300 font-semibold border border-blue-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tier === 'ALL' ? 'All' : tier.replace('TIER_', 'T')}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <select
            id="company-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-300 text-xs focus:outline-none focus:border-slate-700 cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active (In Session)</option>
            <option value="DELAYED">Delayed / Disrupted</option>
            <option value="COMPLETED">Completed</option>
            <option value="AT_RISK">At Risk</option>
          </select>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/10 border border-blue-500/20 text-blue-300 font-mono text-[10px] font-bold">
            FILTERING BY DAY {selectedDay}
          </div>
        </div>
      </div>

      {/* Main Companies Table */}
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
                    Company
                    {sortField === 'name' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('tier')}
                  className="py-3 px-3 font-semibold cursor-pointer hover:text-slate-200 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    Tier
                    {sortField === 'tier' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('minCgpa')}
                  className="py-3 px-3 font-semibold cursor-pointer hover:text-slate-200 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    CGPA Cutoff
                    {sortField === 'minCgpa' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('interviewDurationMinutes')}
                  className="py-3 px-3 font-semibold cursor-pointer hover:text-slate-200 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    Interview Duration
                    {sortField === 'interviewDurationMinutes' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </th>
                <th className="py-3 px-3 font-semibold">Panels</th>
                <th className="py-3 px-3 font-semibold">Placement Day</th>
                <th
                  onClick={() => handleSort('shortlistedCount')}
                  className="py-3 px-3 font-semibold cursor-pointer hover:text-slate-200 transition-colors text-right"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    Shortlisted
                    {sortField === 'shortlistedCount' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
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
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400 text-xs font-mono">
                    {search && search.trim()
                      ? `No matching record found for '${search.trim()}'.`
                      : 'No companies match your current search and filter criteria.'}
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((company) => {
                  const hasDisruption = company.disruptions != null;
                  const isSelected = selectedCompany?.id === company.id;
                  const unscheduled = company.unscheduledCount ?? Math.max(0, company.shortlistedCount - company.scheduledCount);

                  return (
                    <tr
                      key={company.id}
                      id={`company-row-${company.id}`}
                      onClick={() => setSelectedCompany(company)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-950/40 border-l-2 border-blue-500'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Company Name & Category */}
                      <td className="py-3.5 px-4 font-medium text-slate-200">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-blue-400">
                            {company.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-white flex items-center gap-1.5">
                              {company.name}
                              {hasDisruption && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                  DELAYED
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">{company.category}</div>
                          </div>
                        </div>
                      </td>

                      {/* Tier */}
                      <td className="py-3.5 px-3">
                        <Badge
                          variant={
                            company.tier === 'TIER_1'
                              ? 'purple'
                              : company.tier === 'TIER_2'
                              ? 'blue'
                              : 'slate'
                          }
                          size="sm"
                        >
                          {company.tier === 'TIER_1' ? 'Tier 1' : company.tier === 'TIER_2' ? 'Tier 2' : 'Tier 3'}
                        </Badge>
                      </td>

                      {/* CGPA */}
                      <td className="py-3.5 px-3 font-mono font-semibold text-slate-200">
                        {company.minCgpa.toFixed(2)}
                      </td>

                      {/* Duration */}
                      <td className="py-3.5 px-3 text-slate-300 font-mono">
                        {company.interviewDurationMinutes}m
                      </td>

                      {/* Panels */}
                      <td className="py-3.5 px-3 text-slate-300">
                        <div className="flex items-center gap-1 text-xs">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span className="font-semibold">{company.maxPanels}</span>
                          <span className="text-[10px] text-slate-500">panels</span>
                        </div>
                      </td>

                      {/* Placement Day */}
                      <td className="py-3.5 px-3 text-slate-300">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono">
                          Day {company.placementDay}
                        </span>
                      </td>

                      {/* Shortlisted */}
                      <td className="py-3.5 px-3 text-right font-mono font-medium text-slate-300">
                        {company.shortlistedCount}
                      </td>

                      {/* Scheduled */}
                      <td className="py-3.5 px-3 text-right font-mono font-medium text-emerald-400">
                        {company.scheduledCount}
                      </td>

                      {/* Unscheduled */}
                      <td className="py-3.5 px-3 text-right font-mono font-medium">
                        {unscheduled > 0 ? (
                          <span className="text-amber-400 font-bold">{unscheduled}</span>
                        ) : (
                          <span className="text-slate-500">0</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3">
                        {hasDisruption ? (
                          <Badge variant="amber" size="sm">
                            Delayed
                          </Badge>
                        ) : company.status === 'Active' ? (
                          <Badge variant="emerald" size="sm">
                            Active
                          </Badge>
                        ) : company.status === 'At Risk' ? (
                          <Badge variant="rose" size="sm">
                            At Risk
                          </Badge>
                        ) : (
                          <Badge variant="slate" size="sm">
                            {company.status}
                          </Badge>
                        )}
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          id={`view-company-${company.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCompany(company);
                          }}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-medium border border-slate-700 transition-colors"
                        >
                          Details &rarr;
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Slide-out Detail Drawer */}
      {selectedCompany && (
        <div
          id="company-detail-drawer"
          className="fixed inset-y-0 right-0 w-full max-w-xl bg-slate-900 border-l border-slate-800 shadow-2xl z-50 overflow-y-auto flex flex-col justify-between animate-in slide-in-from-right duration-200"
        >
          {/* Drawer Header */}
          <div>
            <div className="p-5 border-b border-slate-800 bg-slate-950/80 sticky top-0 z-10 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-base text-blue-400">
                  {selectedCompany.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-white tracking-tight">
                      {selectedCompany.name}
                    </h2>
                    <Badge
                      variant={
                        selectedCompany.tier === 'TIER_1'
                          ? 'purple'
                          : selectedCompany.tier === 'TIER_2'
                          ? 'blue'
                          : 'slate'
                      }
                      size="sm"
                    >
                      {selectedCompany.tier === 'TIER_1' ? 'Tier 1' : selectedCompany.tier === 'TIER_2' ? 'Tier 2' : 'Tier 3'}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                    <span>{selectedCompany.category}</span>
                    <span>&middot;</span>
                    <span className="font-mono text-slate-500">{selectedCompany.id}</span>
                  </div>
                </div>
              </div>

              <button
                id="close-company-drawer"
                onClick={() => setSelectedCompany(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body Content */}
            <div className="p-5 space-y-6">
              {/* Active Disruption Banner if present */}
              {selectedCompany.disruptions && (
                <div className="bg-amber-950/30 border border-amber-500/40 rounded-xl p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-amber-200 text-sm">
                        Active Schedule Disruption: {selectedCompany.disruptions.type.replace('_', ' ')}
                      </div>
                      <div className="text-xs text-amber-300/80 mt-1">
                        {selectedCompany.disruptions.reason}
                      </div>
                      <div className="text-xs text-slate-300 mt-2 flex items-center gap-3 font-mono">
                        <span>Delay: {selectedCompany.disruptions.duration}</span>
                        <span>&middot;</span>
                        <span>Affected: {selectedCompany.disruptions.affectedCount} interviews</span>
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
                      Open Replan Workflow for {selectedCompany.name}
                    </Button>
                  )}
                </div>
              )}

              {/* Quick Metrics Grid */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="card-glass p-3 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] uppercase font-mono text-slate-400">CGPA Cutoff</div>
                  <div className="text-base font-bold text-white font-mono mt-0.5">
                    {selectedCompany.minCgpa.toFixed(2)}
                  </div>
                </div>
                <div className="card-glass p-3 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] uppercase font-mono text-slate-400">Duration</div>
                  <div className="text-base font-bold text-white font-mono mt-0.5">
                    {selectedCompany.interviewDurationMinutes} min
                  </div>
                </div>
                <div className="card-glass p-3 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] uppercase font-mono text-slate-400">Parallel Panels</div>
                  <div className="text-base font-bold text-blue-400 font-mono mt-0.5">
                    {selectedCompany.maxPanels} Panels
                  </div>
                </div>
              </div>

              {/* Shortlist Funnel Progress */}
              <div className="card-glass p-4 rounded-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">Interview Capacity Funnel</span>
                  <span className="font-mono text-slate-400">
                    Day {selectedCompany.placementDay} &middot; {selectedCompany.operatingWindowStart} - {selectedCompany.operatingWindowEnd}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-400 text-[11px]">
                    <span>Shortlisted: {selectedCompany.shortlistedCount}</span>
                    <span className="text-emerald-400">Scheduled: {selectedCompany.scheduledCount}</span>
                    <span className="text-amber-400">
                      Unscheduled: {selectedCompany.unscheduledCount ?? Math.max(0, selectedCompany.shortlistedCount - selectedCompany.scheduledCount)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex">
                    <div
                      className="bg-emerald-500 h-full"
                      style={{
                        width: `${(selectedCompany.scheduledCount / selectedCompany.shortlistedCount) * 100}%`,
                      }}
                    />
                    <div
                      className="bg-amber-500 h-full"
                      style={{
                        width: `${((selectedCompany.unscheduledCount ?? Math.max(0, selectedCompany.shortlistedCount - selectedCompany.scheduledCount)) / selectedCompany.shortlistedCount) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Recruiter & Contact Information */}
              <div className="card-glass p-4 rounded-xl border border-slate-800 space-y-2.5">
                <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-400" />
                  Recruiter Contact & Room Allocation
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                  <div>
                    <span className="text-slate-500 text-[11px] block">Lead POC:</span>
                    <span className="font-medium text-white">Campus Talent Lead</span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[11px] block">Email:</span>
                    <span className="font-mono text-slate-300 text-[11px] truncate block">
                      {`recruiting@${selectedCompany.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[11px] block">Operating Window:</span>
                    <span className="text-white font-mono text-[11px]">
                      {selectedCompany.operatingWindowStart} - {selectedCompany.operatingWindowEnd}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[11px] block">Panel Capacity:</span>
                    <span className="text-white">{selectedCompany.maxPanels} Parallel Rooms</span>
                  </div>
                </div>
              </div>

              {/* Parallel Interview Panels */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
                    Assigned Interview Panels ({selectedCompany.panels?.length || selectedCompany.maxPanels})
                  </h3>
                </div>

                <div className="space-y-2">
                  {selectedCompany.panels && selectedCompany.panels.length > 0 ? (
                    selectedCompany.panels.map((panel) => (
                      <div
                        key={panel.id}
                        className="card-glass p-3 rounded-lg border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold text-white flex items-center gap-2">
                            {panel.name}
                            <span className="text-[11px] font-normal text-slate-400">
                              ({panel.interviewerTitle})
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2 font-mono">
                            <span className="text-blue-400">{panel.roomNumber}</span>
                            <span>&middot;</span>
                            <span>Status: {panel.status}</span>
                          </div>
                        </div>

                        <Badge
                          variant={panel.status === 'Active' ? 'emerald' : panel.status === 'Unavailable' ? 'rose' : 'slate'}
                          size="sm"
                        >
                          {panel.status}
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <div className="card-glass p-3 rounded-lg border border-slate-800 text-xs text-slate-400">
                      Standard {selectedCompany.maxPanels} panels active across designated interview rooms.
                    </div>
                  )}
                </div>
              </div>

              {/* Day Schedule Slots */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
                    Day {selectedCompany.placementDay} Scheduled Slots
                  </h3>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {selectedCompany.schedule?.length || 0} Slots
                  </span>
                </div>

                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {selectedCompany.schedule && selectedCompany.schedule.length > 0 ? (
                    selectedCompany.schedule.map((slot, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-slate-400 text-[11px] w-24">
                            {slot.time}
                          </span>
                          <div>
                            <div className="font-medium text-slate-200">
                              {slot.student}
                              <span className="ml-1.5 text-[10px] text-slate-500 font-mono">
                                ({slot.studentRoll})
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {slot.panel} &middot; {slot.room}
                            </div>
                          </div>
                        </div>

                        <Badge
                          variant={
                            slot.status === 'Completed'
                              ? 'emerald'
                              : slot.status === 'Delayed'
                              ? 'amber'
                              : 'blue'
                          }
                          size="sm"
                        >
                          {slot.status}
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-500 italic py-2">
                      Schedule slots configured dynamically for Day {selectedCompany.placementDay}.
                    </div>
                  )}
                </div>
              </div>

              {/* Operational Constraints */}
              <div className="card-glass p-3.5 rounded-xl border border-slate-800 space-y-1.5 text-xs text-slate-400">
                <div className="font-semibold text-slate-300 text-xs">Operational Constraints</div>
                <p className="text-[11px] leading-relaxed">
                  Strict operating window: {selectedCompany.operatingWindowStart} - {selectedCompany.operatingWindowEnd}. Minimum 15-minute inter-interview buffer required for multi-shortlist candidates.
                </p>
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
                  onClick={() => onNavigate('conflicts')}
                  className="text-xs flex-1"
                >
                  <AlertOctagon className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
                  Check Conflicts
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
