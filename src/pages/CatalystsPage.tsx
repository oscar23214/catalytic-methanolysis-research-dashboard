import React, { useState } from 'react';
import { Download, Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { CatalystBatch, FeedstockRecord } from '../types/research';
import { downloadTextFile, toCsv } from '../utils/csvUtils';
import { todayISO } from '../utils/dateUtils';
import { Modal } from '../components/ui/Modal';

const EMPTY_BATCH: Omit<CatalystBatch, 'id' | 'createdAt'> = {
  batchId: '',
  name: '',
  feedstockId: '',
  biomassFeedstock: '',
  washingAndDrying: '',
  sizeReduction: '',
  pyrolysisTempC: '',
  heatingRateCPerMin: '',
  residenceTimeMin: '',
  pyrolysisAtmosphere: '',
  biocharYieldPct: '',
  postTreatment: '',
  activationOrFunctionalization: '',
  metalLoading: '',
  dryingAndStorage: '',
  status: 'Planned',
  notes: '',
};

const EMPTY_FEEDSTOCK: Omit<FeedstockRecord, 'id'> = {
  feedstockId: '',
  name: '',
  source: '',
  collectionDate: todayISO(),
  moisturePct: '',
  notes: '',
};

export const CatalystsPage: React.FC = () => {
  const {
    db,
    addFeedstock,
    deleteFeedstock,
    addCatalyst,
    updateCatalyst,
    deleteCatalyst,
  } = useResearch();

  const [tab, setTab] = useState<'batches' | 'feedstocks' | 'compare'>('batches');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<CatalystBatch, 'id' | 'createdAt'>>(EMPTY_BATCH);

  const [fsModalOpen, setFsModalOpen] = useState(false);
  const [fsForm, setFsForm] = useState<Omit<FeedstockRecord, 'id'>>(EMPTY_FEEDSTOCK);

  if (!db) return null;

  const openAddBatch = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_BATCH,
      batchId: `CAT-${String(db.catalysts.length + 1).padStart(3, '0')}`,
      biomassFeedstock:
        db.settings.decisions.biomassFeedstock.status !== 'Undecided'
          ? db.settings.decisions.biomassFeedstock.value
          : '',
    });
    setModalOpen(true);
  };

  const openEditBatch = (item: CatalystBatch) => {
    setEditingId(item.id);
    const { id: _id, createdAt: _c, ...rest } = item;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSaveBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.batchId.trim() || !form.name.trim()) return;
    if (editingId) {
      updateCatalyst(editingId, form);
    } else {
      addCatalyst(form);
    }
    setModalOpen(false);
  };

  const handleSaveFeedstock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fsForm.name.trim()) return;
    addFeedstock({
      ...fsForm,
      feedstockId:
        fsForm.feedstockId.trim() || `FS-${String(db.feedstocks.length + 1).padStart(3, '0')}`,
    });
    setFsForm(EMPTY_FEEDSTOCK);
    setFsModalOpen(false);
  };

  const exportCatalystsCsv = () => {
    const csv = toCsv(db.catalysts, [
      { key: 'batchId', header: 'Batch ID' },
      { key: 'name', header: 'Formulation Name' },
      { key: 'feedstockId', header: 'Feedstock ID' },
      { key: 'biomassFeedstock', header: 'Biomass Feedstock' },
      { key: 'pyrolysisTempC', header: 'Pyrolysis Temp (C)' },
      { key: 'heatingRateCPerMin', header: 'Heating Rate' },
      { key: 'residenceTimeMin', header: 'Residence Time (min)' },
      { key: 'pyrolysisAtmosphere', header: 'Atmosphere' },
      { key: 'biocharYieldPct', header: 'Biochar Yield (%)' },
      { key: 'activationOrFunctionalization', header: 'Activation / Functionalization' },
      { key: 'metalLoading', header: 'Metal Loading' },
      { key: 'status', header: 'Status' },
      { key: 'notes', header: 'Notes' },
    ]);
    downloadTextFile('catalyst-batches.csv', csv, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Biochar Preparation & Catalyst Development</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track biomass pre-treatment, pyrolysis conditions, yields, functionalization, metal loading, and formulation batches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCatalystsCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setFsForm({
                ...EMPTY_FEEDSTOCK,
                feedstockId: `FS-${String(db.feedstocks.length + 1).padStart(3, '0')}`,
              });
              setFsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <Plus className="h-4 w-4" /> Add Feedstock
          </button>
          <button
            type="button"
            onClick={openAddBatch}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" /> Add Catalyst Batch
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
        {[
          { id: 'batches', label: `Catalyst Batches (${db.catalysts.length})` },
          { id: 'feedstocks', label: `Biomass Feedstocks (${db.feedstocks.length})` },
          { id: 'compare', label: 'Compare Formulations' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'border-sky-600 text-sky-600'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'batches' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {db.catalysts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <Layers className="h-10 w-10 text-slate-300 dark:text-slate-600" />
              <h3 className="mt-3 text-sm font-semibold">No catalyst synthesis batches yet</h3>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Record candidate or synthesized biochar formulations (raw, activated, sulfonated, or transition-metal-loaded) as Phase 4 progresses.
              </p>
              <button
                type="button"
                onClick={openAddBatch}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Plus className="h-4 w-4" /> Create First Catalyst Batch
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-3 py-3">Batch ID</th>
                    <th className="px-3 py-3">Name</th>
                    <th className="px-3 py-3">Feedstock</th>
                    <th className="px-3 py-3">Pyrolysis Conditions</th>
                    <th className="px-3 py-3">Yield (%)</th>
                    <th className="px-3 py-3">Activation / Functionalization</th>
                    <th className="px-3 py-3">Metal Loading</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {db.catalysts.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-sky-700 dark:text-sky-400">
                        {c.batchId}
                      </td>
                      <td className="px-3 py-2.5 font-medium">{c.name}</td>
                      <td className="px-3 py-2.5">
                        {c.biomassFeedstock || c.feedstockId || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                        {[
                          c.pyrolysisTempC && `${c.pyrolysisTempC}°C`,
                          c.heatingRateCPerMin && `${c.heatingRateCPerMin}°C/min`,
                          c.residenceTimeMin && `${c.residenceTimeMin} min`,
                          c.pyrolysisAtmosphere,
                        ]
                          .filter(Boolean)
                          .join(' • ') || '—'}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">{c.biocharYieldPct || '—'}</td>
                      <td className="px-3 py-2.5">{c.activationOrFunctionalization || '—'}</td>
                      <td className="px-3 py-2.5">{c.metalLoading || '—'}</td>
                      <td className="px-3 py-2.5">
                        <select
                          value={c.status}
                          onChange={(e) =>
                            updateCatalyst(c.id, {
                              status: e.target.value as CatalystBatch['status'],
                            })
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="Planned">Planned</option>
                          <option value="Synthesized">Synthesized</option>
                          <option value="Characterized">Characterized</option>
                          <option value="Tested">Tested</option>
                          <option value="Archived">Archived</option>
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditBatch(c)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCatalyst(c.id)}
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
      )}

      {tab === 'feedstocks' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {db.feedstocks.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No biomass feedstock batches logged yet. Click &quot;Add Feedstock&quot; to record collection and moisture data.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Feedstock ID</th>
                  <th className="px-4 py-3">Biomass Name</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Collection Date</th>
                  <th className="px-4 py-3">Moisture (%)</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3 text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.feedstocks.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-sky-700 dark:text-sky-400">
                      {f.feedstockId}
                    </td>
                    <td className="px-4 py-2.5 font-medium">{f.name}</td>
                    <td className="px-4 py-2.5">{f.source || '—'}</td>
                    <td className="px-4 py-2.5">{f.collectionDate}</td>
                    <td className="px-4 py-2.5">{f.moisturePct || '—'}</td>
                    <td className="px-4 py-2.5">{f.notes || '—'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteFeedstock(f.id)}
                        className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'compare' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {db.catalysts.length === 0 ? (
            <div className="col-span-full rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              Add at least two catalyst batches to compare formulations, pyrolysis parameters, and linked experimental yields.
            </div>
          ) : (
            db.catalysts.map((c) => {
              const linkedExps = db.experiments.filter((e) => e.catalystBatchId === c.batchId);
              const linkedChars = db.characterizations.filter(
                (ch) => ch.catalystBatchId === c.batchId
              );
              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-sky-600">{c.batchId}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium dark:bg-slate-800">
                      {c.status}
                    </span>
                  </div>
                  <h4 className="mt-1 text-sm font-bold">{c.name}</h4>
                  <dl className="mt-3 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Feedstock</dt>
                      <dd className="font-medium">{c.biomassFeedstock || '—'}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Pyrolysis Temp</dt>
                      <dd className="font-medium">{c.pyrolysisTempC ? `${c.pyrolysisTempC} °C` : '—'}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Biochar Yield</dt>
                      <dd className="font-medium">{c.biocharYieldPct ? `${c.biocharYieldPct}%` : '—'}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Modification</dt>
                      <dd className="font-medium">{c.activationOrFunctionalization || '—'}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Metal Loading</dt>
                      <dd className="font-medium">{c.metalLoading || 'None'}</dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 pt-1.5 dark:border-slate-800">
                      <dt className="text-slate-500">Linked Experiments</dt>
                      <dd className="font-semibold text-sky-600">{linkedExps.length}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Characterization Records</dt>
                      <dd className="font-semibold text-sky-600">{linkedChars.length}</dd>
                    </div>
                  </dl>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Catalyst Batch Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Catalyst Batch' : 'Add Catalyst Preparation Batch'}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveBatch} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Batch ID *</label>
              <input
                type="text"
                required
                value={form.batchId}
                onChange={(e) => setForm({ ...form, batchId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Formulation Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Sulfonated Biochar (600°C)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Feedstock ID</label>
              <input
                type="text"
                value={form.feedstockId}
                onChange={(e) => setForm({ ...form, feedstockId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Biomass Feedstock</label>
              <input
                type="text"
                value={form.biomassFeedstock}
                onChange={(e) => setForm({ ...form, biomassFeedstock: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Washing & Drying</label>
              <input
                type="text"
                value={form.washingAndDrying}
                onChange={(e) => setForm({ ...form, washingAndDrying: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Size Reduction (mesh / µm)</label>
              <input
                type="text"
                value={form.sizeReduction}
                onChange={(e) => setForm({ ...form, sizeReduction: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Pyrolysis Temp (°C)</label>
              <input
                type="text"
                value={form.pyrolysisTempC}
                onChange={(e) => setForm({ ...form, pyrolysisTempC: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Heating Rate (°C/min)</label>
              <input
                type="text"
                value={form.heatingRateCPerMin}
                onChange={(e) => setForm({ ...form, heatingRateCPerMin: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Residence Time (min)</label>
              <input
                type="text"
                value={form.residenceTimeMin}
                onChange={(e) => setForm({ ...form, residenceTimeMin: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Pyrolysis Atmosphere</label>
              <input
                type="text"
                value={form.pyrolysisAtmosphere}
                onChange={(e) => setForm({ ...form, pyrolysisAtmosphere: e.target.value })}
                placeholder="e.g., N2 flow"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Biochar Yield (%)</label>
              <input
                type="text"
                value={form.biocharYieldPct}
                onChange={(e) => setForm({ ...form, biocharYieldPct: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Post-Treatment</label>
              <input
                type="text"
                value={form.postTreatment}
                onChange={(e) => setForm({ ...form, postTreatment: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Activation / Functionalization</label>
              <input
                type="text"
                value={form.activationOrFunctionalization}
                onChange={(e) =>
                  setForm({ ...form, activationOrFunctionalization: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Metal Loading (if applicable)</label>
              <input
                type="text"
                value={form.metalLoading}
                onChange={(e) => setForm({ ...form, metalLoading: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Drying & Storage</label>
              <input
                type="text"
                value={form.dryingAndStorage}
                onChange={(e) => setForm({ ...form, dryingAndStorage: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Batch Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as CatalystBatch['status'] })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Planned">Planned</option>
                <option value="Synthesized">Synthesized</option>
                <option value="Characterized">Characterized</option>
                <option value="Tested">Tested</option>
                <option value="Archived">Archived</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium">Notes</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
              Save Catalyst Batch
            </button>
          </div>
        </form>
      </Modal>

      {/* Feedstock Modal */}
      <Modal
        open={fsModalOpen}
        onClose={() => setFsModalOpen(false)}
        title="Add Biomass Feedstock"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveFeedstock} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium">Feedstock ID</label>
            <input
              type="text"
              value={fsForm.feedstockId}
              onChange={(e) => setFsForm({ ...fsForm, feedstockId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Biomass Name *</label>
            <input
              type="text"
              required
              value={fsForm.name}
              onChange={(e) => setFsForm({ ...fsForm, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Source</label>
              <input
                type="text"
                value={fsForm.source}
                onChange={(e) => setFsForm({ ...fsForm, source: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Moisture (%)</label>
              <input
                type="text"
                value={fsForm.moisturePct}
                onChange={(e) => setFsForm({ ...fsForm, moisturePct: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Notes</label>
            <textarea
              rows={2}
              value={fsForm.notes}
              onChange={(e) => setFsForm({ ...fsForm, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFsModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Save Feedstock
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
