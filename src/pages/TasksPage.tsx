import React, { useMemo, useState } from 'react';
import { Download, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { PriorityLevel, ResearchTask, TaskStatus } from '../types/research';
import { getEffectiveCompletion } from '../utils/calculations';
import { downloadTextFile, toCsv } from '../utils/csvUtils';
import { formatShortDate, isTaskOverdue } from '../utils/dateUtils';
import { PriorityBadge, ProgressBar } from '../components/ui/Badges';

interface TasksPageProps {
  onOpenTask: (taskId: string) => void;
  onEditTask: (task: ResearchTask) => void;
  onCreateTask: () => void;
}

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

const STATUSES: TaskStatus[] = ['Not Started', 'In Progress', 'Under Review', 'Completed', 'On Hold'];
const PRIORITIES: PriorityLevel[] = ['Low', 'Medium', 'High', 'Critical'];

export const TasksPage: React.FC<TasksPageProps> = ({
  onOpenTask,
  onEditTask,
  onCreateTask,
}) => {
  const { db, updateTask, deleteTask } = useResearch();

  const [search, setSearch] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [weekFilter, setWeekFilter] = useState<string>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'major' | 'subtasks' | 'overdue'>('all');
  const [sortBy, setSortBy] = useState<'phase' | 'deadline' | 'priority' | 'status' | 'week'>('phase');

  const filteredTasks = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();

    const list = db.tasks.filter((t) => {
      if (scopeFilter === 'major' && t.parentId !== null) return false;
      if (scopeFilter === 'subtasks' && t.parentId === null) return false;
      if (scopeFilter === 'overdue' && !isTaskOverdue(t.dueDate, t.status)) return false;
      if (phaseFilter !== 'all' && t.phaseNumber !== Number(phaseFilter)) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (weekFilter !== 'all') {
        const wk = Number(weekFilter);
        if (!(t.assignedWeek <= wk && t.endWeek >= wk)) return false;
      }
      if (q) {
        const hay = `${t.title} ${t.description} ${t.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'deadline') return a.dueDate.localeCompare(b.dueDate);
      if (sortBy === 'priority') return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
      if (sortBy === 'status') return a.status.localeCompare(b.status);
      if (sortBy === 'week') return a.assignedWeek - b.assignedWeek || a.phaseNumber - b.phaseNumber;
      return a.phaseNumber - b.phaseNumber || (a.parentId === null ? -1 : 1) || a.order - b.order;
    });
  }, [db, search, phaseFilter, statusFilter, priorityFilter, weekFilter, scopeFilter, sortBy]);

  if (!db) return null;

  const phases = Array.from(new Set(db.tasks.map((t) => t.phaseNumber))).sort((a, b) => a - b);
  const weeks = Array.from(new Set(db.tasks.map((t) => t.assignedWeek))).sort((a, b) => a - b);

  const handleExportCsv = () => {
    const csv = toCsv(
      filteredTasks.map((t) => ({
        id: t.id,
        phaseNumber: t.phaseNumber,
        type: t.parentId ? 'Subtask' : 'Major Phase',
        title: t.title,
        assignedWeek: `W${t.assignedWeek}${t.endWeek > t.assignedWeek ? `-W${t.endWeek}` : ''}`,
        startDate: t.startDate,
        dueDate: t.dueDate,
        actualCompletionDate: t.actualCompletionDate,
        priority: t.priority,
        status: t.status,
        completionPercentage: getEffectiveCompletion(t, db.tasks),
        estimatedHours: t.estimatedHours,
        actualHours: t.actualHours,
        notes: t.notes,
      })),
      [
        { key: 'id', header: 'ID' },
        { key: 'phaseNumber', header: 'Phase' },
        { key: 'type', header: 'Type' },
        { key: 'title', header: 'Title' },
        { key: 'assignedWeek', header: 'Assigned Week' },
        { key: 'startDate', header: 'Start Date' },
        { key: 'dueDate', header: 'Due Date' },
        { key: 'actualCompletionDate', header: 'Actual Completion Date' },
        { key: 'priority', header: 'Priority' },
        { key: 'status', header: 'Status' },
        { key: 'completionPercentage', header: 'Completion %' },
        { key: 'estimatedHours', header: 'Estimated Hours' },
        { key: 'actualHours', header: 'Actual Hours' },
        { key: 'notes', header: 'Notes' },
      ]
    );
    downloadTextFile('research-tasks.csv', csv, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Project Task Manager</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Filter, sort, edit statuses, and open any task for subtasks, activities, notes, and DOIs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button
            type="button"
            onClick={onCreateTask}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" /> Add Task
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-7">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks, notes, descriptions..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <select
          value={scopeFilter}
          onChange={(e) =>
            setScopeFilter(e.target.value as 'all' | 'major' | 'subtasks' | 'overdue')
          }
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All Levels</option>
          <option value="major">Major Phases Only</option>
          <option value="subtasks">Subtasks Only</option>
          <option value="overdue">Overdue Only</option>
        </select>

        <select
          value={phaseFilter}
          onChange={(e) => setPhaseFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All Phases</option>
          {phases.map((p) => (
            <option key={p} value={p}>
              Phase {p}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={weekFilter}
            onChange={(e) => setWeekFilter(e.target.value)}
            className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">Any Wk</option>
            {weeks.map((w) => (
              <option key={w} value={w}>
                W{w}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'phase' | 'deadline' | 'priority' | 'status' | 'week')
            }
            className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            title="Sort tasks"
          >
            <option value="phase">Sort: Phase</option>
            <option value="deadline">Sort: Deadline</option>
            <option value="priority">Sort: Priority</option>
            <option value="status">Sort: Status</option>
            <option value="week">Sort: Week</option>
          </select>
        </div>
      </div>

      {/* Tasks Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Phase</th>
                <th className="px-4 py-3">Task / Subtask</th>
                <th className="px-4 py-3">Week</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="w-36 px-4 py-3">Progress</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No tasks match your current filters.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => {
                  const pct = getEffectiveCompletion(task, db.tasks);
                  const overdue = isTaskOverdue(task.dueDate, task.status);
                  return (
                    <tr
                      key={task.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2.5 font-semibold text-slate-600 dark:text-slate-300">
                        P{task.phaseNumber}
                      </td>
                      <td className="max-w-xs px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenTask(task.id)}
                          className="text-left hover:text-sky-600"
                        >
                          <div
                            className={`font-medium ${
                              task.parentId === null
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {task.parentId === null ? '' : '↳ '}
                            {task.title}
                          </div>
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-600 dark:text-slate-400">
                        W{task.assignedWeek}
                        {task.endWeek > task.assignedWeek ? `–${task.endWeek}` : ''}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-2.5 ${
                          overdue
                            ? 'font-semibold text-rose-600 dark:text-rose-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {formatShortDate(task.dueDate)}
                      </td>
                      <td className="px-4 py-2.5">
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          value={task.status}
                          onChange={(e) =>
                            updateTask(task.id, { status: e.target.value as TaskStatus })
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        <ProgressBar value={pct} size="sm" showLabel />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenTask(task.id)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-600 dark:hover:bg-slate-800"
                            title="Open task detail view"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800"
                            title="Edit task"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTask(task.id)}
                            className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Delete task"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800">
          Showing {filteredTasks.length} of {db.tasks.length} tasks
        </div>
      </div>
    </div>
  );
};
