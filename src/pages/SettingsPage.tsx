import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  Copy,
  Database,
  Download,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { validateImportedDatabase } from '../storage/indexedDbStore';
import { downloadTextFile, toCsv } from '../utils/csvUtils';

export const SettingsPage: React.FC = () => {
  const {
    db,
    storageEngine,
    workspaceId,
    cloudSyncState,
    lastCloudSyncAt,
    pullFromCloud,
    pushToCloud,
    updateSettings,
    shiftProjectStartDate,
    restoreDatabase,
    resetToInitialTemplate,
  } = useResearch();

  const jsonInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(db?.settings.title ?? '');
  const [objective, setObjective] = useState(db?.settings.objective ?? '');
  const [piName, setPiName] = useState(db?.settings.piName ?? '');
  const [researcherName, setResearcherName] = useState(db?.settings.researcherName ?? '');
  const [startDate, setStartDate] = useState(db?.settings.startDate ?? '');
  const [restoreMode, setRestoreMode] = useState<'replace' | 'merge'>('replace');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!db) return null;

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(
      (prev) => ({
        ...prev,
        title: title.trim() || prev.title,
        objective: objective.trim() || prev.objective,
        piName: piName.trim(),
        researcherName: researcherName.trim(),
      }),
      'Updated project settings and metadata'
    );
    if (startDate && startDate !== db.settings.startDate) {
      shiftProjectStartDate(startDate, true);
    }
    setFeedback({ type: 'ok', msg: 'Project settings saved to local database.' });
  };

  const handleExportJsonBackup = () => {
    const json = JSON.stringify(db, null, 2);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `catalytic-methanolysis-backup-${stamp}.json`,
      json,
      'application/json'
    );
    setFeedback({ type: 'ok', msg: 'Full JSON research backup exported.' });
  };

  const handleImportJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!validateImportedDatabase(parsed)) {
        setFeedback({
          type: 'err',
          msg: 'Invalid backup file structure. Expected an exported ResearchDatabase JSON.',
        });
        return;
      }
      restoreDatabase(parsed, restoreMode);
      setFeedback({
        type: 'ok',
        msg: `Backup restored (${restoreMode === 'replace' ? 'replaced workspace' : 'merged records'}).`,
      });
    } catch {
      setFeedback({ type: 'err', msg: 'Failed to parse JSON backup file.' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Settings, Persistence & Backup</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Configure project metadata, theme, CSV exports, and full JSON backup/restore.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border p-3 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Cloud Sync & Offline Cache Notice */}
      <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-sky-950 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            <div className="space-y-1">
              <p className="font-semibold">
                Cloud Storage Active (Netlify Blobs) + {storageEngine} Offline Cache
              </p>
              <p>
                Workspace <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono dark:bg-slate-900">{workspaceId}</code> syncs automatically to the cloud (status: <strong>{cloudSyncState}</strong>
                {lastCloudSyncAt ? ` • last synced ${new Date(lastCloudSyncAt).toLocaleString()}` : ''}). Open{' '}
                <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono dark:bg-slate-900">
                  {typeof window !== 'undefined' ? `${window.location.origin}/?ws=${workspaceId}` : `/?ws=${workspaceId}`}
                </code>{' '}
                on any phone, tablet, or computer to access the exact same research data anywhere.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => pullFromCloud()}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-white px-2.5 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200"
            >
              Pull Cloud
            </button>
            <button
              type="button"
              onClick={() => pushToCloud(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Push Cloud
            </button>
            <button
              type="button"
              onClick={async () => {
                if (typeof window === 'undefined') return;
                const url = `${window.location.origin}/?ws=${encodeURIComponent(workspaceId)}`;
                await navigator.clipboard?.writeText(url);
                setFeedback({ type: 'ok', msg: `Copied multi-device sync URL: ${url}` });
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-white px-2.5 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Sync Link
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Project Settings Form */}
        <form
          onSubmit={handleSaveMeta}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-base font-bold">Project Metadata & Theme</h3>
          <div>
            <label className="mb-1 block text-xs font-medium">Project Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Research Objective</label>
            <textarea
              rows={3}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Project Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Principal Investigator (PI)</label>
              <input
                type="text"
                value={piName}
                onChange={(e) => setPiName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Researcher Name</label>
              <input
                type="text"
                value={researcherName}
                onChange={(e) => setResearcherName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-xs font-medium">
              <span>Color Theme:</span>
              <select
                value={db.settings.theme}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    theme: e.target.value as 'light' | 'dark',
                  }))
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="light">Light (Default)</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Save Project Settings
            </button>
          </div>
        </form>

        {/* JSON Backup & Restore + CSV Center */}
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-base font-bold">
              <Database className="h-4 w-4 text-sky-600" /> JSON Backup & Restore
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Current records: {db.tasks.length} tasks • {db.literature.length} papers •{' '}
              {db.experiments.length} experiments • {db.catalysts.length} catalysts •{' '}
              {db.characterizations.length} characterizations • {db.journal.length} journal entries •{' '}
              {(db.vaultItems ?? []).length} vault items.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExportJsonBackup}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Download className="h-4 w-4" /> Download Full JSON Backup
              </button>

              <select
                value={restoreMode}
                onChange={(e) => setRestoreMode(e.target.value as 'replace' | 'merge')}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="replace">Restore Mode: Replace All</option>
                <option value="merge">Restore Mode: Merge by ID</option>
              </select>

              <input
                ref={jsonInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportJsonBackup}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
              >
                <Upload className="h-4 w-4" /> Restore JSON Backup
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold">Quick CSV Table Exports</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const csv = toCsv(db.journal, [
                    { key: 'date', header: 'Date' },
                    { key: 'category', header: 'Category' },
                    { key: 'title', header: 'Title' },
                    { key: 'notes', header: 'Notes' },
                  ]);
                  downloadTextFile('research-journal.csv', csv, 'text/csv;charset=utf-8;');
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Journal CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  const csv = toCsv(db.milestones, [
                    { key: 'title', header: 'Milestone' },
                    { key: 'phaseNumber', header: 'Phase' },
                    { key: 'targetDate', header: 'Target Date' },
                    { key: 'completedDate', header: 'Completed Date' },
                    { key: 'completed', header: 'Completed' },
                  ]);
                  downloadTextFile('research-milestones.csv', csv, 'text/csv;charset=utf-8;');
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Milestones CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  const csv = toCsv(db.equipment, [
                    { key: 'name', header: 'Equipment Name' },
                    { key: 'availability', header: 'Availability' },
                    { key: 'location', header: 'Location' },
                    { key: 'calibrationStatus', header: 'Calibration Status' },
                    { key: 'bookingNotes', header: 'Booking Notes' },
                  ]);
                  downloadTextFile('equipment-inventory.csv', csv, 'text/csv;charset=utf-8;');
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Equipment CSV
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-rose-200 bg-white p-5 shadow-sm dark:border-rose-900/60 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-base font-bold text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" /> Reset Workspace
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Reset all tasks back to the initial Phase 1–10 research roadmap and clear user-entered records. Export a JSON backup first.
            </p>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:hover:bg-rose-950/40"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Reset to Initial Roadmap
              </button>
            ) : (
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await resetToInitialTemplate();
                    setConfirmReset(false);
                    setFeedback({ type: 'ok', msg: 'Workspace reset to initial roadmap.' });
                  }}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
