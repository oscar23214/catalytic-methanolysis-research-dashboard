import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Calculator,
  Download,
  ExternalLink,
  FlaskConical,
  Info,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { ExperimentRecord, TimeSeriesPoint } from '../types/research';
import {
  computeHydrogenGenerationRateFromInputs,
  computeHydrogenYieldFromInputs,
  computeTimeSeriesRates,
} from '../utils/calculations';
import { csvToObjects, downloadTextFile, toCsv } from '../utils/csvUtils';
import { todayISO } from '../utils/dateUtils';
import { Modal } from '../components/ui/Modal';

const EMPTY_EXPERIMENT: Omit<ExperimentRecord, 'id'> = {
  experimentId: '',
  date: todayISO(),
  catalystBatchId: '',
  feedstockId: '',
  hydrogenRichMaterial: '',
  catalystLoading: '',
  catalystMassG: null,
  reactantConcentration: '',
  methanolRatio: '',
  temperatureC: null,
  reactionTimeMin: null,
  stirringSpeedRpm: '',
  initialConditions: '',
  hydrogenVolumeMl: null,
  hydrogenGenerationRate: null,
  hydrogenGenerationRateUnit: 'mL min⁻¹ g⁻¹',
  hydrogenYieldPct: null,
  theoreticalHydrogenMl: null,
  cycleNumber: 1,
  status: 'Planned',
  observations: '',
  deviations: '',
  fileLinks: [],
  timeSeries: [],
};

