import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  History,
  Link2,
  MessageSquarePlus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useResearch } from '../../context/ResearchContext';
import { ResearchTask, TaskStatus } from '../../types/research';
import { getEffectiveCompletion } from '../../utils/calculations';
import { formatShortDate, isTaskOverdue, todayISO, weekToStartEndDates } from '../../utils/dateUtils';
import { PriorityBadge, ProgressBar, StatusBadge } from '../ui/Badges';
import { Modal } from '../ui/Modal';

interface TaskDetailModalProps {
  taskId: string | null;
  onClose: () => void;
  onEditTask: (task: ResearchTask) => void;
  onOpenSubtask: (taskId: string) => void;
}

const STATUSES: TaskStatus[] = ['Not Started', 'In Progress', 'Under Review', 'Completed', 'On Hold'];

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  taskId,
  onClose,
  onEditTask,
  onOpenSubtask,
}) => {
  const {
    db,
    addTask,
    updateTask,
    deleteTask,
    addTaskNote,
    addTaskActivity,
    toggleTaskActivity,
    deleteTaskActivity,
  } = useResearch();

  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newActivityTitle, setNewActivityTitle] = useState('');
  const [newActivityHours, setNewActivityHours] = useState<string>('1');
  const [newNoteText, setNewNoteText] = useState('');

  if (!taskId || !db) return null;

  const task = db.tasks.find((t) => t.id === taskId);
  if (!task) return null;

  const subtasks = db.tasks
    .filter((t) => t.parentId === task.id)
    .sort((a, b) => a.order - b.order);
  const parentTask = task.parentId ? db.tasks.find((t) => t.id === task.parentId) : null;
  const effectivePct = getEffectiveCompletion(task, db.tasks);
  const overdue = isTaskOverdue(task.dueDate, task.status);
  const depTasks = task.dependencies
    .map((depId) => db.tasks.find((t) => t.id === depId))
    .filter(Boolean) as ResearchTask[];
  const relatedJournal = db.journal.filter((j) => j.relatedTaskId === task.id);

  const handleQuickAddSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim()) return;
    const dates = weekToStartEndDates(
      db.settings.startDate,
      task.assignedWeek,
      task.endWeek
    );
    addTask({
      parentId: task.id,
      phaseNumber: task.phaseNumber,
      title: newSubtaskTitle.trim(),
      description: '',
      assignedWeek: task.assignedWeek,
      endWeek: task.endWeek,
      startDate: dates.startDate,
      dueDate: dates.dueDate,
      actualCompletionDate: '',
      priority: task.priority,
      status: 'Not Started',
      completionPercentage: 0,
      dependencies: [],
      estimatedHours: 2,
      actualHours: 0,
      notes: '',
      activities: [],
      attachments: [],
      references: [],
      order: subtasks.length + 1,
    });
    setNewSubtaskTitle('');
  };

  const handleAddActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActivityTitle.trim()) return;
    addTaskActivity(task.id, {
      title: newActivityTitle.trim(),
      completed: false,
      date: todayISO(),
      hoursSpent: Number(newActivityHours) || 0,
    });
    setNewActivityTitle('');
    setNewActivityHours('1');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    addTaskNote(task.id, newNoteText);
    setNewNoteText('');
  };

  return (
    <Modal
      open={Boolean(taskId)}
      onClose={onClose}
      title={task.title}
      subtitle={`Phase ${task.phaseNumber}${parentTask ? ` • Subtask of "${parentTask.title}"` : ' • Major Research Task / Phase'}`}
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-6">
        {/* Top Meta Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={task.status} />
            <PriorityBadge priority={task.priority} />
            {overdue && (
              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                Overdue
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 shadow-sm dark:bg-slate-900 dark:text-slate-300">
              <Calendar className="h-3.5 w-3.5" />
              Week {task.assignedWeek}
              {task.endWeek > task.assignedWeek ? `–${task.endWeek}` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={task.status}
              onChange={(e) => updateTask(task.id, { status: e.target.value as TaskStatus })}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
              aria-label="Change task status"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onEditTask(task)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" /> Edit
            </button>
            <button
              type="button"
              onClick={() => {
                deleteTask(task.id);
                onClose();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
        </div>

        {/* Description & Progress */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-3 md:col-span-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Description
              </h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                {task.description || 'No description provided yet.'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
                <span>Completion Progress {subtasks.length > 0 ? '(Auto-rolled up from subtasks)' : ''}</span>
                <span className="font-semibold tabular-nums">{effectivePct}%</span>
              </div>
              <ProgressBar value={effectivePct} />
              {subtasks.length === 0 && (
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={task.completionPercentage}
                  onChange={(e) =>
                    updateTask(task.id, { completionPercentage: Number(e.target.value) })
                  }
                  className="mt-2 w-full accent-sky-600"
                />
              )}
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
            <div className="flex justify-between">
              <span className="text-slate-500">Start Date</span>
              <span className="font-medium">{formatShortDate(task.startDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Due Date</span>
              <span className={`font-medium ${overdue ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                {formatShortDate(task.dueDate)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Completed Date</span>
              <span className="font-medium">{formatShortDate(task.actualCompletionDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Est. / Actual Hrs</span>
              <span className="font-medium tabular-nums">
                {task.estimatedHours}h / {task.actualHours}h
              </span>
            </div>
            {depTasks.length > 0 && (
              <div className="border-t border-slate-200 pt-2 dark:border-slate-800">
                <div className="mb-1 font-medium text-slate-500">Dependencies:</div>
                <div className="space-y-1">
                  {depTasks.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onOpenSubtask(d.id)}
                      className="block w-full truncate text-left text-sky-600 hover:underline dark:text-sky-400"
                    >
                      • {d.title} ({d.status})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Subtasks */}
        <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Subtasks ({subtasks.length})</h3>
          </div>
          <form onSubmit={handleQuickAddSubtask} className="mb-3 flex gap-2">
            <input
              type="text"
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              placeholder="Add unlimited subtask under this task..."
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" /> Add Subtask
            </button>
          </form>
          {subtasks.length === 0 ? (
            <p className="text-xs text-slate-500">No subtasks yet. Add one above.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {subtasks.map((sub) => (
                <div key={sub.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={sub.status === 'Completed'}
                      onChange={(e) =>
                        updateTask(sub.id, {
                          status: e.target.checked ? 'Completed' : 'Not Started',
                          completionPercentage: e.target.checked ? 100 : 0,
                        })
                      }
                      className="h-4 w-4 rounded accent-sky-600"
                    />
                    <button
                      type="button"
                      onClick={() => onOpenSubtask(sub.id)}
                      className={`truncate text-left text-sm hover:text-sky-600 ${
                        sub.status === 'Completed' ? 'line-through text-slate-400' : 'font-medium'
                      }`}
                    >
                      {sub.title}
                    </button>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-slate-500">W{sub.assignedWeek}</span>
                    <StatusBadge status={sub.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Individual Activities */}
        <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
            <Clock className="h-4 w-4 text-sky-600" />
            Individual Activities ({task.activities.length})
          </h3>
          <form onSubmit={handleAddActivity} className="mb-3 flex flex-wrap gap-2">
            <input
              type="text"
              value={newActivityTitle}
              onChange={(e) => setNewActivityTitle(e.target.value)}
              placeholder="Log specific activity (e.g., Read 3 papers on sulfonated biochar)..."
              className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="number"
              min={0}
              step={0.5}
              value={newActivityHours}
              onChange={(e) => setNewActivityHours(e.target.value)}
              className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              title="Hours spent"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600"
            >
              <Plus className="h-4 w-4" /> Log Activity
            </button>
          </form>
          {task.activities.length === 0 ? (
            <p className="text-xs text-slate-500">No individual activities logged yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {task.activities.map((act) => (
                <li
                  key={act.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-sm dark:bg-slate-800/60"
                >
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={act.completed}
                      onChange={() => toggleTaskActivity(task.id, act.id)}
                      className="h-4 w-4 rounded accent-emerald-600"
                    />
                    <span className={act.completed ? 'line-through text-slate-400' : ''}>
                      {act.title}
                    </span>
                  </label>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{act.date}</span>
                    {act.hoursSpent ? <span>• {act.hoursSpent}h</span> : null}
                    <button
                      type="button"
                      onClick={() => deleteTaskActivity(task.id, act.id)}
                      className="text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Notes & Progress History */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <MessageSquarePlus className="h-4 w-4 text-sky-600" /> Notes ({task.notesList.length})
            </h3>
            <form onSubmit={handleAddNote} className="mb-3 flex gap-2">
              <input
                type="text"
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                placeholder="Add research note..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Save
              </button>
            </form>
            <div className="max-h-48 space-y-2 overflow-y-auto">
              {task.notesList.length === 0 ? (
                <p className="text-xs text-slate-500">No notes yet.</p>
              ) : (
                task.notesList.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60"
                  >
                    <div className="mb-0.5 text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
                    <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-200">
                      {n.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <History className="h-4 w-4 text-sky-600" /> Progress History
            </h3>
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {task.progressHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No status changes recorded yet.</p>
              ) : (
                task.progressHistory.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-start gap-2 rounded-lg bg-slate-50 p-2 text-xs dark:bg-slate-800/60"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <div>
                      <div className="font-medium text-slate-700 dark:text-slate-200">{h.note}</div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(h.timestamp).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Attachments, DOIs & Linked Records */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <FileText className="h-4 w-4 text-sky-600" /> Files & DOI References
            </h3>
            {task.attachments.length === 0 && task.references.length === 0 ? (
              <p className="text-xs text-slate-500">
                No files or DOI links attached. Click Edit to attach links.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {task.attachments.map((a) => (
                  <li key={a.id} className="flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-slate-400" />
                    <a
                      href={a.url || '#'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sky-600 hover:underline dark:text-sky-400"
                    >
                      {a.label || a.url} <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                ))}
                {task.references.map((r) => (
                  <li key={r.id} className="flex items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-1 text-[10px] font-medium dark:bg-slate-800">
                      DOI
                    </span>
                    <a
                      href={r.url || '#'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sky-600 hover:underline dark:text-sky-400"
                    >
                      {r.label || r.url} <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="mb-2 text-sm font-semibold">Related Research Journal Entries</h3>
            {relatedJournal.length === 0 ? (
              <p className="text-xs text-slate-500">
                No journal entries linked to this task yet.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {relatedJournal.map((j) => (
                  <li key={j.id} className="rounded bg-slate-50 p-2 dark:bg-slate-800/60">
                    <div className="font-medium">
                      {j.date} — {j.title}
                    </div>
                    <div className="text-slate-500">{j.category}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
