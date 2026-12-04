import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  Flag,
  ListTodo,
  Plus,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useResearch } from '../context/ResearchContext';
import { DecisionStatus, ResearchTask } from '../types/research';
import {
  computeOverallProjectCompletion,
  getEffectiveCompletion,
} from '../utils/calculations';
import {
  formatShortDate,
  isTaskOverdue,
  isUpcomingDeadline,
  todayISO,
} from '../utils/dateUtils';
import { DecisionBadge, PriorityBadge, ProgressBar, StatusBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';

interface DashboardPageProps {
  onQuickAddTask: () => void;
  onOpenTask: (taskId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onQuickAddTask,
  onOpenTask,
}) => {
  const { db, updateSettings, updateMilestone } = useResearch();
  const [decisionsModalOpen, setDecisionsModalOpen] = useState(false);

  const [h2Value, setH2Value] = useState('');
  const [h2Status, setH2Status] = useState<DecisionStatus>('Undecided');
  const [biomassValue, setBiomassValue] = useState('');
  const [biomassStatus, setBiomassStatus] = useState<DecisionStatus>('Undecided');
  const [catValue, setCatValue] = useState('');
  const [catStatus, setCatStatus] = useState<DecisionStatus>('Undecided');
  const [metalValue, setMetalValue] = useState('');
  const [metalStatus, setMetalStatus] = useState<DecisionStatus>('Undecided');
  const [safetyStatus, setSafetyStatus] = useState<'Pending PI Review' | 'In Progress' | 'Approved'>('Pending PI Review');

  const stats = useMemo(() => {
    if (!db) return null;
    const tasks = db.tasks;
    const leafTasks = tasks.filter((t) => !tasks.some((o) => o.parentId === t.id));
    const total = leafTasks.length;
    const completed = leafTasks.filter((t) => t.status === 'Completed').length;
    const inProgress = leafTasks.filter((t) => t.status === 'In Progress').length;
    const pending = leafTasks.filter(
      (t) => t.status === 'Not Started' || t.status === 'On Hold' || t.status === 'Under Review'
    ).length;
    const overdue = leafTasks.filter((t) => isTaskOverdue(t.dueDate, t.status)).length;
    const overallPct = computeOverallProjectCompletion(tasks);

    const upcoming = leafTasks
      .filter((t) => isUpcomingDeadline(t.dueDate, t.status, 21) || isTaskOverdue(t.dueDate, t.status))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6);

    const phases = tasks
      .filter((t) => t.parentId === null)
      .sort((a, b) => a.phaseNumber - b.phaseNumber);

    const maxWeek = Math.max(16, ...leafTasks.map((t) => t.endWeek));
    const weeklyData = Array.from({ length: maxWeek }, (_, idx) => {
      const wk = idx + 1;
      const inWeek = leafTasks.filter((t) => t.assignedWeek <= wk && t.endWeek >= wk);
      const doneInWeek = inWeek.filter((t) => t.status === 'Completed').length;
      return {
        week: `W${wk}`,
        planned: inWeek.length,
        completed: doneInWeek,
      };
    });

    return {
      total,
      completed,
      inProgress,
      pending,
      overdue,
      overallPct,
      upcoming,
      phases,
      weeklyData,
    };
  }, [db]);

  if (!db || !stats) return null;

  const openDecisionEditor = () => {
    const d = db.settings.decisions;
    setH2Value(d.hydrogenRichMaterial.value);
    setH2Status(d.hydrogenRichMaterial.status);
    setBiomassValue(d.biomassFeedstock.value);
    setBiomassStatus(d.biomassFeedstock.status);
    setCatValue(d.catalystArchitecture.value);
    setCatStatus(d.catalystArchitecture.status);
    setMetalValue(d.transitionMetals.value);
    setMetalStatus(d.transitionMetals.status);
    setSafetyStatus(d.safetyApprovalStatus);
    setDecisionsModalOpen(true);
  };

  const saveDecisions = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    updateSettings(
      (prev) => ({
        ...prev,
        decisions: {
          ...prev.decisions,
          hydrogenRichMaterial: {
            ...prev.decisions.hydrogenRichMaterial,
            value: h2Value,
            status: h2Status,
            updatedAt: now,
          },
          biomassFeedstock: {
            ...prev.decisions.biomassFeedstock,
            value: biomassValue,
            status: biomassStatus,
            updatedAt: now,
          },
          catalystArchitecture: {
            ...prev.decisions.catalystArchitecture,
            value: catValue,
            status: catStatus,
            updatedAt: now,
          },
          transitionMetals: {
            ...prev.decisions.transitionMetals,
            value: metalValue,
            status: metalStatus,
            updatedAt: now,
          },
          safetyApprovalStatus: safetyStatus,
        },
      }),
      'Updated core research material and catalyst decisions'
    );
    setDecisionsModalOpen(false);
  };

  const { decisions } = db.settings;

  return (
    <div className="space-y-6">
      {/* Project Overview Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              <span>Chemical Engineering Research Project</span>
              <span>•</span>
              <span>Active Workspace</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {db.settings.title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {db.settings.objective}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={openDecisionEditor}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Edit3 className="h-4 w-4" /> Update Material Decisions
            </button>
            <button
              type="button"
              onClick={onQuickAddTask}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" /> Quick Add Task
            </button>
          </div>
        </div>

        {/* Flexible Unfinalized Decisions Grid */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 dark:border-slate-800 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                H₂-Rich Material
              </span>
              <DecisionBadge status={decisions.hydrogenRichMaterial.status} />
            </div>
            <div className="mt-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
              {decisions.hydrogenRichMaterial.value}
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Biomass Feedstock
              </span>
              <DecisionBadge status={decisions.biomassFeedstock.status} />
            </div>
            <div className="mt-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
              {decisions.biomassFeedstock.value}
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Catalyst Strategy
              </span>
              <DecisionBadge status={decisions.catalystArchitecture.status} />
            </div>
            <div className="mt-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
              {decisions.catalystArchitecture.value}
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Transition Metals
              </span>
              <DecisionBadge status={decisions.transitionMetals.status} />
            </div>
            <div className="mt-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
              {decisions.transitionMetals.value}
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Lab & PI Safety
              </span>
              <ShieldAlert className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
              {decisions.safetyApprovalStatus}
            </div>
          </div>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Overall Completion</span>
            <TrendingUp className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {stats.overallPct}%
          </div>
          <div className="mt-2">
            <ProgressBar value={stats.overallPct} size="sm" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Tasks</span>
            <ListTodo className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{stats.total}</div>
          <p className="mt-1 text-xs text-slate-500">Across {stats.phases.length} phases</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.completed}
          </div>
          <p className="mt-1 text-xs text-slate-500">Verified done</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>In Progress</span>
            <Clock className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
            {stats.inProgress}
          </div>
          <p className="mt-1 text-xs text-slate-500">Active work</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending</span>
            <Flag className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-700 dark:text-slate-300">
            {stats.pending}
          </div>
          <p className="mt-1 text-xs text-slate-500">Queued / Hold / Review</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Overdue</span>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {stats.overdue}
          </div>
          <p className="mt-1 text-xs text-slate-500">Past due date</p>
        </div>
      </section>

      {/* Weekly Progress & Phase Progress */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Weekly Progress (Planned vs. Completed)</h3>
              <p className="text-xs text-slate-500">Tasks scheduled per research week</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.weeklyData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="planned" name="Scheduled Tasks" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" name="Completed Tasks" fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <h3 className="mb-3 text-sm font-semibold">Research Phases Progress</h3>
          <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
            {stats.phases.map((phase: ResearchTask) => {
              const pct = getEffectiveCompletion(phase, db.tasks);
              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => onOpenTask(phase.id)}
                  className="block w-full rounded-lg p-1.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {phase.title}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                      {pct}%
                    </span>
                  </div>
                  <ProgressBar value={pct} size="sm" />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Upcoming Deadlines, Milestones, Recent Activity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Upcoming Deadlines */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold">Upcoming & Overdue Deadlines</h3>
          {stats.upcoming.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming deadlines in the next 21 days.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.upcoming.map((task) => {
                const overdue = isTaskOverdue(task.dueDate, task.status);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onOpenTask(task.id)}
                    className="flex w-full items-start justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {task.title}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <StatusBadge status={task.status} />
                        <PriorityBadge priority={task.priority} />
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-[11px] font-medium ${
                        overdue ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'
                      }`}
                    >
                      {formatShortDate(task.dueDate)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Major Research Milestones */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold">
            Major Research Milestones ({db.milestones.filter((m) => m.completed).length}/
            {db.milestones.length})
          </h3>
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {db.milestones.map((ms) => (
              <label
                key={ms.id}
                className="flex cursor-pointer items-start justify-between gap-2 rounded-lg border border-slate-100 p-2.5 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={ms.completed}
                    onChange={(e) =>
                      updateMilestone(ms.id, {
                        completed: e.target.checked,
                        completedDate: e.target.checked ? todayISO() : '',
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
                  />
                  <div>
                    <div
                      className={`text-xs font-medium ${
                        ms.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {ms.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Phase {ms.phaseNumber} • Target: {formatShortDate(ms.targetDate)}
                    </div>
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold">Recent Activity</h3>
          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {db.activityLog.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60"
              >
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="font-semibold uppercase text-sky-600 dark:text-sky-400">
                    {entry.entityType} • {entry.action}
                  </span>
                  <span>{new Date(entry.timestamp).toLocaleDateString()}</span>
                </div>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">{entry.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Update Research Decisions Modal */}
      <Modal
        open={decisionsModalOpen}
        onClose={() => setDecisionsModalOpen(false)}
        title="Update Research Material & Catalyst Decisions"
        subtitle="Update these selections as literature review and PI discussions progress."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={saveDecisions} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Hydrogen-Rich Material</label>
              <input
                type="text"
                value={h2Value}
                onChange={(e) => setH2Value(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select
                value={h2Status}
                onChange={(e) => setH2Status(e.target.value as DecisionStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Undecided">Undecided</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Finalized">Finalized</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Biomass Feedstock</label>
              <input
                type="text"
                value={biomassValue}
                onChange={(e) => setBiomassValue(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select
                value={biomassStatus}
                onChange={(e) => setBiomassStatus(e.target.value as DecisionStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Undecided">Undecided</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Finalized">Finalized</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Catalyst Architecture</label>
              <input
                type="text"
                value={catValue}
                onChange={(e) => setCatValue(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select
                value={catStatus}
                onChange={(e) => setCatStatus(e.target.value as DecisionStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Undecided">Undecided</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Finalized">Finalized</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Transition Metals (if applicable)</label>
              <input
                type="text"
                value={metalValue}
                onChange={(e) => setMetalValue(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select
                value={metalStatus}
                onChange={(e) => setMetalStatus(e.target.value as DecisionStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Undecided">Undecided</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Finalized">Finalized</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">PI & Laboratory Safety Approval Status</label>
            <select
              value={safetyStatus}
              onChange={(e) =>
                setSafetyStatus(e.target.value as 'Pending PI Review' | 'In Progress' | 'Approved')
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Pending PI Review">Pending PI Review</option>
              <option value="In Progress">In Progress</option>
              <option value="Approved">Approved</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setDecisionsModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
            >
              Save Decisions
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
