import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  ExternalLink,
  Microscope,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import {
  CatalystCondition,
  CharacterizationRecord,
  CharacterizationTechnique,
} from '../types/research';
import { downloadTextFile, toCsv } from '../utils/csvUtils';
import { todayISO } from '../utils/dateUtils';
import { Modal } from '../components/ui/Modal';

const TECHNIQUES: CharacterizationTechnique[] = [
  'FTIR',
  'SEM',
  'EDX/EDS',
  'BET',
  'XRD',
  'Raman',
  'XPS',
  'Other',
];

const CONDITIONS: CatalystCondition[] = ['Fresh', 'Used', 'Control', 'Raw Biochar'];

const EMPTY_RECORD: Omit<CharacterizationRecord, 'id'> = {
  recordId: '',
  technique: 'FTIR',
  sampleId: '',
  catalystBatchId: '',
  catalystCondition: 'Fresh',
  date: todayISO(),
  instrument: '',
  operatingConditions: '',
  fileLinks: [],
  observations: '',
  interpretation: '',
  keyMetricLabel: '',
  keyMetricValue: '',
};

export const CharacterizationPage: React.FC = () => {
  const { db, addCharacterization, updateCharacterization, deleteCharacterization } = useResearch();

  const [techFilter, setTechFilter] = useState<string>('all');
  const [condFilter, setCondFilter] = useState<string>('all');
  const [compareBatchId, setCompareBatchId] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<CharacterizationRecord, 'id'>>(EMPTY_RECORD);
  const [fileLabel, setFileLabel] = useState('');
  const [fileUrl, setFileUrl] = useState('');

  const filtered = useMemo(() => {
    if (!db) return [];
    return db.characterizations.filter((r) => {
      if (techFilter !== 'all' && r.technique !== techFilter) return false;
      if (condFilter !== 'all' && r.catalystCondition !== condFilter) return false;
      return true;
    });
  }, [db, techFilter, condFilter]);

  if (!db) return null;

  const openAdd = (presetTech?: CharacterizationTechnique) => {
    setEditingId(null);
    setForm({
      ...EMPTY_RECORD,
      recordId: `CHAR-${String(db.characterizations.length + 1).padStart(3, '0')}`,
      technique: presetTech ?? 'FTIR',
      date: todayISO(),
    });
    setFileLabel('');
    setFileUrl('');
    setModalOpen(true);
  };

  const openEdit = (rec: CharacterizationRecord) => {
    setEditingId(rec.id);
    const { id: _id, ...rest } = rec;
    setForm(rest);
    setFileLabel(rec.fileLinks[0]?.label ?? '');
    setFileUrl(rec.fileLinks[0]?.url ?? '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.sampleId.trim()) return;
    const links =
      fileLabel.trim() || fileUrl.trim()
        ? [{ id: 'f1', label: fileLabel.trim() || 'Spectrum / Micrograph', url: fileUrl.trim() }]
        : [];
    const payload = { ...form, fileLinks: links };
    if (editingId) {
      updateCharacterization(editingId, payload);
    } else {
      addCharacterization(payload);
    }
    setModalOpen(false);
  };

  const batchIds = Array.from(
    new Set(db.characterizations.map((c) => c.catalystBatchId).filter(Boolean))
  );
  const activeCompareBatch = compareBatchId || batchIds[0] || '';
  const freshRecords = db.characterizations.filter(
    (c) => c.catalystBatchId === activeCompareBatch && c.catalystCondition === 'Fresh'
  );
  const usedRecords = db.characterizations.filter(
    (c) => c.catalystBatchId === activeCompareBatch && c.catalystCondition === 'Used'
  );

  const exportCsv = () => {
    const csv = toCsv(filtered, [
      { key: 'recordId', header: 'Record ID' },
      { key: 'technique', header: 'Technique' },
      { key: 'sampleId', header: 'Sample ID' },
      { key: 'catalystBatchId', header: 'Catalyst Batch ID' },
      { key: 'catalystCondition', header: 'Condition' },
      { key: 'date', header: 'Date' },
      { key: 'instrument', header: 'Instrument' },
      { key: 'operatingConditions', header: 'Operating Conditions' },
      { key: 'observations', header: 'Observations' },
      { key: 'interpretation', header: 'Interpretation' },
    ]);
    downloadTextFile('catalyst-characterization.csv', csv, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Catalyst Characterization (Phase 5)</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Log FTIR, SEM, EDX/EDS, BET, XRD, Raman, and XPS analyses and compare fresh vs. used catalysts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => openAdd()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" /> Add Characterization Record
          </button>
        </div>
      </div>

      {/* Technique Quick Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {TECHNIQUES.filter((t) => t !== 'Other').map((tech) => {
          const count = db.characterizations.filter((r) => r.technique === tech).length;
          return (
            <div
              key={tech}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">{tech}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold dark:bg-slate-800">
                  {count}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openAdd(tech)}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 hover:underline dark:text-sky-400"
              >
                <Plus className="h-3 w-3" /> Log {tech}
              </button>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <select
          value={techFilter}
          onChange={(e) => setTechFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All Techniques</option>
          {TECHNIQUES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={condFilter}
          onChange={(e) => setCondFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All Catalyst States</option>
          {CONDITIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Records Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Microscope className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-semibold">No characterization records yet</h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Click any technique card above (FTIR, SEM, EDX/EDS, BET, XRD, Raman, XPS) to record sample measurements and interpretations.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-3 py-3">Record ID</th>
                  <th className="px-3 py-3">Technique</th>
                  <th className="px-3 py-3">Sample ID</th>
                  <th className="px-3 py-3">Batch ID</th>
                  <th className="px-3 py-3">State</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Instrument & Conditions</th>
                  <th className="px-3 py-3">Observations</th>
                  <th className="px-3 py-3">Interpretation</th>
                  <th className="px-3 py-3">File</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 font-mono font-semibold text-sky-700 dark:text-sky-400">
                      {r.recordId}
                    </td>
                    <td className="px-3 py-2.5 font-semibold">{r.technique}</td>
                    <td className="px-3 py-2.5 font-medium">{r.sampleId}</td>
                    <td className="px-3 py-2.5">{r.catalystBatchId || '—'}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          r.catalystCondition === 'Fresh'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : r.catalystCondition === 'Used'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {r.catalystCondition}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">{r.date}</td>
                    <td className="max-w-[200px] px-3 py-2.5 text-slate-600 dark:text-slate-400">
                      {[r.instrument, r.operatingConditions].filter(Boolean).join(' • ') || '—'}
                    </td>
                    <td className="max-w-[200px] px-3 py-2.5">{r.observations || '—'}</td>
                    <td className="max-w-[200px] px-3 py-2.5">{r.interpretation || '—'}</td>
                    <td className="px-3 py-2.5">
                      {r.fileLinks[0]?.url ? (
                        <a
                          href={r.fileLinks[0].url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sky-600 hover:underline"
                        >
                          Link <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCharacterization(r.id)}
                        className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Fresh vs Used Comparison Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-sky-600" />
            <h3 className="text-base font-bold">Fresh vs. Used Catalyst Comparison</h3>
          </div>
          <select
            value={activeCompareBatch}
            onChange={(e) => setCompareBatchId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">Select Catalyst Batch ID</option>
            {batchIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </div>

        {!activeCompareBatch ? (
          <p className="text-xs text-slate-500">
            Log characterization records with a shared Catalyst Batch ID (marked Fresh and Used) to compare structural or surface changes side-by-side.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
              <h4 className="mb-2 text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">
                Fresh Catalyst ({freshRecords.length})
              </h4>
              {freshRecords.length === 0 ? (
                <p className="text-xs text-slate-500">No Fresh records for {activeCompareBatch}.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {freshRecords.map((r) => (
                    <div key={r.id} className="rounded bg-white p-2.5 shadow-sm dark:bg-slate-900">
                      <div className="font-semibold">
                        {r.technique} — {r.sampleId} ({r.date})
                      </div>
                      <div className="mt-1 text-slate-600 dark:text-slate-400">
                        {r.observations || 'No observations'}
                      </div>
                      {r.interpretation && (
                        <div className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                          Interpretation: {r.interpretation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-4 dark:border-amber-900 dark:bg-amber-950/20">
              <h4 className="mb-2 text-xs font-bold uppercase text-amber-700 dark:text-amber-300">
                Used Catalyst ({usedRecords.length})
              </h4>
              {usedRecords.length === 0 ? (
                <p className="text-xs text-slate-500">No Used records for {activeCompareBatch}.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {usedRecords.map((r) => (
                    <div key={r.id} className="rounded bg-white p-2.5 shadow-sm dark:bg-slate-900">
                      <div className="font-semibold">
                        {r.technique} — {r.sampleId} ({r.date})
                      </div>
                      <div className="mt-1 text-slate-600 dark:text-slate-400">
                        {r.observations || 'No observations'}
                      </div>
                      {r.interpretation && (
                        <div className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                          Interpretation: {r.interpretation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Characterization Record' : 'Log Catalyst Characterization'}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Record ID</label>
              <input
                type="text"
                value={form.recordId}
                onChange={(e) => setForm({ ...form, recordId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Technique *</label>
              <select
                value={form.technique}
                onChange={(e) =>
                  setForm({ ...form, technique: e.target.value as CharacterizationTechnique })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {TECHNIQUES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Catalyst Condition *</label>
              <select
                value={form.catalystCondition}
                onChange={(e) =>
                  setForm({ ...form, catalystCondition: e.target.value as CatalystCondition })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Sample ID *</label>
              <input
                type="text"
                required
                value={form.sampleId}
                onChange={(e) => setForm({ ...form, sampleId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Catalyst Batch ID</label>
              <input
                type="text"
                list="char-batch-ids"
                value={form.catalystBatchId}
                onChange={(e) => setForm({ ...form, catalystBatchId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <datalist id="char-batch-ids">
                {db.catalysts.map((c) => (
                  <option key={c.id} value={c.batchId} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Analysis Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Instrument</label>
              <input
                type="text"
                value={form.instrument}
                onChange={(e) => setForm({ ...form, instrument: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Operating Conditions</label>
              <input
                type="text"
                value={form.operatingConditions}
                onChange={(e) => setForm({ ...form, operatingConditions: e.target.value })}
                placeholder="e.g., 400–4000 cm⁻¹, ATR mode; or N2 adsorption at 77 K"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">File Label</label>
              <input
                type="text"
                value={fileLabel}
                onChange={(e) => setFileLabel(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">File Link / URL</label>
              <input
                type="text"
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium">Observations</label>
              <textarea
                rows={2}
                value={form.observations}
                onChange={(e) => setForm({ ...form, observations: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium">Scientific Interpretation</label>
              <textarea
                rows={2}
                value={form.interpretation}
                onChange={(e) => setForm({ ...form, interpretation: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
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
              Save Record
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
