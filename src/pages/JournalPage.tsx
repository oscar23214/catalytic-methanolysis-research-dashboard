import React, { useMemo, useState } from 'react';
import { NotebookPen, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { JournalCategory, JournalEntry } from '../types/research';
import { todayISO } from '../utils/dateUtils';
import { Modal } from '../components/ui/Modal';

const CATEGORIES: JournalCategory[] = [
  'Daily Activity',
  'Paper Insights',
  'PI Discussion',
  'Experimental Observation',
  'Problem Encountered',
  'Idea / Hypothesis',
  'Decision Made',
  'Future Work',
];

const EMPTY_ENTRY: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'> = {
  date: todayISO(),
  title: '',
  category: 'Daily Activity',
  notes: '',
  relatedTaskId: '',
  relatedExperimentId: '',
  relatedPaperId: '',
};

export const JournalPage: React.FC = () => {
  const { db, addJournalEntry, updateJournalEntry, deleteJournalEntry } = useResearch();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_ENTRY);

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.journal
      .filter((entry) => {
        if (catFilter !== 'all' && entry.category !== catFilter) return false;
        if (dateFrom && entry.date < dateFrom) return false;
        if (dateTo && entry.date > dateTo) return false;
        if (q && !`${entry.title} ${entry.notes} ${entry.category}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [db, search, catFilter, dateFrom, dateTo]);

  if (!db) return null;

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...EMPTY_ENTRY, date: todayISO() });
    setModalOpen(true);
  };

  const openEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setForm({
      date: entry.date,
      title: entry.title,
      category: entry.category,
      notes: entry.notes,
      relatedTaskId: entry.relatedTaskId,
      relatedExperimentId: entry.relatedExperimentId,
      relatedPaperId: entry.relatedPaperId,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    if (editingId) {
      updateJournalEntry(editingId, form);
    } else {
      addJournalEntry(form);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Research Journal & Lab Diary</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Record daily activities, PI discussions, literature insights, troubleshooting, hypotheses, and decisions.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
        >
          <Plus className="h-4 w-4" /> New Journal Entry
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search journal entries..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          title="From date"
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          title="To date"
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        />
      </div>

      {/* Entries */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <NotebookPen className="h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-sm font-semibold">No journal entries yet</h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Start capturing PI meeting minutes, paper takeaways, troubleshooting notes, and hypotheses.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => {
            const relTask = db.tasks.find((t) => t.id === entry.relatedTaskId);
            const relExp = db.experiments.find((e) => e.id === entry.relatedExperimentId);
            const relPaper = db.literature.find((p) => p.id === entry.relatedPaperId);

            return (
              <article
                key={entry.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                        {entry.category}
                      </span>
                      <span className="text-xs text-slate-500">{entry.date}</span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold">{entry.title}</h3>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(entry)}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteJournalEntry(entry.id)}
                      className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {entry.notes}
                </p>

                {(relTask || relExp || relPaper) && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    {relTask && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                        Task: {relTask.title}
                      </span>
                    )}
                    {relExp && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                        Exp: {relExp.experimentId}
                      </span>
                    )}
                    {relPaper && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                        Paper: {relPaper.paperId}
                      </span>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Journal Entry' : 'New Research Journal Entry'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Date *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Category *</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as JournalCategory })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Detailed Notes *</label>
              <textarea
                rows={5}
                required
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Related Task</label>
              <select
                value={form.relatedTaskId}
                onChange={(e) => setForm({ ...form, relatedTaskId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">None</option>
                {db.tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    [P{t.phaseNumber}] {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Related Experiment</label>
              <select
                value={form.relatedExperimentId}
                onChange={(e) => setForm({ ...form, relatedExperimentId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">None</option>
                {db.experiments.map((exp) => (
                  <option key={exp.id} value={exp.id}>
                    {exp.experimentId} ({exp.date})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Save Entry
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
