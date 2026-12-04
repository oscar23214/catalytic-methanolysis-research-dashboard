import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { LiteraturePaper, ReadingStatus } from '../types/research';
import { csvToObjects, downloadTextFile, toCsv } from '../utils/csvUtils';
import { todayISO } from '../utils/dateUtils';
import { ReadingBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';

const READING_STATUSES: ReadingStatus[] = ['To Read', 'Reading', 'Read', 'Important'];

const EMPTY_PAPER: Omit<LiteraturePaper, 'id'> = {
  paperId: '',
  title: '',
  authors: '',
  publicationYear: '',
  journal: '',
  doiOrUrl: '',
  researchCategory: '',
  biomassUsed: '',
  hydrogenRichMaterial: '',
  catalystType: '',
  preparationMethod: '',
  modificationMethod: '',
  characterizationTechniques: '',
  experimentalConditions: '',
  hydrogenGenerationRate: '',
  activationEnergy: '',
  reusabilityCycles: '',
  keyFindings: '',
  researchLimitations: '',
  researchGap: '',
  notes: '',
  readingStatus: 'To Read',
  dateAdded: todayISO(),
  dateRead: '',
};

export const LiteraturePage: React.FC = () => {
  const { db, addPaper, updatePaper, deletePaper, bulkImportPapers } = useResearch();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<'paperId' | 'publicationYear' | 'title' | 'readingStatus'>('paperId');
  const [showAllCols, setShowAllCols] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<LiteraturePaper, 'id'>>(EMPTY_PAPER);

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.literature
      .filter((p) => {
        if (statusFilter !== 'all' && p.readingStatus !== statusFilter) return false;
        if (categoryFilter !== 'all' && p.researchCategory !== categoryFilter) return false;
        if (q) {
          const hay = Object.values(p).join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a[sortField] || '').localeCompare(b[sortField] || ''));
  }, [db, search, statusFilter, categoryFilter, sortField]);

  if (!db) return null;

  const categories = Array.from(
    new Set(db.literature.map((p) => p.researchCategory).filter(Boolean))
  );

  const openAdd = () => {
    const nextNum = db.literature.length + 1;
    setEditingId(null);
    setForm({
      ...EMPTY_PAPER,
      paperId: `LIT-${String(nextNum).padStart(3, '0')}`,
      dateAdded: todayISO(),
    });
    setModalOpen(true);
  };

  const openEdit = (paper: LiteraturePaper) => {
    setEditingId(paper.id);
    const { id: _ignored, ...rest } = paper;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      ...form,
      dateRead:
        form.readingStatus === 'Read' && !form.dateRead ? todayISO() : form.dateRead,
    };
    if (editingId) {
      updatePaper(editingId, payload);
    } else {
      addPaper(payload);
    }
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const csv = toCsv(filtered, [
      { key: 'paperId', header: 'Paper ID' },
      { key: 'title', header: 'Title' },
      { key: 'authors', header: 'Authors' },
      { key: 'publicationYear', header: 'Publication Year' },
      { key: 'journal', header: 'Journal' },
      { key: 'doiOrUrl', header: 'DOI / URL' },
      { key: 'researchCategory', header: 'Research Category' },
      { key: 'biomassUsed', header: 'Biomass Used' },
      { key: 'hydrogenRichMaterial', header: 'Hydrogen-Rich Material' },
      { key: 'catalystType', header: 'Catalyst Type' },
      { key: 'preparationMethod', header: 'Preparation Method' },
      { key: 'modificationMethod', header: 'Modification Method' },
      { key: 'characterizationTechniques', header: 'Characterization Techniques' },
      { key: 'experimentalConditions', header: 'Experimental Conditions' },
      { key: 'hydrogenGenerationRate', header: 'Hydrogen Generation Rate' },
      { key: 'activationEnergy', header: 'Activation Energy' },
      { key: 'reusabilityCycles', header: 'Reusability Cycles' },
      { key: 'keyFindings', header: 'Key Findings' },
      { key: 'researchLimitations', header: 'Research Limitations' },
      { key: 'researchGap', header: 'Research Gap' },
      { key: 'notes', header: 'My Notes' },
      { key: 'readingStatus', header: 'Reading Status' },
    ]);
    downloadTextFile('literature-review-database.csv', csv, 'text/csv;charset=utf-8;');
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = csvToObjects(text);
    if (rows.length > 0) {
      const mapped: Array<Omit<LiteraturePaper, 'id'>> = rows.map((r, idx) => ({
        paperId: r['Paper ID'] || r.paperId || `LIT-IMP-${idx + 1}`,
        title: r['Title'] || r.title || 'Untitled Paper',
        authors: r['Authors'] || r.authors || '',
        publicationYear: r['Publication Year'] || r.publicationYear || '',
        journal: r['Journal'] || r.journal || '',
        doiOrUrl: r['DOI / URL'] || r.doiOrUrl || '',
        researchCategory: r['Research Category'] || r.researchCategory || '',
        biomassUsed: r['Biomass Used'] || r.biomassUsed || '',
        hydrogenRichMaterial: r['Hydrogen-Rich Material'] || r.hydrogenRichMaterial || '',
        catalystType: r['Catalyst Type'] || r.catalystType || '',
        preparationMethod: r['Preparation Method'] || r.preparationMethod || '',
        modificationMethod: r['Modification Method'] || r.modificationMethod || '',
        characterizationTechniques:
          r['Characterization Techniques'] || r.characterizationTechniques || '',
        experimentalConditions: r['Experimental Conditions'] || r.experimentalConditions || '',
        hydrogenGenerationRate: r['Hydrogen Generation Rate'] || r.hydrogenGenerationRate || '',
        activationEnergy: r['Activation Energy'] || r.activationEnergy || '',
        reusabilityCycles: r['Reusability Cycles'] || r.reusabilityCycles || '',
        keyFindings: r['Key Findings'] || r.keyFindings || '',
        researchLimitations: r['Research Limitations'] || r.researchLimitations || '',
        researchGap: r['Research Gap'] || r.researchGap || '',
        notes: r['My Notes'] || r.notes || '',
        readingStatus: READING_STATUSES.includes(r['Reading Status'] as ReadingStatus)
          ? (r['Reading Status'] as ReadingStatus)
          : 'To Read',
        dateAdded: todayISO(),
        dateRead: r['Reading Status'] === 'Read' ? todayISO() : '',
      }));
      bulkImportPapers(mapped);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Literature Review Database</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track methanolysis & biochar catalyst papers across all 22 comparative scientific attributes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllCols((v) => !v)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            {showAllCols ? 'Compact Columns' : 'Show All 22 Columns'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <Upload className="h-4 w-4" /> Import CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" /> Add Paper
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, authors, biomass, catalyst, DOI, gaps..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All Reading Statuses</option>
          {READING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={sortField}
            onChange={(e) =>
              setSortField(
                e.target.value as 'paperId' | 'publicationYear' | 'title' | 'readingStatus'
              )
            }
            className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="paperId">Sort: ID</option>
            <option value="publicationYear">Sort: Year</option>
            <option value="title">Sort: Title</option>
            <option value="readingStatus">Sort: Status</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <BookOpen className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-semibold">No literature records yet</h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Start building your comparative methanolysis & biochar literature table by adding a paper or importing a CSV.
            </p>
            <button
              type="button"
              onClick={openAdd}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" /> Add First Paper
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-3 py-3">Paper ID</th>
                  <th className="px-3 py-3">Title</th>
                  <th className="px-3 py-3">Authors</th>
                  <th className="px-3 py-3">Year</th>
                  <th className="px-3 py-3">Journal</th>
                  <th className="px-3 py-3">DOI / URL</th>
                  <th className="px-3 py-3">Status</th>
                  {showAllCols && (
                    <>
                      <th className="px-3 py-3">Category</th>
                      <th className="px-3 py-3">Biomass</th>
                      <th className="px-3 py-3">H₂ Material</th>
                      <th className="px-3 py-3">Catalyst Type</th>
                      <th className="px-3 py-3">Prep Method</th>
                      <th className="px-3 py-3">Modification</th>
                      <th className="px-3 py-3">Characterization</th>
                      <th className="px-3 py-3">Conditions</th>
                      <th className="px-3 py-3">H₂ Gen Rate</th>
                      <th className="px-3 py-3">Ea</th>
                      <th className="px-3 py-3">Reusability</th>
                      <th className="px-3 py-3">Key Findings</th>
                      <th className="px-3 py-3">Limitations</th>
                      <th className="px-3 py-3">Research Gap</th>
                      <th className="px-3 py-3">My Notes</th>
                    </>
                  )}
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono font-semibold text-sky-700 dark:text-sky-400">
                      {p.paperId}
                    </td>
                    <td className="min-w-[220px] px-3 py-2.5 font-medium">{p.title}</td>
                    <td className="min-w-[140px] px-3 py-2.5 text-slate-600 dark:text-slate-400">
                      {p.authors || '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                      {p.publicationYear || '—'}
                    </td>
                    <td className="min-w-[120px] px-3 py-2.5">{p.journal || '—'}</td>
                    <td className="px-3 py-2.5">
                      {p.doiOrUrl ? (
                        <a
                          href={
                            p.doiOrUrl.startsWith('http')
                              ? p.doiOrUrl
                              : `https://doi.org/${p.doiOrUrl}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sky-600 hover:underline dark:text-sky-400"
                        >
                          Link <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        value={p.readingStatus}
                        onChange={(e) => {
                          const next = e.target.value as ReadingStatus;
                          updatePaper(p.id, {
                            readingStatus: next,
                            dateRead: next === 'Read' ? p.dateRead || todayISO() : p.dateRead,
                          });
                        }}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                      >
                        {READING_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    {showAllCols && (
                      <>
                        <td className="min-w-[120px] px-3 py-2.5">{p.researchCategory || '—'}</td>
                        <td className="min-w-[120px] px-3 py-2.5">{p.biomassUsed || '—'}</td>
                        <td className="min-w-[120px] px-3 py-2.5">{p.hydrogenRichMaterial || '—'}</td>
                        <td className="min-w-[120px] px-3 py-2.5">{p.catalystType || '—'}</td>
                        <td className="min-w-[140px] px-3 py-2.5">{p.preparationMethod || '—'}</td>
                        <td className="min-w-[140px] px-3 py-2.5">{p.modificationMethod || '—'}</td>
                        <td className="min-w-[140px] px-3 py-2.5">{p.characterizationTechniques || '—'}</td>
                        <td className="min-w-[150px] px-3 py-2.5">{p.experimentalConditions || '—'}</td>
                        <td className="min-w-[120px] px-3 py-2.5">{p.hydrogenGenerationRate || '—'}</td>
                        <td className="min-w-[90px] px-3 py-2.5">{p.activationEnergy || '—'}</td>
                        <td className="min-w-[110px] px-3 py-2.5">{p.reusabilityCycles || '—'}</td>
                        <td className="min-w-[180px] px-3 py-2.5">{p.keyFindings || '—'}</td>
                        <td className="min-w-[160px] px-3 py-2.5">{p.researchLimitations || '—'}</td>
                        <td className="min-w-[160px] px-3 py-2.5">{p.researchGap || '—'}</td>
                        <td className="min-w-[160px] px-3 py-2.5">{p.notes || '—'}</td>
                      </>
                    )}
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Edit paper"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePaper(p.id)}
                        className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Delete paper"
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

      {/* Add / Edit Paper Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Research Paper' : 'Add Research Paper'}
        subtitle="Record bibliographic details, catalyst synthesis, methanolysis metrics, and research gaps."
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Paper ID *</label>
              <input
                type="text"
                required
                value={form.paperId}
                onChange={(e) => setForm({ ...form, paperId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Publication Year</label>
              <input
                type="text"
                value={form.publicationYear}
                onChange={(e) => setForm({ ...form, publicationYear: e.target.value })}
                placeholder="e.g., 2024"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reading Status</label>
              <select
                value={form.readingStatus}
                onChange={(e) =>
                  setForm({ ...form, readingStatus: e.target.value as ReadingStatus })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {READING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium">Paper Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Authors</label>
              <input
                type="text"
                value={form.authors}
                onChange={(e) => setForm({ ...form, authors: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Journal</label>
              <input
                type="text"
                value={form.journal}
                onChange={(e) => setForm({ ...form, journal: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">DOI / URL</label>
              <input
                type="text"
                value={form.doiOrUrl}
                onChange={(e) => setForm({ ...form, doiOrUrl: e.target.value })}
                placeholder="10.1016/..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Research Category</label>
              <input
                type="text"
                value={form.researchCategory}
                onChange={(e) => setForm({ ...form, researchCategory: e.target.value })}
                placeholder="e.g., Sulfonated Biochar"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Biomass Used</label>
              <input
                type="text"
                value={form.biomassUsed}
                onChange={(e) => setForm({ ...form, biomassUsed: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Hydrogen-Rich Material</label>
              <input
                type="text"
                value={form.hydrogenRichMaterial}
                onChange={(e) => setForm({ ...form, hydrogenRichMaterial: e.target.value })}
                placeholder="e.g., NaBH4"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Catalyst Type</label>
              <input
                type="text"
                value={form.catalystType}
                onChange={(e) => setForm({ ...form, catalystType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Preparation Method</label>
              <input
                type="text"
                value={form.preparationMethod}
                onChange={(e) => setForm({ ...form, preparationMethod: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Modification Method</label>
              <input
                type="text"
                value={form.modificationMethod}
                onChange={(e) => setForm({ ...form, modificationMethod: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Characterization Techniques</label>
              <input
                type="text"
                value={form.characterizationTechniques}
                onChange={(e) =>
                  setForm({ ...form, characterizationTechniques: e.target.value })
                }
                placeholder="FTIR, SEM, BET, XRD..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Experimental Conditions</label>
              <input
                type="text"
                value={form.experimentalConditions}
                onChange={(e) => setForm({ ...form, experimentalConditions: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Hydrogen Generation Rate</label>
              <input
                type="text"
                value={form.hydrogenGenerationRate}
                onChange={(e) => setForm({ ...form, hydrogenGenerationRate: e.target.value })}
                placeholder="Include unit from paper"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Activation Energy (Ea)</label>
              <input
                type="text"
                value={form.activationEnergy}
                onChange={(e) => setForm({ ...form, activationEnergy: e.target.value })}
                placeholder="e.g., kJ/mol"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reusability Cycles</label>
              <input
                type="text"
                value={form.reusabilityCycles}
                onChange={(e) => setForm({ ...form, reusabilityCycles: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium">Key Findings</label>
              <textarea
                rows={2}
                value={form.keyFindings}
                onChange={(e) => setForm({ ...form, keyFindings: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="sm:col-span-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Research Limitations</label>
                <textarea
                  rows={2}
                  value={form.researchLimitations}
                  onChange={(e) => setForm({ ...form, researchLimitations: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Identified Research Gap</label>
                <textarea
                  rows={2}
                  value={form.researchGap}
                  onChange={(e) => setForm({ ...form, researchGap: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium">My Notes</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
              {editingId ? 'Save Paper' : 'Add Paper'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// Keep ReadingBadge imported cleanly for future card usage
export { ReadingBadge };