function parseNullableNum(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export const ExperimentsPage: React.FC = () => {
  const {
    db,
    addExperiment,
    updateExperiment,
    deleteExperiment,
    bulkImportExperiments,
    addTimeSeriesPoint,
    deleteTimeSeriesPoint,
    replaceTimeSeries,
  } = useResearch();

  const expCsvRef = useRef<HTMLInputElement>(null);
  const tsCsvRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [selectedExpId, setSelectedExpId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<ExperimentRecord, 'id'>>(EMPTY_EXPERIMENT);
  const [newFileLabel, setNewFileLabel] = useState('');
  const [newFileUrl, setNewFileUrl] = useState('');

  // New time series row form
  const [tsTime, setTsTime] = useState('');
  const [tsVol, setTsVol] = useState('');
  const [tsTemp, setTsTemp] = useState('');
  const [tsPress, setTsPress] = useState('');
  const [tsObs, setTsObs] = useState('');

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.experiments.filter((e) => {
      if (!q) return true;
      return `${e.experimentId} ${e.catalystBatchId} ${e.feedstockId} ${e.hydrogenRichMaterial} ${e.observations}`
        .toLowerCase()
        .includes(q);
    });
  }, [db, search]);

  if (!db) return null;

  const selectedExp =
    db.experiments.find((e) => e.id === selectedExpId) ?? filtered[0] ?? null;

  const openAdd = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_EXPERIMENT,
      experimentId: `EXP-${String(db.experiments.length + 1).padStart(3, '0')}`,
      date: todayISO(),
      hydrogenRichMaterial:
        db.settings.decisions.hydrogenRichMaterial.status !== 'Undecided'
          ? db.settings.decisions.hydrogenRichMaterial.value
          : '',
    });
    setNewFileLabel('');
    setNewFileUrl('');
    setModalOpen(true);
  };

  const openEdit = (exp: ExperimentRecord) => {
    setEditingId(exp.id);
    const { id: _id, ...rest } = exp;
    setForm(rest);
    setNewFileLabel(exp.fileLinks[0]?.label ?? '');
    setNewFileUrl(exp.fileLinks[0]?.url ?? '');
    setModalOpen(true);
  };

  const derivedRateInForm = computeHydrogenGenerationRateFromInputs(
    form.hydrogenVolumeMl,
    form.reactionTimeMin,
    form.catalystMassG
  );
  const derivedYieldInForm = computeHydrogenYieldFromInputs(
    form.hydrogenVolumeMl,
    form.theoreticalHydrogenMl
  );

  const handleSaveExperiment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.experimentId.trim()) return;
    const links =
      newFileLabel.trim() || newFileUrl.trim()
        ? [{ id: 'file-1', label: newFileLabel.trim() || 'Data File', url: newFileUrl.trim() }]
        : form.fileLinks;

    const payload: Omit<ExperimentRecord, 'id'> = {
      ...form,
      fileLinks: links,
    };

    if (editingId) {
      updateExperiment(editingId, payload);
    } else {
      addExperiment(payload);
    }
    setModalOpen(false);
  };

  const handleAddTsPoint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExp) return;
    const t = parseNullableNum(tsTime);
    const v = parseNullableNum(tsVol);
    if (t === null || v === null) return;
    addTimeSeriesPoint(selectedExp.id, {
      timeMin: t,
      hydrogenVolumeMl: v,
      temperatureC: parseNullableNum(tsTemp),
      pressureBar: parseNullableNum(tsPress),
      observations: tsObs.trim(),
    });
    setTsTime('');
    setTsVol('');
    setTsTemp('');
    setTsPress('');
    setTsObs('');
  };

  const handleExportExperimentsCsv = () => {
    const csv = toCsv(filtered, [
      { key: 'experimentId', header: 'Experiment ID' },
      { key: 'date', header: 'Date' },
      { key: 'catalystBatchId', header: 'Catalyst ID' },
      { key: 'feedstockId', header: 'Feedstock ID' },
      { key: 'hydrogenRichMaterial', header: 'Hydrogen-Rich Material' },
      { key: 'catalystLoading', header: 'Catalyst Loading' },
      { key: 'catalystMassG', header: 'Catalyst Mass (g)' },
      { key: 'reactantConcentration', header: 'Reactant Concentration' },
      { key: 'methanolRatio', header: 'Methanol Ratio' },
      { key: 'temperatureC', header: 'Temperature (C)' },
      { key: 'reactionTimeMin', header: 'Reaction Time (min)' },
      { key: 'stirringSpeedRpm', header: 'Stirring Speed' },
      { key: 'initialConditions', header: 'Initial Conditions' },
      { key: 'hydrogenVolumeMl', header: 'Hydrogen Volume (mL)' },
      { key: 'hydrogenGenerationRate', header: 'Hydrogen Generation Rate' },
      { key: 'hydrogenGenerationRateUnit', header: 'Rate Unit' },
      { key: 'hydrogenYieldPct', header: 'Hydrogen Yield (%)' },
      { key: 'cycleNumber', header: 'Cycle Number' },
      { key: 'status', header: 'Status' },
      { key: 'observations', header: 'Observations' },
      { key: 'deviations', header: 'Deviations' },
    ]);
    downloadTextFile('experimental-runs.csv', csv, 'text/csv;charset=utf-8;');
  };

  const handleImportExperimentsCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = csvToObjects(text);
    if (rows.length > 0) {
      const items: Array<Omit<ExperimentRecord, 'id'>> = rows.map((r, idx) => ({
        experimentId: r['Experiment ID'] || `EXP-IMP-${idx + 1}`,
        date: r['Date'] || todayISO(),
        catalystBatchId: r['Catalyst ID'] || '',
        feedstockId: r['Feedstock ID'] || '',
        hydrogenRichMaterial: r['Hydrogen-Rich Material'] || '',
        catalystLoading: r['Catalyst Loading'] || '',
        catalystMassG: parseNullableNum(r['Catalyst Mass (g)'] || ''),
        reactantConcentration: r['Reactant Concentration'] || '',
        methanolRatio: r['Methanol Ratio'] || '',
        temperatureC: parseNullableNum(r['Temperature (C)'] || ''),
        reactionTimeMin: parseNullableNum(r['Reaction Time (min)'] || ''),
        stirringSpeedRpm: r['Stirring Speed'] || '',
        initialConditions: r['Initial Conditions'] || '',
        hydrogenVolumeMl: parseNullableNum(r['Hydrogen Volume (mL)'] || ''),
        hydrogenGenerationRate: parseNullableNum(r['Hydrogen Generation Rate'] || ''),
        hydrogenGenerationRateUnit: r['Rate Unit'] || 'mL min⁻¹ g⁻¹',
        hydrogenYieldPct: parseNullableNum(r['Hydrogen Yield (%)'] || ''),
        theoreticalHydrogenMl: null,
        cycleNumber: parseNullableNum(r['Cycle Number'] || '') ?? 1,
        status: (['Planned', 'Completed', 'Aborted'].includes(r['Status'])
          ? r['Status']
          : 'Completed') as ExperimentRecord['status'],
        observations: r['Observations'] || '',
        deviations: r['Deviations'] || '',
        fileLinks: [],
        timeSeries: [],
      }));
      bulkImportExperiments(items);
    }
    e.target.value = '';
  };

  const handleExportTimeSeriesCsv = () => {
    if (!selectedExp) return;
    const csv = toCsv(selectedExp.timeSeries, [
      { key: 'timeMin', header: 'Time (min)' },
      { key: 'hydrogenVolumeMl', header: 'Hydrogen Volume (mL)' },
      { key: 'temperatureC', header: 'Temperature (C)' },
      { key: 'pressureBar', header: 'Pressure (bar)' },
      { key: 'observations', header: 'Observations' },
    ]);
    downloadTextFile(
      `${selectedExp.experimentId}-time-series.csv`,
      csv,
      'text/csv;charset=utf-8;'
    );
  };

  const handleImportTimeSeriesCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedExp) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = csvToObjects(text);
    const parsed: Array<Omit<TimeSeriesPoint, 'id'>> = [];
    rows.forEach((r) => {
      const t = parseNullableNum(r['Time (min)'] || r['Time'] || '');
      const v = parseNullableNum(r['Hydrogen Volume (mL)'] || r['Hydrogen volume'] || '');
      if (t !== null && v !== null) {
        parsed.push({
          timeMin: t,
          hydrogenVolumeMl: v,
          temperatureC: parseNullableNum(r['Temperature (C)'] || r['Temperature'] || ''),
          pressureBar: parseNullableNum(r['Pressure (bar)'] || r['Pressure'] || ''),
          observations: r['Observations'] || '',
        });
      }
    });
    if (parsed.length > 0) {
      replaceTimeSeries(selectedExp.id, parsed);
    }
    e.target.value = '';
  };

  const tsRates = selectedExp ? computeTimeSeriesRates(selectedExp) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Experimental Data Management</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Log methanolysis runs, time-series gas evolution readings, and transparent formula-derived metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={expCsvRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportExperimentsCsv}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => expCsvRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <Upload className="h-4 w-4" /> Import Runs CSV
          </button>
          <button
            type="button"
            onClick={handleExportExperimentsCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Export Runs CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" /> New Experiment
          </button>
        </div>
      </div>

      {/* Scientific Integrity Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <div>
          <strong>Scientific Data Policy:</strong> No experimental values are pre-filled or simulated. Derived metrics (H₂ generation rate and yield) are calculated strictly from measurements you enter, with the exact formula displayed. Actual reactor protocols must follow PI and lab safety approval.
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search experiments by ID, catalyst batch, material..."
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
        />
      </div>

      {/* Experiments Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <FlaskConical className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-semibold">No experimental records entered yet</h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Record actual laboratory runs or import raw data via CSV once preliminary and Phase 7 experiments begin.
            </p>
            <button
              type="button"
              onClick={openAdd}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" /> Record First Experiment
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-3 py-3">Exp ID</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Catalyst ID</th>
                  <th className="px-3 py-3">Feedstock</th>
                  <th className="px-3 py-3">H₂ Material</th>
                  <th className="px-3 py-3">Loading</th>
                  <th className="px-3 py-3">Conc.</th>
                  <th className="px-3 py-3">MeOH Ratio</th>
                  <th className="px-3 py-3">Temp (°C)</th>
                  <th className="px-3 py-3">Time (min)</th>
                  <th className="px-3 py-3">H₂ Vol (mL)</th>
                  <th className="px-3 py-3">H₂ Rate</th>
                  <th className="px-3 py-3">Yield (%)</th>
                  <th className="px-3 py-3">Cycle</th>
                  <th className="px-3 py-3">File</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((exp) => {
                  const isSelected = selectedExp?.id === exp.id;
                  return (
                    <tr
                      key={exp.id}
                      onClick={() => setSelectedExpId(exp.id)}
                      className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                        isSelected ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                      }`}
                    >
                      <td className="px-3 py-2.5 font-mono font-semibold text-sky-700 dark:text-sky-400">
                        {exp.experimentId}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">{exp.date}</td>
                      <td className="px-3 py-2.5">{exp.catalystBatchId || '—'}</td>
                      <td className="px-3 py-2.5">{exp.feedstockId || '—'}</td>
                      <td className="px-3 py-2.5">{exp.hydrogenRichMaterial || '—'}</td>
                      <td className="px-3 py-2.5">{exp.catalystLoading || '—'}</td>
                      <td className="px-3 py-2.5">{exp.reactantConcentration || '—'}</td>
                      <td className="px-3 py-2.5">{exp.methanolRatio || '—'}</td>
                      <td className="px-3 py-2.5 tabular-nums">{exp.temperatureC ?? '—'}</td>
                      <td className="px-3 py-2.5 tabular-nums">{exp.reactionTimeMin ?? '—'}</td>
                      <td className="px-3 py-2.5 tabular-nums">{exp.hydrogenVolumeMl ?? '—'}</td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {exp.hydrogenGenerationRate !== null
                          ? `${exp.hydrogenGenerationRate} ${exp.hydrogenGenerationRateUnit}`
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {exp.hydrogenYieldPct !== null ? `${exp.hydrogenYieldPct}%` : '—'}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">{exp.cycleNumber ?? '—'}</td>
                      <td className="px-3 py-2.5">
                        {exp.fileLinks[0]?.url ? (
                          <a
                            href={exp.fileLinks[0].url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-sky-600 hover:underline"
                          >
                            File <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openEdit(exp)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteExperiment(exp.id)}
                          className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Time-Series Data Table for Selected Experiment */}
      {selectedExp && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold">
                <Activity className="h-4 w-4 text-sky-600" />
                Time-Series Measurements — {selectedExp.experimentId}
              </h3>
              <p className="text-xs text-slate-500">
                Observations: {selectedExp.observations || 'None'} • Deviations:{' '}
                {selectedExp.deviations || 'None'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={tsCsvRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleImportTimeSeriesCsv}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => tsCsvRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium dark:border-slate-700"
              >
                <Upload className="h-3.5 w-3.5" /> Import Time-Series CSV
              </button>
              <button
                type="button"
                onClick={handleExportTimeSeriesCsv}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium dark:border-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> Export Time-Series CSV
              </button>
            </div>
          </div>

          <form onSubmit={handleAddTsPoint} className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-6">
            <input
              type="number"
              step="any"
              required
              placeholder="Time (min) *"
              value={tsTime}
              onChange={(e) => setTsTime(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="number"
              step="any"
              required
              placeholder="H₂ Vol (mL) *"
              value={tsVol}
              onChange={(e) => setTsVol(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="number"
              step="any"
              placeholder="Temp (°C)"
              value={tsTemp}
              onChange={(e) => setTsTemp(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="number"
              step="any"
              placeholder="Pressure (bar)"
              value={tsPress}
              onChange={(e) => setTsPress(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="text"
              placeholder="Observations"
              value={tsObs}
              onChange={(e) => setTsObs(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Reading
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-3 py-2">Time (min)</th>
                  <th className="px-3 py-2">Hydrogen Volume (mL)</th>
                  <th className="px-3 py-2">Temperature (°C)</th>
                  <th className="px-3 py-2">Pressure (bar)</th>
                  <th className="px-3 py-2">Interval dV/dt (mL/min)</th>
                  <th className="px-3 py-2">Observations</th>
                  <th className="px-3 py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {selectedExp.timeSeries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                      No time-series readings logged for {selectedExp.experimentId} yet.
                    </td>
                  </tr>
                ) : (
                  selectedExp.timeSeries.map((pt, idx) => (
                    <tr key={pt.id}>
                      <td className="px-3 py-2 font-mono tabular-nums">{pt.timeMin}</td>
                      <td className="px-3 py-2 font-mono tabular-nums">{pt.hydrogenVolumeMl}</td>
                      <td className="px-3 py-2 tabular-nums">{pt.temperatureC ?? '—'}</td>
                      <td className="px-3 py-2 tabular-nums">{pt.pressureBar ?? '—'}</td>
                      <td className="px-3 py-2 font-mono tabular-nums text-sky-700 dark:text-sky-400">
                        {tsRates[idx]?.intervalRateMlPerMin ?? '—'}
                      </td>
                      <td className="px-3 py-2">{pt.observations || '—'}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => deleteTimeSeriesPoint(selectedExp.id, pt.id)}
                          className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {selectedExp.timeSeries.length > 0 && (
            <p className="mt-2 text-[11px] text-slate-500">
              Formula for interval rate: <code>dV/dt = (V_i - V_&#123;i-1&#125;) / (t_i - t_&#123;i-1&#125;)</code> computed strictly from logged readings.
            </p>
          )}
        </div>
      )}

      {/* Add / Edit Experiment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Experiment Record' : 'Record New Experiment'}
        subtitle="Enter actual planned or measured run parameters. Derived quantities only compute when raw inputs exist."
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSaveExperiment} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Experiment ID *</label>
              <input
                type="text"
                required
                value={form.experimentId}
                onChange={(e) => setForm({ ...form, experimentId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Experiment Date *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as ExperimentRecord['status'] })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Planned">Planned</option>
                <option value="Completed">Completed</option>
                <option value="Aborted">Aborted</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Catalyst Batch ID</label>
              <input
                type="text"
                list="catalyst-batches-list"
                value={form.catalystBatchId}
                onChange={(e) => setForm({ ...form, catalystBatchId: e.target.value })}
                placeholder="e.g., CAT-001"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <datalist id="catalyst-batches-list">
                {db.catalysts.map((c) => (
                  <option key={c.id} value={c.batchId}>
                    {c.name}
                  </option>
                ))}
              </datalist>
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
            <div>
              <label className="mb-1 block text-xs font-medium">Hydrogen-Rich Material</label>
              <input
                type="text"
                value={form.hydrogenRichMaterial}
                onChange={(e) => setForm({ ...form, hydrogenRichMaterial: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Catalyst Loading (label/unit)</label>
              <input
                type="text"
                value={form.catalystLoading}
                onChange={(e) => setForm({ ...form, catalystLoading: e.target.value })}
                placeholder="e.g., 50 mg or 2 wt%"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Catalyst Mass (g, numeric)</label>
              <input
                type="number"
                step="any"
                value={form.catalystMassG ?? ''}
                onChange={(e) =>
                  setForm({ ...form, catalystMassG: parseNullableNum(e.target.value) })
                }
                placeholder="Used in Rate formula"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reactant Concentration</label>
              <input
                type="text"
                value={form.reactantConcentration}
                onChange={(e) => setForm({ ...form, reactantConcentration: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Methanol-to-Material Ratio</label>
              <input
                type="text"
                value={form.methanolRatio}
                onChange={(e) => setForm({ ...form, methanolRatio: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reaction Temperature (°C)</label>
              <input
                type="number"
                step="any"
                value={form.temperatureC ?? ''}
                onChange={(e) =>
                  setForm({ ...form, temperatureC: parseNullableNum(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reaction Time (min)</label>
              <input
                type="number"
                step="any"
                value={form.reactionTimeMin ?? ''}
                onChange={(e) =>
                  setForm({ ...form, reactionTimeMin: parseNullableNum(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Stirring Speed (rpm)</label>
              <input
                type="text"
                value={form.stirringSpeedRpm}
                onChange={(e) => setForm({ ...form, stirringSpeedRpm: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Cycle Number (Reusability)</label>
              <input
                type="number"
                min={1}
                value={form.cycleNumber ?? ''}
                onChange={(e) =>
                  setForm({ ...form, cycleNumber: parseNullableNum(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Initial Conditions</label>
              <input
                type="text"
                value={form.initialConditions}
                onChange={(e) => setForm({ ...form, initialConditions: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Measured H₂ Volume (mL)</label>
              <input
                type="number"
                step="any"
                value={form.hydrogenVolumeMl ?? ''}
                onChange={(e) =>
                  setForm({ ...form, hydrogenVolumeMl: parseNullableNum(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Theoretical Max H₂ (mL, optional)</label>
              <input
                type="number"
                step="any"
                value={form.theoreticalHydrogenMl ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    theoreticalHydrogenMl: parseNullableNum(e.target.value),
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">H₂ Generation Rate (mL min⁻¹ g⁻¹)</label>
              <input
                type="number"
                step="any"
                value={form.hydrogenGenerationRate ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hydrogenGenerationRate: parseNullableNum(e.target.value),
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Hydrogen Yield (%)</label>
              <input
                type="number"
                step="any"
                value={form.hydrogenYieldPct ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hydrogenYieldPct: parseNullableNum(e.target.value),
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Data File Label</label>
              <input
                type="text"
                value={newFileLabel}
                onChange={(e) => setNewFileLabel(e.target.value)}
                placeholder="e.g., GC_Run_01.csv"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Data File Link / URL</label>
              <input
                type="text"
                value={newFileUrl}
                onChange={(e) => setNewFileUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          {/* Transparent Derived Quantity Calculator */}
          {(derivedRateInForm || derivedYieldInForm) && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                <Calculator className="h-4 w-4" /> Formula-Derived Metrics from Entered Inputs
              </div>
              <div className="flex flex-wrap gap-4">
                {derivedRateInForm && (
                  <div className="flex items-center gap-2">
                    <span>
                      <strong>{derivedRateInForm.formula}:</strong> {derivedRateInForm.value}{' '}
                      {derivedRateInForm.unit} ({derivedRateInForm.inputsSummary})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, hydrogenGenerationRate: derivedRateInForm.value })
                      }
                      className="rounded bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      Apply Rate
                    </button>
                  </div>
                )}
                {derivedYieldInForm && (
                  <div className="flex items-center gap-2">
                    <span>
                      <strong>{derivedYieldInForm.formula}:</strong> {derivedYieldInForm.value}% (
                      {derivedYieldInForm.inputsSummary})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, hydrogenYieldPct: derivedYieldInForm.value })
                      }
                      className="rounded bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      Apply Yield
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Experimental Observations</label>
              <textarea
                rows={2}
                value={form.observations}
                onChange={(e) => setForm({ ...form, observations: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Deviations from Planned Conditions</label>
              <textarea
                rows={2}
                value={form.deviations}
                onChange={(e) => setForm({ ...form, deviations: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              {editingId ? 'Save Experiment' : 'Save Experiment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
