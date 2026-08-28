import { useState, type FormEvent } from 'react';
import { Settings, ShieldCheck, Sliders, CheckCircle2, Save, Calendar, RotateCcw } from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export function SettingsPageView() {
  const [operatingStart, setOperatingStart] = useState('09:00');
  const [operatingEnd, setOperatingEnd] = useState('18:00');
  const [defaultDuration, setDefaultDuration] = useState(45);
  const [bufferTime, setBufferTime] = useState(15);
  const [freezeCompleted, setFreezeCompleted] = useState(true);
  const [enableParallelTiers, setEnableParallelTiers] = useState(true);
  const [saved, setSaved] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleStartNewWeek = async () => {
    if (!confirm('This will archive all current interviews as COMPLETED and start a fresh placement week. Historical data will be preserved. Proceed?')) {
      return;
    }
    setIsResetting(true);
    try {
      const res = await fetch('/api/dataset/start-new-week', { method: 'POST' });
      if (res.ok) {
        alert('New placement week initialized. All previous interviews have been archived.');
        window.location.reload();
      }
    } catch (err) {
      console.error('Failed to start new week:', err);
    } finally {
      setIsResetting(false);
    }
  };

  const handleFullReset = async () => {
    if (!confirm('CRITICAL: This will DELETE ALL DATA including students, companies, and historical weeks. This cannot be undone. Proceed?')) {
      return;
    }
    setIsResetting(true);
    try {
      const res = await fetch('/api/dataset/reset', { method: 'POST' });
      if (res.ok) {
        alert('System reset complete. All data has been purged.');
        window.location.reload();
      }
    } catch (err) {
      console.error('Failed to reset system:', err);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Settings className="w-5 h-5 text-blue-400" />
            System Configuration
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Set operational hours, buffer times, and system rules.
          </p>
        </div>

        <Badge variant="blue" size="md">
          System v1.0.4
        </Badge>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Operating Window Parameters */}
        <Card className="space-y-4">
          <CardHeader
            title="Operational Hours"
            subtitle="Campus interview hours and scheduling thresholds"
            icon={<Sliders className="w-4 h-4 text-blue-400" />}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="text-slate-300 font-semibold block mb-1.5">
                Default Operating Start
              </label>
              <input
                type="text"
                value={operatingStart}
                onChange={(e) => setOperatingStart(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-200 font-mono focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-300 font-semibold block mb-1.5">
                Default Operating End
              </label>
              <input
                type="text"
                value={operatingEnd}
                onChange={(e) => setOperatingEnd(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-200 font-mono focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-300 font-semibold block mb-1.5">
                Default Slot Duration (mins)
              </label>
              <input
                type="number"
                value={defaultDuration}
                onChange={(e) => setDefaultDuration(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-200 font-mono focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-300 font-semibold block mb-1.5">
                Min Buffer Between Slots (mins)
              </label>
              <input
                type="number"
                value={bufferTime}
                onChange={(e) => setBufferTime(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-200 font-mono focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </Card>

        {/* Hard Constraint Invariants */}
        <Card className="space-y-4">
          <CardHeader
            title="Scheduling Rules"
            subtitle="Configure automated adjustment rules"
            icon={<ShieldCheck className="w-4 h-4 text-emerald-400" />}
          />

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800 cursor-pointer">
              <div>
                <span className="font-semibold text-white block">
                  Freeze Completed & Ongoing Interviews
                </span>
                <span className="text-slate-400 text-[11px]">
                  Ensures replanning never modifies interviews already completed or currently in session.
                </span>
              </div>
              <input
                type="checkbox"
                checked={freezeCompleted}
                onChange={(e) => setFreezeCompleted(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 bg-slate-800 border-slate-700 focus:ring-0"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800 cursor-pointer">
              <div>
                <span className="font-semibold text-white block">
                  Allow Parallel Non-Overlapping Tier Streams
                </span>
                <span className="text-slate-400 text-[11px]">
                  Permits different tier interviews on the same day if candidate shortlists don't conflict.
                </span>
              </div>
              <input
                type="checkbox"
                checked={enableParallelTiers}
                onChange={(e) => setEnableParallelTiers(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 bg-slate-800 border-slate-700 focus:ring-0"
              />
            </label>
          </div>
        </Card>

        {/* System Lifecycle & Data Management */}
        <Card className="space-y-4 border-amber-500/20">
          <CardHeader
            title="System Lifecycle & Data Management"
            subtitle="Archive historical weeks and reset operational state"
            icon={<RotateCcw className="w-4 h-4 text-amber-400" />}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2 mb-2">
                  <Calendar className="w-4 h-4 text-blue-400" />
                  Start New Placement Week
                </h4>
                <p className="text-[11px] text-slate-400 leading-relaxed mb-4">
                  Marks all scheduled interviews in the current week as COMPLETED and archives the week.
                  Resets daily state for a fresh placement cycle while preserving history.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleStartNewWeek}
                disabled={isResetting}
                className="w-full border-blue-500/30 text-blue-300 hover:bg-blue-500/10"
              >
                Archive & Start New Week
              </Button>
            </div>

            <div className="p-4 rounded-xl bg-rose-950/10 border border-rose-500/20 flex flex-col justify-between">
              <div>
                <h4 className="text-sm font-bold text-rose-300 flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-4 h-4 text-rose-400" />
                  Full System Reset
                </h4>
                <p className="text-[11px] text-slate-400 leading-relaxed mb-4">
                  Wipes all database tables including students, companies, and all historical weeks.
                  Use only for initial development setup or total data purge.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleFullReset}
                disabled={isResetting}
                className="w-full border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
              >
                Factory Reset (Delete All)
              </Button>
            </div>
          </div>
        </Card>

        {/* Save Bar */}
        <div className="flex items-center justify-end gap-3 pt-2">
          {saved && (
            <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Parameters saved successfully!
            </span>
          )}
          <Button type="submit" variant="primary" size="md" className="text-xs">
            <Save className="w-4 h-4" />
            <span>Save Configuration</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
