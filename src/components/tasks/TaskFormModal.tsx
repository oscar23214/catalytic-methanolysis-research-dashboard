import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useResearch, makeId } from '../../context/ResearchContext';
import {
  AttachmentLink,
  PriorityLevel,
  ResearchTask,
  TaskStatus,
} from '../../types/research';
import { weekToStartEndDates } from '../../utils/dateUtils';
import { Modal } from '../ui/Modal';

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  editingTask?: ResearchTask | null;
  defaultParentId?: string | null;
  defaultPhaseNumber?: number;
}

const PRIORITIES: PriorityLevel[] = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES: TaskStatus[] = ['Not Started', 'In Progress', 'Under Review', 'Completed', 'On Hold'];

export const TaskFormModal: React.FC<TaskFormModalProps> = ({
  open,
  onClose,
  editingTask,
  defaultParentId = null,
  defaultPhaseNumber = 1,
}) => {
  const { db, addTask, updateTask } = useResearch();
  const projectStart = db?.settings.startDate ?? new Date().toISOString().slice(0, 10);
  const allTasks = db?.tasks ?? [];
  const majorTasks = allTasks.filter((t) => t.parentId === null).sort((a, b) => a.phaseNumber - b.phaseNumber);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState<string>(defaultParentId ?? '');
  const [phaseNumber, setPhaseNumber] = useState<number>(defaultPhaseNumber);
  const [assignedWeek, setAssignedWeek] = useState<number>(1);
  const [endWeek, setEndWeek] = useState<number>(1);
  const [startDate, setStartDate] = useState<string>(projectStart);
  const [dueDate, setDueDate] = useState<string>(projectStart);
  const [actualCompletionDate, setActualCompletionDate] = useState<string>('');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [status, setStatus] = useState<TaskStatus>('Not Started');
  const [completionPercentage, setCompletionPercentage] = useState<number>(0);
  const [estimatedHours, setEstimatedHours] = useState<number>(4);
  const [actualHours, setActualHours] = useState<number>(0);
  const [dependencies, setDependencies] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [attachments, setAttachments] = useState<AttachmentLink[]>([]);
  const [references, setReferences] = useState<AttachmentLink[]>([]);

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setParentId(editingTask.parentId ?? '');
      setPhaseNumber(editingTask.phaseNumber);
      setAssignedWeek(editingTask.assignedWeek);
      setEndWeek(editingTask.endWeek);
      setStartDate(editingTask.startDate);
      setDueDate(editingTask.dueDate);
      setActualCompletionDate(editingTask.actualCompletionDate);
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setCompletionPercentage(editingTask.completionPercentage);
      setEstimatedHours(editingTask.estimatedHours);
      setActualHours(editingTask.actualHours);
      setDependencies(editingTask.dependencies);
      setNotes(editingTask.notes);
      setAttachments(editingTask.attachments);
      setReferences(editingTask.references);
    } else {
      const parentObj = defaultParentId ? allTasks.find((t) => t.id === defaultParentId) : null;
      const wk = parentObj?.assignedWeek ?? 1;
      const dates = weekToStartEndDates(projectStart, wk, wk);
      setTitle('');
      setDescription('');
      setParentId(defaultParentId ?? '');
      setPhaseNumber(parentObj?.phaseNumber ?? defaultPhaseNumber);
      setAssignedWeek(wk);
      setEndWeek(wk);
      setStartDate(dates.startDate);
      setDueDate(dates.dueDate);
      setActualCompletionDate('');
      setPriority('Medium');
      setStatus('Not Started');
      setCompletionPercentage(0);
      setEstimatedHours(4);
      setActualHours(0);
      setDependencies([]);
      setNotes('');
      setAttachments([]);
      setReferences([]);
    }
  }, [open, editingTask, defaultParentId, defaultPhaseNumber, projectStart]);

  const handleWeekChange = (startWk: number, endWk: number) => {
    const s = Math.max(1, startWk);
    const e = Math.max(s, endWk);
    setAssignedWeek(s);
    setEndWeek(e);
    const dates = weekToStartEndDates(projectStart, s, e);
    setStartDate(dates.startDate);
    setDueDate(dates.dueDate);
  };

  const handleParentChange = (newParentId: string) => {
    setParentId(newParentId);
    const p = allTasks.find((t) => t.id === newParentId);
    if (p) setPhaseNumber(p.phaseNumber);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const cleanAttachments = attachments.filter((a) => a.label.trim() || a.url.trim());
    const cleanRefs = references.filter((r) => r.label.trim() || r.url.trim());

    if (editingTask) {
      updateTask(editingTask.id, {
        title: title.trim(),
        description,
        parentId: parentId || null,
        phaseNumber,
        assignedWeek,
        endWeek,
        startDate,
        dueDate,
        actualCompletionDate,
        priority,
        status,
        completionPercentage: status === 'Completed' ? 100 : completionPercentage,
        estimatedHours,
        actualHours,
        dependencies,
        notes,
        attachments: cleanAttachments,
        references: cleanRefs,
      });
    } else {
      const siblingCount = allTasks.filter((t) => t.parentId === (parentId || null)).length;
      addTask({
        parentId: parentId || null,
        phaseNumber,
        title: title.trim(),
        description,
        assignedWeek,
        endWeek,
        startDate,
        dueDate,
        actualCompletionDate,
        priority,
        status,
        completionPercentage: status === 'Completed' ? 100 : completionPercentage,
        dependencies,
        estimatedHours,
        actualHours,
        notes,
        activities: [],
        attachments: cleanAttachments,
        references: cleanRefs,
        order: siblingCount + 1,
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTask ? 'Edit Research Task' : 'Create Research Task / Subtask'}
      subtitle="Assign to a research phase or parent task, set schedule weeks, dependencies, and references."
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Task Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Evaluate sulfonated rice-husk biochar catalyst loading"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Parent Task / Major Phase
            </label>
            <select
              value={parentId}
              onChange={(e) => handleParentChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">None (Top-Level Major Task / Phase)</option>
              {majorTasks.map((m) => (
                <option key={m.id} value={m.id} disabled={editingTask?.id === m.id}>
                  {m.title}
                </option>
              ))}
              {allTasks
                .filter((t) => t.parentId !== null && t.id !== editingTask?.id)
                .map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    ↳ [Phase {sub.phaseNumber}] {sub.title}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Research Phase Number
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={phaseNumber}
              onChange={(e) => setPhaseNumber(Number(e.target.value) || 1)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope, protocol notes, acceptance criteria..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Start Week
            </label>
            <input
              type="number"
              min={1}
              value={assignedWeek}
              onChange={(e) => handleWeekChange(Number(e.target.value) || 1, endWeek)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              End Week
            </label>
            <input
              type="number"
              min={assignedWeek}
              value={endWeek}
              onChange={(e) => handleWeekChange(assignedWeek, Number(e.target.value) || assignedWeek)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Due Date
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => {
                const val = e.target.value as TaskStatus;
                setStatus(val);
                if (val === 'Completed') setCompletionPercentage(100);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Completion ({completionPercentage}%)
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={completionPercentage}
              onChange={(e) => setCompletionPercentage(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Actual Completion Date
            </label>
            <input
              type="date"
              value={actualCompletionDate}
              onChange={(e) => setActualCompletionDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Estimated Time (hours)
            </label>
            <input
              type="number"
              min={0}
              step={0.5}
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Actual Time Spent (hours)
            </label>
            <input
              type="number"
              min={0}
              step={0.5}
              value={actualHours}
              onChange={(e) => setActualHours(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Dependencies (select prerequisite tasks)
            </label>
            <select
              multiple
              value={dependencies}
              onChange={(e) =>
                setDependencies(Array.from(e.target.selectedOptions).map((opt) => opt.value))
              }
              className="h-24 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {allTasks
                .filter((t) => t.id !== editingTask?.id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    [P{t.phaseNumber}] {t.title}
                  </option>
                ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Task Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          {/* Attachments */}
          <div className="sm:col-span-2">
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Attachments / Document Links
              </label>
              <button
                type="button"
                onClick={() =>
                  setAttachments([...attachments, { id: makeId('att'), label: '', url: '' }])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add File Link
              </button>
            </div>
            <div className="space-y-2">
              {attachments.map((att, idx) => (
                <div key={att.id} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Document label (e.g., Protocol v1.pdf)"
                    value={att.label}
                    onChange={(e) => {
                      const next = [...attachments];
                      next[idx] = { ...att, label: e.target.value };
                      setAttachments(next);
                    }}
                    className="w-1/3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    placeholder="URL or file path"
                    value={att.url}
                    onChange={(e) => {
                      const next = [...attachments];
                      next[idx] = { ...att, url: e.target.value };
                      setAttachments(next);
                    }}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => setAttachments(attachments.filter((a) => a.id !== att.id))}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* References / DOIs */}
          <div className="sm:col-span-2">
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                References & DOI Links
              </label>
              <button
                type="button"
                onClick={() =>
                  setReferences([...references, { id: makeId('ref'), label: '', url: '' }])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add DOI / Ref
              </button>
            </div>
            <div className="space-y-2">
              {references.map((ref, idx) => (
                <div key={ref.id} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Citation / Title"
                    value={ref.label}
                    onChange={(e) => {
                      const next = [...references];
                      next[idx] = { ...ref, label: e.target.value };
                      setReferences(next);
                    }}
                    className="w-1/3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    placeholder="https://doi.org/..."
                    value={ref.url}
                    onChange={(e) => {
                      const next = [...references];
                      next[idx] = { ...ref, url: e.target.value };
                      setReferences(next);
                    }}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => setReferences(references.filter((r) => r.id !== ref.id))}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            {editingTask ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
