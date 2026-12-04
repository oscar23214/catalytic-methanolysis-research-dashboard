import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Diamond,
  GanttChart,
} from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { getEffectiveCompletion } from '../utils/calculations';
import { addDaysISO, isTaskOverdue, weekToStartEndDates } from '../utils/dateUtils';
import { StatusBadge } from '../components/ui/Badges';

interface TimelinePageProps {
  onOpenTask: (taskId: string) => void;
}

export const TimelinePage: React.FC<TimelinePageProps> = ({ onOpenTask }) => {
  const { db, updateTask, shiftProjectStartDate } = useResearch();
  const [viewMode, setViewMode] = useState<'gantt' | 'calendar'>('gantt');
  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>({
    'phase-1': true,
    'phase-2': true,
    'phase-3': true,
  });
  const [startDateInput, setStartDateInput] = useState(db?.settings.startDate ?? '');
  const [shiftDatesOnChange, setShiftDatesOnChange] = useState(true);
  const [calendarMonth, setCalendarMonth] = useState<string>(
    (db?.settings.startDate ?? new Date().toISOString().slice(0, 10)).slice(0, 7)
  );

  const majorPhases = useMemo(() => {
    if (!db) return [];
    return db.tasks
      .filter((t) => t.parentId === null)
      .sort((a, b) => a.phaseNumber - b.phaseNumber);
  }, [db]);

  if (!db) return null;

  const totalWeeks = Math.max(
    16,
    ...db.tasks.map((t) => t.endWeek)
  );
  const weekNumbers = Array.from({ length: totalWeeks }, (_, i) => i + 1);

  const moveTaskByWeeks = (taskId: string, delta: number) => {
    const t = db.tasks.find((item) => item.id === taskId);
    if (!t) return;
    const nextStartWk = Math.max(1, t.assignedWeek + delta);
    const span = Math.max(0, t.endWeek - t.assignedWeek);
    const nextEndWk = nextStartWk + span;
    const dates = weekToStartEndDates(db.settings.startDate, nextStartWk, nextEndWk);
    updateTask(
      t.id,
      {
        assignedWeek: nextStartWk,
        endWeek: nextEndWk,
        startDate: dates.startDate,
        dueDate: dates.dueDate,
      },
      `Moved schedule to Week ${nextStartWk}${nextEndWk > nextStartWk ? `–${nextEndWk}` : ''}`
    );
  };

  // Calendar grid computation
  const [calYearStr, calMonthStr] = calendarMonth.split('-');
  const calYear = Number(calYearStr);
  const calMonthIdx = Number(calMonthStr) - 1;
  const firstDayOfMonth = new Date(calYear, calMonthIdx, 1);
  const startOffset = firstDayOfMonth.getDay(); // 0=Sun
  const daysInMonth = new Date(calYear, calMonthIdx + 1, 0).getDate();

  const shiftMonth = (delta: number) => {
    const d = new Date(calYear, calMonthIdx + delta, 1);
    setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Weekly Research Timeline & Gantt Schedule</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Adjust project start date, move tasks between weeks, and monitor dependencies & milestones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('gantt')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              viewMode === 'gantt'
                ? 'bg-sky-600 text-white'
                : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <GanttChart className="h-4 w-4" /> Gantt View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              viewMode === 'calendar'
                ? 'bg-sky-600 text-white'
                : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <CalendarIcon className="h-4 w-4" /> Calendar View
          </button>
        </div>
      </div>

      {/* Editable Project Start Date Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Project Start Date:
          </label>
          <input
            type="date"
            value={startDateInput || db.settings.startDate}
            onChange={(e) => setStartDateInput(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={shiftDatesOnChange}
              onChange={(e) => setShiftDatesOnChange(e.target.checked)}
              className="rounded accent-sky-600"
            />
            Shift existing task dates proportionally
          </label>
          <button
            type="button"
            onClick={() => {
              if (startDateInput) shiftProjectStartDate(startDateInput, shiftDatesOnChange);
            }}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 dark:bg-sky-600 dark:hover:bg-sky-700"
          >
            Apply Start Date
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Planned / In Progress
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Completed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Delayed / Overdue
          </span>
          <span className="inline-flex items-center gap-1">
            <Diamond className="h-3 w-3 text-amber-500" /> Milestone
          </span>
        </div>
      </div>

      {viewMode === 'gantt' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
                  <th className="w-80 px-4 py-3 text-left font-semibold">Research Phase / Task</th>
                  <th className="w-28 px-2 py-3 text-center font-semibold">Move Week</th>
                  <th className="w-36 px-2 py-3 text-left font-semibold">Dates</th>
                  {weekNumbers.map((wk) => {
                    const wkStart = addDaysISO(db.settings.startDate, (wk - 1) * 7);
                    return (
                      <th
                        key={wk}
                        className="min-w-[44px] border-l border-slate-200 px-1 py-2 text-center font-semibold dark:border-slate-800"
                        title={`Week ${wk} starts ${wkStart}`}
                      >
                        <div>W{wk}</div>
                        <div className="text-[9px] font-normal text-slate-400">
                          {wkStart.slice(5)}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {majorPhases.map((phase) => {
                  const isExpanded = Boolean(expandedPhases[phase.id]);
                  const subtasks = db.tasks
                    .filter((t) => t.parentId === phase.id)
                    .sort((a, b) => a.order - b.order);
                  const phasePct = getEffectiveCompletion(phase, db.tasks);
                  const phaseOverdue = isTaskOverdue(phase.dueDate, phase.status);

                  return (
                    <React.Fragment key={phase.id}>
                      <tr className="bg-slate-50/70 font-semibold dark:bg-slate-800/30">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedPhases((p) => ({ ...p, [phase.id]: !p[phase.id] }))
                              }
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenTask(phase.id)}
                              className="truncate text-left hover:text-sky-600"
                            >
                              {phase.title}
                            </button>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveTaskByWeeks(phase.id, -1)}
                              className="rounded border border-slate-300 p-1 hover:bg-white dark:border-slate-700"
                              title="Move earlier by 1 week"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveTaskByWeeks(phase.id, 1)}
                              className="rounded border border-slate-300 p-1 hover:bg-white dark:border-slate-700"
                              title="Move later by 1 week"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-2 py-2.5 text-[11px] font-normal text-slate-500">
                          {phase.startDate} → {phase.dueDate}
                        </td>
                        {weekNumbers.map((wk) => {
                          const active = wk >= phase.assignedWeek && wk <= phase.endWeek;
                          return (
                            <td
                              key={wk}
                              className="border-l border-slate-200/70 p-0.5 dark:border-slate-800/70"
                            >
                              {active && (
                                <div
                                  className={`h-5 rounded-sm text-center text-[10px] leading-5 text-white ${
                                    phase.status === 'Completed'
                                      ? 'bg-emerald-500'
                                      : phaseOverdue
                                      ? 'bg-rose-500'
                                      : 'bg-sky-600'
                                  }`}
                                  title={`${phase.title}: ${phasePct}%`}
                                >
                                  {wk === phase.assignedWeek ? `${phasePct}%` : ''}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {isExpanded &&
                        subtasks.map((sub) => {
                          const subOverdue = isTaskOverdue(sub.dueDate, sub.status);
                          return (
                            <tr key={sub.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/20">
                              <td className="py-2 pl-9 pr-3">
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onOpenTask(sub.id)}
                                    className="truncate text-left text-slate-700 hover:text-sky-600 dark:text-slate-300"
                                  >
                                    {sub.title}
                                  </button>
                                  {sub.dependencies.length > 0 && (
                                    <span
                                      className="shrink-0 rounded bg-slate-100 px-1 text-[10px] text-slate-500 dark:bg-slate-800"
                                      title="Has prerequisite dependencies"
                                    >
                                      dep:{sub.dependencies.length}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-2 py-2 text-center">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => moveTaskByWeeks(sub.id, -1)}
                                    className="rounded border border-slate-200 p-0.5 hover:bg-slate-100 dark:border-slate-700"
                                    title="Move earlier 1 week"
                                  >
                                    <ArrowLeft className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => moveTaskByWeeks(sub.id, 1)}
                                    className="rounded border border-slate-200 p-0.5 hover:bg-slate-100 dark:border-slate-700"
                                    title="Move later 1 week"
                                  >
                                    <ArrowRight className="h-3 w-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-2 py-2 text-[11px] text-slate-500">
                                <input
                                  type="date"
                                  value={sub.dueDate}
                                  onChange={(e) => updateTask(sub.id, { dueDate: e.target.value })}
                                  className="rounded border border-slate-200 bg-transparent px-1 py-0.5 text-[11px] dark:border-slate-700"
                                />
                              </td>
                              {weekNumbers.map((wk) => {
                                const active = wk >= sub.assignedWeek && wk <= sub.endWeek;
                                return (
                                  <td
                                    key={wk}
                                    className="border-l border-slate-100 p-0.5 dark:border-slate-800/60"
                                  >
                                    {active && (
                                      <div
                                        className={`h-3.5 rounded-sm ${
                                          sub.status === 'Completed'
                                            ? 'bg-emerald-400'
                                            : subOverdue
                                            ? 'bg-rose-400'
                                            : 'bg-sky-400'
                                        }`}
                                      />
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Calendar View */
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
            >
              Previous Month
            </button>
            <h3 className="text-base font-bold">
              {firstDayOfMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h3>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
            >
              Next Month
            </button>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-2">
            {Array.from({ length: startOffset }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[96px] rounded-lg bg-slate-50/50 dark:bg-slate-950/30" />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const dayNum = i + 1;
              const iso = `${calendarMonth}-${String(dayNum).padStart(2, '0')}`;
              const dueTasks = db.tasks.filter((t) => t.dueDate === iso);
              const dueMilestones = db.milestones.filter((m) => m.targetDate === iso);

              return (
                <div
                  key={iso}
                  className="min-h-[96px] rounded-lg border border-slate-200 p-1.5 text-left dark:border-slate-800"
                >
                  <div className="mb-1 text-[11px] font-semibold text-slate-500">{dayNum}</div>
                  <div className="space-y-1">
                    {dueMilestones.map((ms) => (
                      <div
                        key={ms.id}
                        className="flex items-center gap-1 truncate rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                        title={`Milestone: ${ms.title}`}
                      >
                        <CheckCircle2 className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{ms.title}</span>
                      </div>
                    ))}
                    {dueTasks.slice(0, 3).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onOpenTask(t.id)}
                        className="block w-full truncate rounded bg-sky-50 px-1.5 py-0.5 text-left text-[10px] font-medium text-sky-800 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-200"
                        title={t.title}
                      >
                        {t.title}
                      </button>
                    ))}
                    {dueTasks.length > 3 && (
                      <div className="text-[10px] text-slate-400">+{dueTasks.length - 3} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Milestones timeline summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-sm font-semibold">Research Milestones Schedule</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {db.milestones.map((ms) => (
            <div
              key={ms.id}
              className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800"
            >
              <div>
                <div className="font-semibold">{ms.title}</div>
                <div className="text-slate-500">
                  Phase {ms.phaseNumber} • Target: {ms.targetDate}
                </div>
              </div>
              <StatusBadge status={ms.completed ? 'Completed' : 'Not Started'} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
