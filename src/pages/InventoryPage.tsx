import React, { useState } from 'react';
import { Download, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import {
  CalibrationStatus,
  ChemicalItem,
  EquipmentAvailability,
  EquipmentItem,
  ReferenceItem,
  StockStatus,
} from '../types/research';
import { downloadTextFile, toCsv } from '../utils/csvUtils';
import { todayISO } from '../utils/dateUtils';
import { StockBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';

export const InventoryPage: React.FC = () => {
  const {
    db,
    addChemical,
    updateChemical,
    deleteChemical,
    addEquipment,
    updateEquipment,
    deleteEquipment,
    addReference,
    deleteReference,
    addMilestone,
    updateMilestone,
    deleteMilestone,
  } = useResearch();

  const [tab, setTab] = useState<'chemicals' | 'equipment' | 'references' | 'milestones'>('chemicals');

  // Chemical modal
  const [chemOpen, setChemOpen] = useState(false);
  const [chemForm, setChemForm] = useState<Omit<ChemicalItem, 'id'>>({
    name: '',
    formula: '',
    casNumber: '',
    supplier: '',
    quantity: 0,
    unit: 'g',
    purity: '',
    storageRequirements: '',
    safetyInfo: '',
    stockStatus: 'In Stock',
    notes: '',
  });

  // Equipment modal
  const [eqOpen, setEqOpen] = useState(false);
  const [eqForm, setEqForm] = useState<Omit<EquipmentItem, 'id'>>({
    name: '',
    availability: 'Available',
    location: '',
    calibrationStatus: 'Calibrated',
    lastCalibrated: '',
    bookingNotes: '',
  });

  // Reference modal
  const [refOpen, setRefOpen] = useState(false);
  const [refForm, setRefForm] = useState<Omit<ReferenceItem, 'id'>>({
    title: '',
    type: 'DOI Link',
    authorsOrSource: '',
    year: '',
    urlOrDoi: '',
    tags: '',
    notes: '',
  });

  // Milestone modal
  const [msOpen, setMsOpen] = useState(false);
  const [msTitle, setMsTitle] = useState('');
  const [msPhase, setMsPhase] = useState(1);
  const [msDate, setMsDate] = useState(todayISO());

  if (!db) return null;

  const exportChemicalsCsv = () => {
    const csv = toCsv(db.chemicals, [
      { key: 'name', header: 'Chemical Name' },
      { key: 'formula', header: 'Formula' },
      { key: 'supplier', header: 'Supplier' },
      { key: 'quantity', header: 'Quantity' },
      { key: 'unit', header: 'Unit' },
      { key: 'purity', header: 'Purity' },
      { key: 'storageRequirements', header: 'Storage Requirements' },
      { key: 'safetyInfo', header: 'Safety Info' },
      { key: 'stockStatus', header: 'Stock Status' },
    ]);
    downloadTextFile('chemical-inventory.csv', csv, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Lab Inventory, References & Milestones</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage chemical reagents, laboratory equipment, core research references, and project milestones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'chemicals' && (
            <>
              <button
                type="button"
                onClick={exportChemicalsCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
              >
                <Download className="h-4 w-4" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => setChemOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Plus className="h-4 w-4" /> Add Chemical
              </button>
            </>
          )}
          {tab === 'equipment' && (
            <button
              type="button"
              onClick={() => setEqOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" /> Add Equipment
            </button>
          )}
          {tab === 'references' && (
            <button
              type="button"
              onClick={() => setRefOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" /> Add Reference
            </button>
          )}
          {tab === 'milestones' && (
            <button
              type="button"
              onClick={() => setMsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" /> Add Milestone
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800">
        {[
          { id: 'chemicals', label: `Chemical & Reagent Inventory (${db.chemicals.length})` },
          { id: 'equipment', label: `Equipment Inventory (${db.equipment.length})` },
          { id: 'references', label: `Research References (${db.references.length})` },
          { id: 'milestones', label: `Research Milestones (${db.milestones.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`border-b-2 px-3 py-2 text-xs font-semibold ${
              tab === t.id
                ? 'border-sky-600 text-sky-600'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* A. Chemical Inventory */}
      {tab === 'chemicals' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {db.chemicals.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No chemicals or reagents logged yet. Add methanol, candidate hydrides, acids/activators, or metal precursors as needed.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-3 py-3">Chemical Name</th>
                    <th className="px-3 py-3">Formula</th>
                    <th className="px-3 py-3">Supplier</th>
                    <th className="px-3 py-3">Quantity</th>
                    <th className="px-3 py-3">Purity</th>
                    <th className="px-3 py-3">Storage</th>
                    <th className="px-3 py-3">Safety Info</th>
                    <th className="px-3 py-3">Stock Status</th>
                    <th className="px-3 py-3 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {db.chemicals.map((c) => (
                    <tr key={c.id}>
                      <td className="px-3 py-2.5 font-medium">{c.name}</td>
                      <td className="px-3 py-2.5 font-mono">{c.formula || '—'}</td>
                      <td className="px-3 py-2.5">{c.supplier || '—'}</td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {c.quantity} {c.unit}
                      </td>
                      <td className="px-3 py-2.5">{c.purity || '—'}</td>
                      <td className="px-3 py-2.5">{c.storageRequirements || '—'}</td>
                      <td className="px-3 py-2.5">{c.safetyInfo || '—'}</td>
                      <td className="px-3 py-2.5">
                        <select
                          value={c.stockStatus}
                          onChange={(e) =>
                            updateChemical(c.id, { stockStatus: e.target.value as StockStatus })
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="In Stock">In Stock</option>
                          <option value="Low Stock">Low Stock</option>
                          <option value="Out of Stock">Out of Stock</option>
                          <option value="Ordered">Ordered</option>
                        </select>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => deleteChemical(c.id)}
                          className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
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

      {/* B. Equipment Inventory */}
      {tab === 'equipment' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {db.equipment.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No laboratory equipment items logged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3">Equipment Name</th>
                    <th className="px-4 py-3">Availability</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Calibration Status</th>
                    <th className="px-4 py-3">Booking Notes</th>
                    <th className="px-4 py-3 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {db.equipment.map((eq) => (
                    <tr key={eq.id}>
                      <td className="px-4 py-2.5 font-medium">{eq.name}</td>
                      <td className="px-4 py-2.5">
                        <select
                          value={eq.availability}
                          onChange={(e) =>
                            updateEquipment(eq.id, {
                              availability: e.target.value as EquipmentAvailability,
                            })
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="Available">Available</option>
                          <option value="In Use">In Use</option>
                          <option value="Maintenance">Maintenance</option>
                          <option value="Unavailable">Unavailable</option>
                        </select>
                      </td>
                      <td className="px-4 py-2.5">{eq.location || '—'}</td>
                      <td className="px-4 py-2.5">
                        <select
                          value={eq.calibrationStatus}
                          onChange={(e) =>
                            updateEquipment(eq.id, {
                              calibrationStatus: e.target.value as CalibrationStatus,
                            })
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="Calibrated">Calibrated</option>
                          <option value="Due Soon">Due Soon</option>
                          <option value="Overdue">Overdue</option>
                          <option value="N/A">N/A</option>
                        </select>
                      </td>
                      <td className="px-4 py-2.5">{eq.bookingNotes || '—'}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => deleteEquipment(eq.id)}
                          className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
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

      {/* C. Research References */}
      {tab === 'references' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {db.references.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No general references, books, or safety standards added yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.references.map((ref) => (
                <div key={ref.id} className="flex items-start justify-between gap-4 p-4 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-slate-800">
                        {ref.type}
                      </span>
                      <span className="font-bold">{ref.title}</span>
                    </div>
                    <div className="mt-1 text-slate-500">
                      {ref.authorsOrSource} {ref.year ? `(${ref.year})` : ''}
                    </div>
                    {ref.notes && <p className="mt-1 text-slate-600 dark:text-slate-300">{ref.notes}</p>}
                    {ref.urlOrDoi && (
                      <a
                        href={
                          ref.urlOrDoi.startsWith('http')
                            ? ref.urlOrDoi
                            : `https://doi.org/${ref.urlOrDoi}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-sky-600 hover:underline"
                      >
                        {ref.urlOrDoi} <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteReference(ref.id)}
                    className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* D. Editable Research Milestones */}
      {tab === 'milestones' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Completed</th>
                  <th className="px-4 py-3">Milestone Title</th>
                  <th className="px-4 py-3">Phase</th>
                  <th className="px-4 py-3">Target Date</th>
                  <th className="px-4 py-3">Completed Date</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.milestones.map((ms) => (
                  <tr key={ms.id}>
                    <td className="px-4 py-2.5">
                      <input
                        type="checkbox"
                        checked={ms.completed}
                        onChange={(e) =>
                          updateMilestone(ms.id, {
                            completed: e.target.checked,
                            completedDate: e.target.checked ? ms.completedDate || todayISO() : '',
                          })
                        }
                        className="h-4 w-4 rounded accent-emerald-600"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={ms.title}
                        onChange={(e) => updateMilestone(ms.id, { title: e.target.value })}
                        className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 font-medium focus:border-slate-300 dark:focus:border-slate-700"
                      />
                    </td>
                    <td className="px-4 py-2.5">P{ms.phaseNumber}</td>
                    <td className="px-4 py-2.5">
                      <input
                        type="date"
                        value={ms.targetDate}
                        onChange={(e) => updateMilestone(ms.id, { targetDate: e.target.value })}
                        className="rounded border border-slate-200 bg-transparent px-2 py-1 text-xs dark:border-slate-700"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="date"
                        value={ms.completedDate}
                        onChange={(e) =>
                          updateMilestone(ms.id, { completedDate: e.target.value })
                        }
                        className="rounded border border-slate-200 bg-transparent px-2 py-1 text-xs dark:border-slate-700"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={ms.notes}
                        onChange={(e) => updateMilestone(ms.id, { notes: e.target.value })}
                        placeholder="Add milestone notes..."
                        className="w-full rounded border border-slate-200 bg-transparent px-2 py-1 text-xs dark:border-slate-700"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteMilestone(ms.id)}
                        className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Chemical Modal */}
      <Modal open={chemOpen} onClose={() => setChemOpen(false)} title="Add Chemical / Reagent">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!chemForm.name.trim()) return;
            addChemical(chemForm);
            setChemOpen(false);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Chemical Name *</label>
              <input
                type="text"
                required
                value={chemForm.name}
                onChange={(e) => setChemForm({ ...chemForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Formula</label>
              <input
                type="text"
                value={chemForm.formula}
                onChange={(e) => setChemForm({ ...chemForm, formula: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Supplier</label>
              <input
                type="text"
                value={chemForm.supplier}
                onChange={(e) => setChemForm({ ...chemForm, supplier: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Quantity</label>
                <input
                  type="number"
                  step="any"
                  value={chemForm.quantity}
                  onChange={(e) => setChemForm({ ...chemForm, quantity: Number(e.target.value) || 0 })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Unit</label>
                <input
                  type="text"
                  value={chemForm.unit}
                  onChange={(e) => setChemForm({ ...chemForm, unit: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Purity</label>
              <input
                type="text"
                value={chemForm.purity}
                onChange={(e) => setChemForm({ ...chemForm, purity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Stock Status</label>
              <select
                value={chemForm.stockStatus}
                onChange={(e) =>
                  setChemForm({ ...chemForm, stockStatus: e.target.value as StockStatus })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="In Stock">In Stock</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Out of Stock">Out of Stock</option>
                <option value="Ordered">Ordered</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Storage Requirements</label>
              <input
                type="text"
                value={chemForm.storageRequirements}
                onChange={(e) => setChemForm({ ...chemForm, storageRequirements: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Safety Information (SDS / PPE)</label>
              <input
                type="text"
                value={chemForm.safetyInfo}
                onChange={(e) => setChemForm({ ...chemForm, safetyInfo: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setChemOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Save Chemical
            </button>
          </div>
        </form>
      </Modal>

      {/* Equipment Modal */}
      <Modal open={eqOpen} onClose={() => setEqOpen(false)} title="Add Laboratory Equipment" maxWidthClass="max-w-lg">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!eqForm.name.trim()) return;
            addEquipment(eqForm);
            setEqOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs font-medium">Equipment Name *</label>
            <input
              type="text"
              required
              value={eqForm.name}
              onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Availability</label>
              <select
                value={eqForm.availability}
                onChange={(e) =>
                  setEqForm({ ...eqForm, availability: e.target.value as EquipmentAvailability })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Available">Available</option>
                <option value="In Use">In Use</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Unavailable">Unavailable</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Calibration Status</label>
              <select
                value={eqForm.calibrationStatus}
                onChange={(e) =>
                  setEqForm({ ...eqForm, calibrationStatus: e.target.value as CalibrationStatus })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Calibrated">Calibrated</option>
                <option value="Due Soon">Due Soon</option>
                <option value="Overdue">Overdue</option>
                <option value="N/A">N/A</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Location</label>
            <input
              type="text"
              value={eqForm.location}
              onChange={(e) => setEqForm({ ...eqForm, location: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Booking Notes</label>
            <textarea
              rows={2}
              value={eqForm.bookingNotes}
              onChange={(e) => setEqForm({ ...eqForm, bookingNotes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEqOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Save Equipment
            </button>
          </div>
        </form>
      </Modal>

      {/* Reference Modal */}
      <Modal open={refOpen} onClose={() => setRefOpen(false)} title="Add Research Reference" maxWidthClass="max-w-lg">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!refForm.title.trim()) return;
            addReference(refForm);
            setRefOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs font-medium">Title *</label>
            <input
              type="text"
              required
              value={refForm.title}
              onChange={(e) => setRefForm({ ...refForm, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Type</label>
              <select
                value={refForm.type}
                onChange={(e) =>
                  setRefForm({ ...refForm, type: e.target.value as ReferenceItem['type'] })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="DOI Link">DOI Link</option>
                <option value="Article URL">Article URL</option>
                <option value="Book">Book</option>
                <option value="Review Paper">Review Paper</option>
                <option value="Safety Standard">Safety Standard</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Year</label>
              <input
                type="text"
                value={refForm.year}
                onChange={(e) => setRefForm({ ...refForm, year: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Authors / Source</label>
            <input
              type="text"
              value={refForm.authorsOrSource}
              onChange={(e) => setRefForm({ ...refForm, authorsOrSource: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">DOI or URL</label>
            <input
              type="text"
              value={refForm.urlOrDoi}
              onChange={(e) => setRefForm({ ...refForm, urlOrDoi: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Notes</label>
            <textarea
              rows={2}
              value={refForm.notes}
              onChange={(e) => setRefForm({ ...refForm, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRefOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Save Reference
            </button>
          </div>
        </form>
      </Modal>

      {/* Milestone Modal */}
      <Modal open={msOpen} onClose={() => setMsOpen(false)} title="Add Research Milestone" maxWidthClass="max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!msTitle.trim()) return;
            addMilestone({
              title: msTitle.trim(),
              phaseNumber: msPhase,
              targetDate: msDate,
              completedDate: '',
              completed: false,
              notes: '',
            });
            setMsTitle('');
            setMsOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs font-medium">Milestone Title *</label>
            <input
              type="text"
              required
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Phase Number</label>
              <input
                type="number"
                min={1}
                value={msPhase}
                onChange={(e) => setMsPhase(Number(e.target.value) || 1)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Target Date</label>
              <input
                type="date"
                value={msDate}
                onChange={(e) => setMsDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMsOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Add Milestone
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export { StockBadge };
