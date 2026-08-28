import { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
  RotateCcw,
  Building2,
  GraduationCap,
  DoorOpen,
  BarChart3,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Search,
  Sliders,
  Clock,
  Layers,
  ChevronRight,
  ExternalLink,
  Users,
  Compass,
  Cpu,
  Flame,
  Radio,
  FileCheck,
} from 'lucide-react';
import { DashboardTab } from '../layout/Sidebar';

interface LandingPageViewProps {
  onEnterDashboard: (tab?: DashboardTab) => void;
}

export function LandingPageView({ onEnterDashboard }: LandingPageViewProps) {
  const [emailInput, setEmailInput] = useState('');
  const [simulatedDelay, setSimulatedDelay] = useState(false);
  const [activeFeatureTab, setActiveFeatureTab] = useState<'constraint' | 'replan' | 'rooms' | 'metrics'>('constraint');

  const partnerLogos = [
    { name: 'NovaTech', tier: 'Tier-1 Elite', tag: 'Core Eng' },
    { name: 'CloudCore', tier: 'Tier-1 Elite', tag: 'Cloud Infra' },
    { name: 'FinEdge Capital', tier: 'Tier-1 Elite', tag: 'Fintech HFT' },
    { name: 'Apex Systems', tier: 'Tier-2 Priority', tag: 'Enterprise AI' },
    { name: 'Vertex Labs', tier: 'Tier-2 Priority', tag: 'Autonomous' },
    { name: 'DataForge', tier: 'Tier-2 Priority', tag: 'Big Data' },
    { name: 'Quantix Global', tier: 'Tier-3 General', tag: 'Analytics' },
    { name: 'Stripe Tech', tier: 'Tier-1 Elite', tag: 'Payments' },
  ];

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    onEnterDashboard('dashboard');
  };

  return (
    <div className="relative min-h-screen bg-spotlight-theme text-slate-100 overflow-x-hidden stars-bg selection:bg-blue-500 selection:text-white pb-24">
      {/* Radiant Luminous Light Beam & Flare (Piercing upwards behind app showcase) */}
      <div className="hero-light-beam" />
      <div className="hero-light-flare-burst" />

      {/* Floating Top Navigation Pill */}
      <header className="sticky top-4 z-50 max-w-5xl mx-auto px-4 sm:px-6">
        <div className="glass-pill px-4 sm:px-6 py-3 rounded-full flex items-center justify-between border border-blue-500/25 bg-slate-950/80 backdrop-blur-xl shadow-2xl">
          {/* Logo */}
          <div 
            onClick={() => onEnterDashboard('dashboard')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-cyan-400 flex items-center justify-center text-white shadow-lg shadow-blue-500/30 group-hover:scale-105 transition-transform">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-black tracking-tight text-white flex items-center gap-1.5">
                PlacementOS
                <span className="text-[10px] font-mono px-1.5 py-0.2 bg-blue-500/20 text-blue-300 rounded border border-blue-500/30">
                  v2.4
                </span>
              </span>
              <span className="text-[9px] font-mono text-slate-400 -mt-0.5 tracking-wider text-left">
                CAMPUS SCHEDULING SYSTEM
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
            <button
              onClick={() => onEnterDashboard('schedule')}
              className="hover:text-blue-400 transition-colors cursor-pointer"
            >
              Placement Matrix
            </button>
            <button
              onClick={() => onEnterDashboard('replan')}
              className="hover:text-blue-400 transition-colors cursor-pointer flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-amber-400" />
              Schedule Adjustment
            </button>
            <button
              onClick={() => onEnterDashboard('companies')}
              className="hover:text-blue-400 transition-colors cursor-pointer"
            >
              35 Companies
            </button>
            <button
              onClick={() => onEnterDashboard('rooms')}
              className="hover:text-blue-400 transition-colors cursor-pointer"
            >
              20 Interview Rooms
            </button>
            <button
              onClick={() => onEnterDashboard('metrics')}
              className="hover:text-blue-400 transition-colors cursor-pointer"
            >
              Analytics
            </button>
          </nav>

          {/* Primary CTA */}
          <div className="flex items-center gap-2.5">
            <button
              id="landing-header-cta"
              onClick={() => onEnterDashboard('dashboard')}
              className="px-4 py-1.5 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-xs font-bold shadow-lg shadow-blue-500/25 transition-all flex items-center gap-1.5 cursor-pointer hover:scale-105 active:scale-95"
            >
              <span>Enter Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-16 sm:pt-24 pb-12 px-4 sm:px-6 max-w-5xl mx-auto text-center z-10">
        {/* Sparkle Pill */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass-pill border-blue-400/30 text-blue-300 text-xs font-semibold mb-8 animate-pulse shadow-lg shadow-blue-500/10">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>Placement Scheduling System</span>
        </div>

        {/* Hero Title */}
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.1] mb-6">
          The Future of Placement <br className="hidden sm:inline" />
          Scheduling Starts Here <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-indigo-400">
            Reliable Orchestration
          </span>
        </h1>

        {/* Hero Subtitle */}
        <p className="text-sm sm:text-lg text-slate-300 max-w-2xl mx-auto mb-10 leading-relaxed font-normal">
          Orchestrate <span className="text-blue-300 font-semibold">800 candidates</span>,{' '}
          <span className="text-blue-300 font-semibold">35 tier-ranked companies</span>,{' '}
          <span className="text-blue-300 font-semibold">20 physical interview rooms</span>, and{' '}
          <span className="text-blue-300 font-semibold">109 interview panels</span> across 4 high-stakes placement days with zero double-bookings.
        </p>

        {/* Interactive Launch Search Box */}
        <form
          onSubmit={handleLaunch}
          className="max-w-xl mx-auto flex flex-col sm:flex-row items-center gap-2 p-2 rounded-2xl sm:rounded-full bg-slate-900/90 border border-blue-500/30 shadow-2xl shadow-blue-900/40 backdrop-blur-xl mb-14"
        >
          <div className="flex-1 flex items-center gap-3 px-4 w-full">
            <Search className="w-4 h-4 text-blue-400 shrink-0" />
            <input
              type="text"
              placeholder="Enter coordinator email or campus roll ID..."
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full bg-transparent text-xs sm:text-sm text-slate-200 placeholder-slate-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            id="hero-launch-btn"
            className="w-full sm:w-auto px-6 py-3 rounded-xl sm:rounded-full bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-xs sm:text-sm font-bold shadow-lg shadow-blue-500/30 flex items-center justify-center gap-2 transition-all cursor-pointer hover:scale-105 active:scale-95 shrink-0"
          >
            <span>Enter Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Hero App Showcase Frame (Styled like the reference image mockup) */}
        <div className="relative mt-8 max-w-5xl mx-auto rounded-3xl p-1.5 sm:p-2.5 bg-gradient-to-b from-blue-500/40 via-slate-800/60 to-slate-950/80 border border-blue-400/40 shadow-2xl shadow-cyan-500/20 backdrop-blur-2xl">
          {/* Top Window Bar */}
          <div className="rounded-2xl bg-slate-950/90 border border-slate-800/80 p-4 sm:p-6 overflow-hidden">
            {/* Mockup Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-500/80" />
                  <span className="w-3 h-3 rounded-full bg-amber-500/80" />
                  <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
                </div>
                <span className="text-xs font-mono text-slate-400 border-l border-slate-800 pl-3">
                  placement-control-center.live/day-1
                </span>
              </div>

              {/* Status Pills inside mockup */}
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Live Operational: 742 / 800
                </span>
                <button
                  onClick={() => onEnterDashboard('dashboard')}
                  className="px-3 py-1 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-semibold hover:bg-blue-600/30 transition-all flex items-center gap-1 cursor-pointer"
                >
                  <span>Full Screen</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Mockup Dashboard Content */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 text-left">
              {/* Left Column: Quick KPI Summary */}
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Scheduled Slots</span>
                    <span className="text-emerald-400 font-mono font-bold">+92.8%</span>
                  </div>
                  <div className="text-2xl font-black text-white mt-1 font-mono">
                    742 / 800
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full mt-3 overflow-hidden">
                    <div className="bg-gradient-to-r from-blue-500 to-emerald-400 h-full rounded-full w-[92.8%]" />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Chambers Active</span>
                    <span className="text-blue-400 font-mono">17 / 20 Avail</span>
                  </div>
                  <div className="text-2xl font-black text-white mt-1 font-mono">
                    20 Rooms
                  </div>
                  <div className="flex gap-1 mt-2.5">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-2 flex-1 rounded-sm ${
                          i === 6 ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Quick Simulation Trigger */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-900/30 to-indigo-900/20 border border-blue-500/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-300 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                      Smart Schedule Adjuster
                    </span>
                    <span className="text-[10px] font-mono bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded">
                      Adjustment Rate: &lt;2.5%
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
                    Test how the scheduler resolves a sudden 2-hour flight delay for NovaTech.
                  </p>
                  <button
                    onClick={() => {
                      setSimulatedDelay(!simulatedDelay);
                    }}
                    className={`mt-3 w-full py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      simulatedDelay
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-500/20'
                    }`}
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${simulatedDelay ? 'text-emerald-300' : ''}`} />
                    <span>{simulatedDelay ? 'Schedule Repaired (18 Slots Moved)' : 'Simulate 2-Hr Flight Delay'}</span>
                  </button>
                </div>
              </div>

              {/* Middle & Right: Live Schedule Matrix & Timeline Visual */}
              <div className="md:col-span-2 space-y-4">
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 h-full flex flex-col justify-between">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>Live Chamber Dispatch Timeline</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          Day 1 &middot; Morning Batch
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Parallel interview panels across Tier-1 and Tier-2 organizations
                      </p>
                    </div>

                    <button
                      onClick={() => onEnterDashboard('schedule')}
                      className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <span>Explore Matrix</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Visual Timeline Rows */}
                  <div className="space-y-2.5 my-3">
                    {[
                      {
                        company: 'NovaTech',
                        tier: 'Tier 1',
                        slots: '09:00 - 11:30',
                        room: 'Room 101-104',
                        panels: 4,
                        barWidth: simulatedDelay ? 'w-4/5 ml-12 bg-amber-500' : 'w-full bg-blue-500',
                        status: simulatedDelay ? 'Re-slotted (+2h)' : 'Running',
                      },
                      {
                        company: 'CloudCore',
                        tier: 'Tier 1',
                        slots: '09:30 - 13:00',
                        room: 'Room 105-108',
                        panels: 3,
                        barWidth: 'w-full bg-cyan-500',
                        status: 'Running',
                      },
                      {
                        company: 'FinEdge Capital',
                        tier: 'Tier 1',
                        slots: '10:00 - 14:00',
                        room: 'Room 109-112',
                        panels: 4,
                        barWidth: 'w-11/12 bg-indigo-500',
                        status: 'Running',
                      },
                      {
                        company: 'Apex Systems',
                        tier: 'Tier 2',
                        slots: '11:00 - 15:30',
                        room: 'Room 113-116',
                        panels: 3,
                        barWidth: 'w-4/5 bg-purple-500',
                        status: 'Queued',
                      },
                    ].map((row, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">{row.company}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
                              {row.tier}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">{row.room}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono text-slate-400">{row.slots}</span>
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                              row.status.includes('Re-slotted')
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            }`}>
                              {row.status}
                            </span>
                          </div>
                        </div>

                        {/* Bar */}
                        <div className="w-full bg-slate-800/80 h-2 rounded-full overflow-hidden flex">
                          <div className={`h-full rounded-full transition-all duration-500 ${row.barWidth}`} />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Card Footer CTA */}
                  <div className="pt-2 flex items-center justify-between border-t border-slate-800">
                    <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Zero candidate overlaps verified
                    </span>
                    <button
                      onClick={() => onEnterDashboard('dashboard')}
                      className="text-xs font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer"
                    >
                      Enter Dashboard <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recruiter & Partner Trust Section */}
      <section className="py-12 border-y border-slate-800/70 bg-slate-950/40 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <p className="text-xs font-mono uppercase tracking-widest text-slate-400 mb-8 font-semibold">
            Trusted by premier engineering institutions & top tier-1 recruiters worldwide
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4 items-center">
            {partnerLogos.map((partner, idx) => (
              <div
                key={idx}
                onClick={() => onEnterDashboard('companies')}
                className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-blue-500/40 hover:bg-slate-900 transition-all cursor-pointer group flex flex-col items-center justify-center text-center"
              >
                <div className="w-8 h-8 rounded-lg bg-blue-950/80 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-2 group-hover:scale-110 transition-transform">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="text-xs font-bold text-white group-hover:text-blue-300 transition-colors">
                  {partner.name}
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {partner.tag}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Key Feature Bento Grid Section (Matching Reference Image Layout) */}
      <section className="py-20 px-4 sm:px-6 max-w-6xl mx-auto relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-14">
          {/* Key Feature Pill */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass-pill border-blue-400/30 text-blue-300 text-xs font-semibold mb-4">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Key features</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight mb-4">
            Do less manual firefighting. <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-indigo-300">
              Get 100% schedule fulfillment.
            </span>
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            Engineered for high-throughput placement cells managing simultaneous multi-company interviews, strict CGPA cutoffs, and sudden operational disruptions.
          </p>
        </div>

        {/* 4 Bento Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Deterministic Constraint Solver */}
          <div
            id="feature-card-constraint"
            onClick={() => onEnterDashboard('schedule')}
            className="group p-6 sm:p-8 rounded-3xl card-glass border border-blue-500/20 hover:border-blue-400/50 transition-all duration-300 flex flex-col justify-between cursor-pointer hover:shadow-2xl hover:shadow-blue-900/30"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 mb-6 group-hover:scale-110 transition-transform">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2.5 group-hover:text-blue-300 transition-colors">
                Smart Constraint Validation
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6">
                Enforces zero candidate double-bookings, company operating windows, interview panel availability, and room capacity limits.
              </p>
            </div>

            {/* Visual Widget 1 */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/90 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-mono">Multi-Constraint Validation</span>
                <span className="text-emerald-400 font-bold font-mono">100% Passed</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="font-bold text-white font-mono">800</div>
                  <div className="text-[10px] text-slate-400">Students</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="font-bold text-emerald-400 font-mono">0</div>
                  <div className="text-[10px] text-slate-400">Overlaps</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="font-bold text-blue-400 font-mono">97</div>
                  <div className="text-[10px] text-slate-400">Panels</div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Minimal-Disruption Replan AI */}
          <div
            id="feature-card-replan"
            onClick={() => onEnterDashboard('replan')}
            className="group p-6 sm:p-8 rounded-3xl card-glass border border-amber-500/20 hover:border-amber-400/50 transition-all duration-300 flex flex-col justify-between cursor-pointer hover:shadow-2xl hover:shadow-amber-900/30"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-6 group-hover:scale-110 transition-transform">
                <RotateCcw className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2.5 group-hover:text-amber-300 transition-colors">
                Smart Schedule Adjustments
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6">
                When a recruiter arrives 2 hours late or a room becomes unavailable, the system repairs the timetable with minimal impact.
              </p>
            </div>

            {/* Visual Widget 2 */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/90 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-mono">Replan Stability Score</span>
                <span className="text-amber-300 font-bold font-mono">97.6% Invariant</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                <span className="text-amber-200 font-medium">Flight Delay Repair</span>
                <span className="font-mono text-amber-300 font-bold">18 moved / 724 intact</span>
              </div>
            </div>
          </div>

          {/* Card 3: 20 Physical Chambers & 97 Panels */}
          <div
            id="feature-card-rooms"
            onClick={() => onEnterDashboard('rooms')}
            className="group p-6 sm:p-8 rounded-3xl card-glass border border-purple-500/20 hover:border-purple-400/50 transition-all duration-300 flex flex-col justify-between cursor-pointer hover:shadow-2xl hover:shadow-purple-900/30"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400 mb-6 group-hover:scale-110 transition-transform">
                <DoorOpen className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2.5 group-hover:text-purple-300 transition-colors">
                Chamber & Panel Telemetry
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6">
                Live dispatch grid across 20 interview rooms with buffer time calculations, panel availability shifts, and physical walk-time constraints between buildings.
              </p>
            </div>

            {/* Visual Widget 3 */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/90">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-slate-400 font-mono">Room Allocation Grid</span>
                <span className="text-purple-300 font-bold font-mono">20 / 20 Operational</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {['R101', 'R102', 'R103', 'R104', 'R105', 'R106', 'R107', 'R108', 'R109', 'R110'].map(
                  (rm, i) => (
                    <div
                      key={rm}
                      className={`p-1 text-center rounded text-[10px] font-mono font-bold ${
                        i === 6 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-blue-600/20 text-blue-300 border border-blue-500/20'
                      }`}
                    >
                      {rm}
                    </div>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Card 4: Bottleneck Attribution & Analytics */}
          <div
            id="feature-card-metrics"
            onClick={() => onEnterDashboard('metrics')}
            className="group p-6 sm:p-8 rounded-3xl card-glass border border-emerald-500/20 hover:border-emerald-400/50 transition-all duration-300 flex flex-col justify-between cursor-pointer hover:shadow-2xl hover:shadow-emerald-900/30"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-6 group-hover:scale-110 transition-transform">
                <BarChart3 className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2.5 group-hover:text-emerald-300 transition-colors">
                Issue Identification & Analysis
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6">
                Understand exactly why candidates remain unscheduled—whether due to CGPA cutoffs, company panel limits, or day slot exhaustion.
              </p>
            </div>

            {/* Visual Widget 4 */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/90 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-mono">Unscheduled Analysis</span>
                <span className="text-slate-300 font-bold font-mono">38 remaining</span>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between text-slate-400">
                  <span>CGPA Threshold Disqualification</span>
                  <span className="font-mono text-white">22</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Operating Window Exhaustion</span>
                  <span className="font-mono text-white">16</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="py-16 px-4 sm:px-6 max-w-5xl mx-auto">
        <div className="p-8 sm:p-12 rounded-3xl bg-gradient-to-r from-blue-900/40 via-indigo-950/60 to-slate-950/90 border border-blue-500/30 shadow-2xl text-center relative overflow-hidden">
          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-300 mx-auto">
              <Cpu className="w-6 h-6" />
            </div>

            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              Ready to manage your college placement week?
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Access the placement coordinator dashboard immediately. Zero setup, pre-loaded with full placement datasets for 800 candidates.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                id="footer-launch-dashboard-btn"
                onClick={() => onEnterDashboard('dashboard')}
                className="px-8 py-3.5 rounded-full bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-sm font-bold shadow-lg shadow-blue-500/30 flex items-center gap-2 transition-all cursor-pointer hover:scale-105 active:scale-95"
              >
                <span>Enter Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => onEnterDashboard('schedule')}
                className="px-6 py-3.5 rounded-full bg-slate-900/90 border border-slate-700 hover:border-slate-500 text-slate-200 text-sm font-semibold transition-all cursor-pointer"
              >
                View Placement Timetable
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="pt-8 pb-6 border-t border-slate-900 text-center text-xs text-slate-500">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-400">Placement Week Scheduler</span>
            <span>&middot;</span>
            <span>Coordinator Platform</span>
          </div>
          <div className="flex items-center gap-4 text-slate-400">
            <button onClick={() => onEnterDashboard('dashboard')} className="hover:text-white cursor-pointer">
              Dashboard
            </button>
            <button onClick={() => onEnterDashboard('schedule')} className="hover:text-white cursor-pointer">
              Schedule
            </button>
            <button onClick={() => onEnterDashboard('conflicts')} className="hover:text-white cursor-pointer">
              Conflicts
            </button>
            <button onClick={() => onEnterDashboard('replan')} className="hover:text-white cursor-pointer">
              Schedule Adjustment
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
