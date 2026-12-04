import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Info,
  Plus,
} from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { ResearchTask } from '../types/research';
import { getEffectiveCompletion } from '../utils/calculations';
import { formatShortDate } from '../utils/dateUtils';
import { PriorityBadge, ProgressBar, StatusBadge } from '../components/ui/Badges';

interface RoadmapPageProps {
  onOpenTask: (taskId: string) => void;
  onCreateTask: (parentId: string | null, phaseNumber: number) => void;
}

export const RoadmapPage: React.FC<RoadmapPageProps> = ({
  onOpenTask,
  onCreateTask,
}) => {
  const { db, updateTask } = useResearch();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    'phase-1': true,
    'phase-2': true,
    'phase-3': true,
  });

  if (!db) return null;

  const majorPhases = db.tasks
    .filter((t) => t.parentId === null)
    .sort((a, b) => a.phaseNumber - b.phaseNumber || a.order - b.order);

  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    majorPhases.forEach((p) => {
      next[p.id] = true;
    });
    setExpanded(next);
  };

  const collapseAll = () => setExpanded({});

  const renderSubtaskRows = (parentId: string, depth = 1): React.ReactNode => {
    const children = db.tasks
      .filter((t) => t.parentId === parentId)
      .sort((a, b) => a.order - b.order);

    return children.map((sub: ResearchTask) => {
      const nested = db.tasks.filter((t) => t.parentId === sub.id);
      return (
        <React.Fragment key={sub.id}>
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 py-2.5 pr-4 hover:bg-slate-50 dark:border-slate-800/80 dark:hover:bg-slate-800/40"
            style={{ paddingLeft: `${depth * 24 + 16}px` }}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <input
                type="checkbox"
                checked={sub.status === 'Completed'}
                onChange={(e) =>
                  updateTask(sub.id, {
                    status: e.target.checked ? 'Completed' : 'Not Started',
                    completionPercentage: e.target.checked ? 100 : 0,
                  })
                }
                className="h-4 w-4 shrink-0 rounded accent-sky-600"
                aria-label={`Mark ${sub.title} completed`}
              />
              <button
                type="button"
                onClick={() => onOpenTask(sub.id)}
                className={`truncate text-left text-sm hover:text-sky-600 ${
                  sub.status === 'Completed'
                    ? 'line-through text-slate-400'
                    : 'font-medium text-slate-800 dark:text-slate-200'
                }`}
              >
                {sub.title}
              </button>
              {nested.length > 0 && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800">
                  {nested.length} nested
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="text-xs text-slate-500">
                W{sub.assignedWeek} • Due {formatShortDate(sub.dueDate)}
              </span>
              <PriorityBadge priority={sub.priority} />
              <StatusBadge status={sub.status} />
              <button
                type="button"
                onClick={() => onCreateTask(sub.id, sub.phaseNumber)}
                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700"
                title="Add nested subtask"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          {nested.length > 0 && renderSubtaskRows(sub.id, depth + 1)}
        </React.Fragment>
      );
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Research Roadmap (Phases 1–{majorPhases.length})</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Expand any research phase to manage subtasks, log progress, or add new phases.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            Collapse All
          </button>
          <button
            type="button"
            onClick={() => onCreateTask(null, majorPhases.length + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" /> Add Major Phase / Task
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {majorPhases.map((phase) => {
          const isOpen = Boolean(expanded[phase.id]);
          const subtasks = db.tasks.filter((t) => t.parentId === phase.id);
          const doneCount = subtasks.filter((s) => s.status === 'Completed').length;
          const pct = getEffectiveCompletion(phase, db.tasks);

          return (
            <div
              key={phase.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleExpand(phase.id)}
                    className="mt-0.5 rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label={isOpen ? 'Collapse phase' : 'Expand phase'}
                  >
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenTask(phase.id)}
                        className="text-left text-sm font-bold text-slate-900 hover:text-sky-600 dark:text-slate-100 sm:text-base"
                      >
                        {phase.title}
                      </button>
                      <StatusBadge status={phase.status} />
                      <PriorityBadge priority={phase.priority} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {phase.description}
                    </p>
                    {phase.phaseNumber === 6 && (
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        <Info className="h-3.5 w-3.5 shrink-0" />
                        Safety Note: All reactor setups & operating procedures require PI and lab safety approval.
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4">
                  <div className="w-36">
                    <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                      <span>
                        {doneCount}/{subtasks.length} tasks
                      </span>
                      <span className="font-semibold tabular-nums">{pct}%</span>
                    </div>
                    <ProgressBar value={pct} size="sm" />
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <div>
                      W{phase.assignedWeek}–W{phase.endWeek}
                    </div>
                    <div>{formatShortDate(phase.dueDate)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCreateTask(phase.id, phase.phaseNumber)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> Subtask
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-950/30">
                  {subtasks.length === 0 ? (
                    <div className="px-10 py-3 text-xs text-slate-500">
                      No subtasks under this phase yet.
                    </div>
                  ) : (
                    renderSubtaskRows(phase.id, 1)
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
