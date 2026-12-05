import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  File,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  ListChecks,
  Maximize2,
  Pencil,
  Plus,
  Search,
  Table as TableIcon,
  Trash2,
  Upload,
} from 'lucide-react';
import { makeId, useResearch } from '../context/ResearchContext';
import {
  deleteCloudFile,
  getStoredPasscode,
  uploadCloudFile,
} from '../storage/cloudStore';
import {
  DataVaultItem,
  VaultFileMeta,
  VaultItemType,
  VaultKeyValuePair,
  VaultTableData,
} from '../types/research';
import { downloadTextFile, escapeCsvCell, parseCsv } from '../utils/csvUtils';
import { Modal } from '../components/ui/Modal';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

const TYPE_META: Record<
  VaultItemType,
  { label: string; icon: React.ComponentType<{ className?: string }>; badge: string }
> = {
  image: {
    label: 'Image',
    icon: ImageIcon,
    badge: 'bg-pink-50 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300',
  },
  table: {
    label: 'Custom Table',
    icon: TableIcon,
    badge: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  },
  text: {
    label: 'Text / Note',
    icon: FileText,
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  file: {
    label: 'File',
    icon: File,
    badge: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
  },
  keyvalue: {
    label: 'Key-Value Specs',
    icon: ListChecks,
    badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
};

export const DataVaultPage: React.FC = () => {
  const { db, workspaceId, cloudLocked, addVaultItem, updateVaultItem, deleteVaultItem } =
    useResearch();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvTableInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | VaultItemType>('all');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Lightbox for full-size images
  const [lightboxItem, setLightboxItem] = useState<DataVaultItem | null>(null);

  // Protected image blob URL cache when workspace has passcode
  const [protectedUrls, setProtectedUrls] = useState<Record<string, string>>({});

  // Create / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [itemType, setItemType] = useState<VaultItemType>('text');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [tagsInput, setTagsInput] = useState('');
  const [description, setDescription] = useState('');
  const [textContent, setTextContent] = useState('');
  const [tableData, setTableData] = useState<VaultTableData>({
    columns: ['Column 1', 'Column 2', 'Column 3'],
    rows: [
      ['', '', ''],
      ['', '', ''],
    ],
  });
  const [keyValues, setKeyValues] = useState<VaultKeyValuePair[]>([
    { id: 'kv-1', key: '', value: '', unit: '' },
  ]);
  const [fileMeta, setFileMeta] = useState<VaultFileMeta | undefined>(undefined);
  const [relatedTaskId, setRelatedTaskId] = useState('');
  const [relatedExperimentId, setRelatedExperimentId] = useState('');
  const [relatedCatalystId, setRelatedCatalystId] = useState('');

  const vaultItems = db?.vaultItems ?? [];

  // If workspace is passcode-locked, fetch protected cloud files with header so <img> renders cleanly
  useEffect(() => {
    if (!cloudLocked) return;
    const passcode = getStoredPasscode(workspaceId);
    if (!passcode) return;
    let cancelled = false;

    const loadProtected = async () => {
      const updates: Record<string, string> = {};
      for (const item of vaultItems) {
        const cloudUrl = item.fileMeta?.cloudUrl;
        if (
          cloudUrl &&
          item.type === 'image' &&
          !item.fileMeta?.localDataUrl &&
          !protectedUrls[item.id]
        ) {
          try {
            const res = await fetch(cloudUrl, {
              headers: { 'x-workspace-passcode': passcode },
            });
            if (res.ok) {
              const blob = await res.blob();
              updates[item.id] = URL.createObjectURL(blob);
            }
          } catch {
            // ignore
          }
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setProtectedUrls((prev) => ({ ...prev, ...updates }));
      }
    };
    loadProtected();
    return () => {
      cancelled = true;
    };
  }, [cloudLocked, vaultItems, workspaceId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vaultItems.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (!q) return true;
      const tableText = item.tableData
        ? `${item.tableData.columns.join(' ')} ${item.tableData.rows.flat().join(' ')}`
        : '';
      const kvText = item.keyValues
        ? item.keyValues.map((kv) => `${kv.key} ${kv.value} ${kv.unit ?? ''}`).join(' ')
        : '';
      const hay = `${item.title} ${item.category} ${item.tags.join(' ')} ${item.description} ${
        item.textContent ?? ''
      } ${item.fileMeta?.fileName ?? ''} ${tableText} ${kvText}`.toLowerCase();
      return hay.includes(q);
    });
  }, [vaultItems, typeFilter, search]);

  if (!db) return null;

  const getItemFileSrc = (item: DataVaultItem): string => {
    if (protectedUrls[item.id]) return protectedUrls[item.id];
    return item.fileMeta?.cloudUrl || item.fileMeta?.localDataUrl || '';
  };

  const resetModal = (presetType: VaultItemType) => {
    setEditingId(null);
    setItemType(presetType);
    setTitle('');
    setCategory('General');
    setTagsInput('');
    setDescription('');
    setTextContent('');
    setTableData({
      columns: ['Parameter', 'Value', 'Notes'],
      rows: [
        ['', '', ''],
        ['', '', ''],
      ],
    });
    setKeyValues([{ id: makeId('kv'), key: '', value: '', unit: '' }]);
    setFileMeta(undefined);
    setRelatedTaskId('');
    setRelatedExperimentId('');
    setRelatedCatalystId('');
    setUploadError(null);
  };

  const openCreate = (presetType: VaultItemType) => {
    resetModal(presetType);
    setModalOpen(true);
  };

  const openEdit = (item: DataVaultItem) => {
    setEditingId(item.id);
    setItemType(item.type);
    setTitle(item.title);
    setCategory(item.category);
    setTagsInput(item.tags.join(', '));
    setDescription(item.description);
    setTextContent(item.textContent ?? '');
    setTableData(
      item.tableData ?? {
        columns: ['Column 1', 'Column 2'],
        rows: [['', '']],
      }
    );
    setKeyValues(
      item.keyValues && item.keyValues.length > 0
        ? item.keyValues
        : [{ id: makeId('kv'), key: '', value: '', unit: '' }]
    );
    setFileMeta(item.fileMeta);
    setRelatedTaskId(item.relatedTaskId ?? '');
    setRelatedExperimentId(item.relatedExperimentId ?? '');
    setRelatedCatalystId(item.relatedCatalystId ?? '');
    setUploadError(null);
    setModalOpen(true);
  };

  const processUploadedFile = async (file: File, openModalAfter = false) => {
    setUploading(true);
    setUploadError(null);
    const isImage = file.type.startsWith('image/');
    const passcode = getStoredPasscode(workspaceId);

    const cloudRes = await uploadCloudFile(workspaceId, file, passcode);

    let meta: VaultFileMeta | undefined;
    if (cloudRes.ok && cloudRes.key && cloudRes.url) {
      meta = {
        key: cloudRes.key,
        fileName: cloudRes.fileName ?? file.name,
        mimeType: cloudRes.mimeType ?? file.type,
        sizeBytes: cloudRes.sizeBytes ?? file.size,
        cloudUrl: cloudRes.url,
      };
    } else if (cloudRes.unavailable) {
      // Offline / local Vite preview fallback: embed smaller files locally (< 1.5 MB)
      if (file.size > 1.5 * 1024 * 1024) {
        setUploading(false);
        setUploadError('Offline fallback supports files up to 1.5 MB. Connect to Netlify Cloud for up to 4.5 MB.');
        return;
      }
      const dataUrl = await readFileAsDataUrl(file);
      meta = {
        key: makeId('localfile'),
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        localDataUrl: dataUrl,
      };
    } else {
      setUploading(false);
      setUploadError(cloudRes.error ?? 'Upload failed');
      return;
    }

    setUploading(false);

    if (openModalAfter) {
      resetModal(isImage ? 'image' : 'file');
      setTitle(file.name.replace(/\.[^.]+$/, ''));
      setFileMeta(meta);
      setModalOpen(true);
    } else {
      setFileMeta(meta);
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ''));
      setItemType(isImage ? 'image' : 'file');
    }
  };

  const handleImportCsvAsTable = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const matrix = parseCsv(text);
    if (matrix.length > 0) {
      const cols = matrix[0];
      const rows = matrix.slice(1).map((r) => cols.map((_, idx) => r[idx] ?? ''));
      resetModal('table');
      setTitle(file.name.replace(/\.csv$/i, ''));
      setTableData({
        columns: cols,
        rows: rows.length > 0 ? rows : [cols.map(() => '')],
      });
      setModalOpen(true);
    }
    e.target.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if ((itemType === 'image' || itemType === 'file') && !fileMeta) {
      setUploadError('Please select or paste a file/image to store.');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const payload: Omit<DataVaultItem, 'id' | 'createdAt' | 'updatedAt'> = {
      title: title.trim(),
      type: itemType,
      category: category.trim() || 'General',
      tags,
      description: description.trim(),
      textContent: itemType === 'text' ? textContent : undefined,
      tableData: itemType === 'table' ? tableData : undefined,
      keyValues:
        itemType === 'keyvalue'
          ? keyValues.filter((kv) => kv.key.trim() || kv.value.trim())
          : undefined,
      fileMeta: itemType === 'image' || itemType === 'file' ? fileMeta : undefined,
      relatedTaskId: relatedTaskId || undefined,
      relatedExperimentId: relatedExperimentId || undefined,
      relatedCatalystId: relatedCatalystId || undefined,
    };

    if (editingId) {
      updateVaultItem(editingId, payload);
    } else {
      addVaultItem(payload);
    }
    setModalOpen(false);
  };

  const handleDeleteItem = async (item: DataVaultItem) => {
    if (item.fileMeta?.cloudUrl && item.fileMeta.key) {
      await deleteCloudFile(workspaceId, item.fileMeta.key, getStoredPasscode(workspaceId));
    }
    deleteVaultItem(item.id);
  };

  const exportTableCsv = (item: DataVaultItem) => {
    if (!item.tableData) return;
    const header = item.tableData.columns.map(escapeCsvCell).join(',');
    const body = item.tableData.rows
      .map((r) => item.tableData!.columns.map((_, idx) => escapeCsvCell(r[idx] ?? '')).join(','))
      .join('\r\n');
    downloadTextFile(
      `${item.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.csv`,
      `${header}\r\n${body}`,
      'text/csv;charset=utf-8;'
    );
  };

  // Inline table editor helpers inside modal
  const addTableColumn = () => {
    setTableData((prev) => ({
      columns: [...prev.columns, `Column ${prev.columns.length + 1}`],
      rows: prev.rows.map((r) => [...r, '']),
    }));
  };

  const removeTableColumn = (colIdx: number) => {
    if (tableData.columns.length <= 1) return;
    setTableData((prev) => ({
      columns: prev.columns.filter((_, i) => i !== colIdx),
      rows: prev.rows.map((r) => r.filter((_, i) => i !== colIdx)),
    }));
  };

  const addTableRow = () => {
    setTableData((prev) => ({
      ...prev,
      rows: [...prev.rows, prev.columns.map(() => '')],
    }));
  };

  const removeTableRow = (rowIdx: number) => {
    setTableData((prev) => ({
      ...prev,
      rows: prev.rows.filter((_, i) => i !== rowIdx),
    }));
  };

  return (
    <div
      className="space-y-5"
      onPaste={(e) => {
        if (modalOpen) return;
        const pastedFile = e.clipboardData.files?.[0];
        if (pastedFile) {
          e.preventDefault();
          processUploadedFile(pastedFile, true);
        }
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Research Data Vault (Any Data)</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Store images (SEM, reactor photos, spectra), custom editable tables, text protocols, key-value specs, or any file — synced to Netlify Cloud.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) processUploadedFile(f, true);
              e.target.value = '';
            }}
          />
          <input
            ref={csvTableInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleImportCsvAsTable}
          />
          <button
            type="button"
            onClick={() => openCreate('image')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <ImageIcon className="h-4 w-4 text-pink-500" /> + Image
          </button>
          <button
            type="button"
            onClick={() => openCreate('table')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <TableIcon className="h-4 w-4 text-sky-500" /> + Custom Table
          </button>
          <button
            type="button"
            onClick={() => csvTableInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <Upload className="h-4 w-4" /> CSV → Table
          </button>
          <button
            type="button"
            onClick={() => openCreate('text')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <FileText className="h-4 w-4 text-emerald-500" /> + Text / Note
          </button>
          <button
            type="button"
            onClick={() => openCreate('keyvalue')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <ListChecks className="h-4 w-4 text-amber-500" /> + Specs
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" /> Upload Any File
          </button>
        </div>
      </div>

      {/* Drop / Paste Zone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) processUploadedFile(f, true);
        }}
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-white/60 px-4 py-3 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/60"
      >
        <span>
          Drag & drop any file or image here, or press <kbd className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">Ctrl/Cmd + V</kbd> to paste a screenshot directly into cloud storage.
        </span>
        {uploading && <span className="font-semibold text-sky-600">Uploading to Netlify Cloud…</span>}
        {uploadError && <span className="font-semibold text-rose-600">{uploadError}</span>}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `All (${vaultItems.length})` },
              { id: 'image', label: 'Images' },
              { id: 'table', label: 'Tables' },
              { id: 'text', label: 'Text & Notes' },
              { id: 'file', label: 'Files' },
              { id: 'keyvalue', label: 'Specs' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                typeFilter === t.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search titles, tags, table cells, text..."
            className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>

      {/* Vault Items Grid / List */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <FolderOpen className="h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-sm font-semibold">Your Data Vault is ready</h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Store anything that does not fit a standard form: SEM micrographs, FTIR spectra images, custom screening tables, lab protocols, PDFs, or raw instrument files.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((item) => {
            const meta = TYPE_META[item.type];
            const Icon = meta.icon;
            const fileSrc = getItemFileSrc(item);

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                        >
                          <Icon className="h-3 w-3" /> {meta.label}
                        </span>
                        <span className="text-[11px] text-slate-500">{item.category}</span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold">{item.title}</h3>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Edit item"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item)}
                        className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Delete item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {item.description && (
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                      {item.description}
                    </p>
                  )}

                  {/* Image Preview */}
                  {item.type === 'image' && fileSrc && (
                    <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                      <img
                        src={fileSrc}
                        alt={item.title}
                        className="max-h-64 w-full cursor-pointer object-contain"
                        onClick={() => setLightboxItem(item)}
                      />
                      <div className="flex items-center justify-between border-t border-slate-200 px-3 py-1.5 text-[11px] text-slate-500 dark:border-slate-800">
                        <span>
                          {item.fileMeta?.fileName} ({formatBytes(item.fileMeta?.sizeBytes ?? 0)})
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setLightboxItem(item)}
                            className="inline-flex items-center gap-1 text-sky-600 hover:underline"
                          >
                            <Maximize2 className="h-3 w-3" /> Zoom
                          </button>
                          <a
                            href={fileSrc}
                            download={item.fileMeta?.fileName || 'image'}
                            className="inline-flex items-center gap-1 text-sky-600 hover:underline"
                          >
                            <Download className="h-3 w-3" /> Download
                          </a>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Generic File Preview */}
                  {item.type === 'file' && item.fileMeta && (
                    <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{item.fileMeta.fileName}</div>
                        <div className="text-[11px] text-slate-500">
                          {item.fileMeta.mimeType || 'Binary file'} •{' '}
                          {formatBytes(item.fileMeta.sizeBytes)}
                        </div>
                      </div>
                      {fileSrc && (
                        <a
                          href={fileSrc}
                          download={item.fileMeta.fileName}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                        >
                          <Download className="h-3.5 w-3.5" /> Open / Download
                        </a>
                      )}
                    </div>
                  )}

                  {/* Text Preview */}
                  {item.type === 'text' && (
                    <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                      {item.textContent || 'Empty note'}
                    </pre>
                  )}

                  {/* Custom Table Preview */}
                  {item.type === 'table' && item.tableData && (
                    <div className="mt-3 space-y-2">
                      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold dark:border-slate-800 dark:bg-slate-800/60">
                            <tr>
                              {item.tableData.columns.map((col, idx) => (
                                <th key={idx} className="px-2.5 py-2">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {item.tableData.rows.slice(0, 6).map((row, rIdx) => (
                              <tr key={rIdx}>
                                {item.tableData!.columns.map((_, cIdx) => (
                                  <td key={cIdx} className="px-2.5 py-1.5">
                                    {row[cIdx] || '—'}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          {item.tableData.rows.length} rows × {item.tableData.columns.length} columns
                        </span>
                        <button
                          type="button"
                          onClick={() => exportTableCsv(item)}
                          className="inline-flex items-center gap-1 text-sky-600 hover:underline"
                        >
                          <Download className="h-3 w-3" /> Export CSV
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Key-Value Preview */}
                  {item.type === 'keyvalue' && item.keyValues && (
                    <dl className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 text-xs dark:divide-slate-800 dark:border-slate-800">
                      {item.keyValues.map((kv) => (
                        <div key={kv.id} className="flex justify-between px-3 py-1.5">
                          <dt className="font-medium text-slate-500">{kv.key}</dt>
                          <dd className="font-semibold">
                            {kv.value} {kv.unit ?? ''}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>

                {/* Footer tags & timestamp */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400 dark:border-slate-800">
                  <div className="flex flex-wrap gap-1">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <span>Updated {new Date(item.updatedAt).toLocaleDateString()}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Vault Item Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Data Vault Item' : 'Add Any Research Data'}
        subtitle="Store images, custom editable tables, freeform text, key-value specs, or uploaded files."
        maxWidthClass="max-w-4xl"
      >
        <form
          onSubmit={handleSave}
          className="space-y-4"
          onPaste={(e) => {
            const pastedFile = e.clipboardData.files?.[0];
            if (pastedFile) {
              e.preventDefault();
              processUploadedFile(pastedFile, false);
            }
          }}
        >
          {uploadError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {uploadError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Data Type</label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as VaultItemType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="text">Text / Protocol / Notes</option>
                <option value="table">Custom Editable Table</option>
                <option value="image">Image (PNG/JPG/SVG/Spectrum)</option>
                <option value="file">Any File (PDF/CSV/XLSX/Raw)</option>
                <option value="keyvalue">Key-Value Specs</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., SEM Image of Sulfonated Biochar"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g., Characterization, Protocol, Screening"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Description / Caption</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Tags (comma-separated)</label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="biochar, SEM, NaBH4"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          {/* Type-specific editor */}
          {itemType === 'text' && (
            <div>
              <label className="mb-1 block text-xs font-medium">Text / Protocol / Raw Content</label>
              <textarea
                rows={8}
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder="Paste or write any text, synthesis steps, equations, instrument logs..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          )}

          {(itemType === 'image' || itemType === 'file') && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold">
                  {fileMeta
                    ? `Selected: ${fileMeta.fileName} (${formatBytes(fileMeta.sizeBytes)})`
                    : 'Choose a file or paste an image from your clipboard (Ctrl/Cmd + V)'}
                </div>
                <label className="cursor-pointer rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700">
                  {uploading ? 'Uploading…' : 'Choose File'}
                  <input
                    type="file"
                    accept={itemType === 'image' ? 'image/*' : undefined}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) processUploadedFile(f, false);
                    }}
                  />
                </label>
              </div>
              {itemType === 'image' && (fileMeta?.cloudUrl || fileMeta?.localDataUrl) && (
                <img
                  src={fileMeta.cloudUrl || fileMeta.localDataUrl}
                  alt="Preview"
                  className="max-h-56 rounded-lg border border-slate-200 object-contain dark:border-slate-700"
                />
              )}
            </div>
          )}

          {itemType === 'table' && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold">Custom Editable Table</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={addTableColumn}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                  >
                    + Add Column
                  </button>
                  <button
                    type="button"
                    onClick={addTableRow}
                    className="rounded bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    + Add Row
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr>
                      {tableData.columns.map((col, cIdx) => (
                        <th key={cIdx} className="p-1">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={col}
                              onChange={(e) => {
                                const nextCols = [...tableData.columns];
                                nextCols[cIdx] = e.target.value;
                                setTableData({ ...tableData, columns: nextCols });
                              }}
                              className="w-full min-w-[110px] rounded border border-slate-300 bg-slate-50 px-2 py-1 font-semibold dark:border-slate-700 dark:bg-slate-800"
                            />
                            {tableData.columns.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeTableColumn(cIdx)}
                                className="text-rose-500 hover:text-rose-700"
                                title="Delete column"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {tableData.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {tableData.columns.map((_, cIdx) => (
                          <td key={cIdx} className="p-1">
                            <input
                              type="text"
                              value={row[cIdx] ?? ''}
                              onChange={(e) => {
                                const nextRows = tableData.rows.map((r, i) =>
                                  i === rIdx
                                    ? tableData.columns.map((__, j) =>
                                        j === cIdx ? e.target.value : r[j] ?? ''
                                      )
                                    : r
                                );
                                setTableData({ ...tableData, rows: nextRows });
                              }}
                              className="w-full min-w-[110px] rounded border border-slate-200 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                            />
                          </td>
                        ))}
                        <td className="p-1 text-center">
                          <button
                            type="button"
                            onClick={() => removeTableRow(rIdx)}
                            className="text-rose-500 hover:text-rose-700"
                            title="Delete row"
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

          {itemType === 'keyvalue' && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Key-Value Specifications</span>
                <button
                  type="button"
                  onClick={() =>
                    setKeyValues([...keyValues, { id: makeId('kv'), key: '', value: '', unit: '' }])
                  }
                  className="rounded bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white"
                >
                  + Add Pair
                </button>
              </div>
              {keyValues.map((kv, idx) => (
                <div key={kv.id} className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Property / Key"
                    value={kv.key}
                    onChange={(e) => {
                      const next = [...keyValues];
                      next[idx] = { ...kv, key: e.target.value };
                      setKeyValues(next);
                    }}
                    className="col-span-5 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    placeholder="Value"
                    value={kv.value}
                    onChange={(e) => {
                      const next = [...keyValues];
                      next[idx] = { ...kv, value: e.target.value };
                      setKeyValues(next);
                    }}
                    className="col-span-4 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    placeholder="Unit"
                    value={kv.unit ?? ''}
                    onChange={(e) => {
                      const next = [...keyValues];
                      next[idx] = { ...kv, unit: e.target.value };
                      setKeyValues(next);
                    }}
                    className="col-span-2 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => setKeyValues(keyValues.filter((item) => item.id !== kv.id))}
                    className="col-span-1 flex items-center justify-center text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Optional Links to Task / Experiment / Catalyst */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Link to Task (optional)</label>
              <select
                value={relatedTaskId}
                onChange={(e) => setRelatedTaskId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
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
              <label className="mb-1 block text-xs font-medium">Link to Experiment (optional)</label>
              <select
                value={relatedExperimentId}
                onChange={(e) => setRelatedExperimentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">None</option>
                {db.experiments.map((exp) => (
                  <option key={exp.id} value={exp.id}>
                    {exp.experimentId} ({exp.date})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Link to Catalyst Batch (optional)</label>
              <select
                value={relatedCatalystId}
                onChange={(e) => setRelatedCatalystId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">None</option>
                {db.catalysts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.batchId} — {c.name}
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
              disabled={uploading}
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {editingId ? 'Save Changes' : 'Store in Data Vault'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Image Lightbox Modal */}
      <Modal
        open={Boolean(lightboxItem)}
        onClose={() => setLightboxItem(null)}
        title={lightboxItem?.title ?? ''}
        subtitle={lightboxItem?.description}
        maxWidthClass="max-w-5xl"
      >
        {lightboxItem && (
          <div className="flex flex-col items-center gap-3">
            <img
              src={getItemFileSrc(lightboxItem)}
              alt={lightboxItem.title}
              className="max-h-[72vh] rounded-lg object-contain"
            />
          </div>
        )}
      </Modal>
    </div>
  );
};
