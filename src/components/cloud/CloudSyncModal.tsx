import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  Copy,
  DownloadCloud,
  Lock,
  RefreshCw,
  Unlock,
  UploadCloud,
} from 'lucide-react';
import { useResearch } from '../../context/ResearchContext';
import { Modal } from '../ui/Modal';

interface CloudSyncModalProps {
  open: boolean;
  onClose: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({ open, onClose }) => {
  const {
    workspaceId,
    cloudSyncState,
    cloudLocked,
    lastCloudSyncAt,
    cloudConflictData,
    cloudError,
    pullFromCloud,
    pushToCloud,
    switchWorkspace,
    unlockWorkspace,
    setWorkspacePasscode,
    clearWorkspacePasscode,
    resolveCloudConflict,
  } = useResearch();

  const [wsInput, setWsInput] = useState(workspaceId);
  const [passInput, setPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?ws=${encodeURIComponent(workspaceId)}`
      : `/?ws=${encodeURIComponent(workspaceId)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMsg('Copy the URL manually from the box above.');
    }
  };

  const handleSwitch = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    await switchWorkspace(wsInput);
    setStatusMsg(`Switched active cloud workspace to "${wsInput.trim() || workspaceId}".`);
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const ok = await unlockWorkspace(passInput);
    if (ok) {
      setPassInput('');
      setStatusMsg('Cloud workspace unlocked and synced.');
    }
  };

  const handleSetPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const ok = await setWorkspacePasscode(newPassInput);
    if (ok) {
      setNewPassInput('');
      setStatusMsg('Passcode protection enabled on this cloud workspace.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cloud Sync & Anywhere Access (Netlify Blobs)"
      subtitle="Your research records sync automatically to Netlify Cloud so you can open them from any device."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        {cloudError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {cloudError}
          </div>
        )}
        {statusMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            {statusMsg}
          </div>
        )}

        {/* Sync Conflict Banner */}
        {cloudSyncState === 'conflict' && cloudConflictData && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs dark:border-amber-800 dark:bg-amber-950/40">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="space-y-2">
                <p className="font-semibold text-amber-900 dark:text-amber-200">
                  Sync conflict detected: another device updated the cloud at{' '}
                  {new Date(cloudConflictData.lastUpdated).toLocaleString()}.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => resolveCloudConflict('keep-cloud')}
                    className="rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-700"
                  >
                    Use Latest Cloud Version
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveCloudConflict('overwrite-cloud')}
                    className="rounded-lg border border-amber-400 px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 dark:text-amber-200"
                  >
                    Overwrite Cloud with This Device
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Unlock Prompt if Locked */}
        {cloudSyncState === 'locked' && (
          <form
            onSubmit={handleUnlock}
            className="space-y-3 rounded-xl border border-amber-300 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/30"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
              <Lock className="h-4 w-4" /> This cloud workspace is passcode-protected
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                required
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="Enter workspace passcode..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Unlock & Sync
              </button>
            </div>
          </form>
        )}

        {/* Current Cloud Status & Manual Sync */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <Cloud className="h-4 w-4 text-sky-600" />
              <span className="font-semibold">Status:</span>
              <span className="uppercase tracking-wide font-bold text-sky-700 dark:text-sky-400">
                {cloudSyncState}
              </span>
              {cloudLocked && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <Lock className="h-3 w-3" /> Passcode Protected
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-500">
              Last cloud sync:{' '}
              {lastCloudSyncAt ? new Date(lastCloudSyncAt).toLocaleString() : 'Not yet synced'}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => pullFromCloud()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900"
            >
              <DownloadCloud className="h-3.5 w-3.5" /> Pull from Cloud
            </button>
            <button
              type="button"
              onClick={() => pushToCloud(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <UploadCloud className="h-3.5 w-3.5" /> Push to Cloud Now
            </button>
          </div>
        </div>

        {/* Shareable Anywhere Link */}
        <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <label className="block text-xs font-semibold">
            Open Your Research Workspace on Any Device (Phone / Tablet / Lab PC)
          </label>
          <p className="text-[11px] text-slate-500">
            Bookmark or open this link on any browser to connect automatically to the same cloud workspace:
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>
        </div>

        {/* Switch / Customize Workspace ID */}
        <form
          onSubmit={handleSwitch}
          className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
        >
          <label className="block text-xs font-semibold">
            Cloud Workspace ID (letters, numbers, hyphens, underscores)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={wsInput}
              onChange={(e) => setWsInput(e.target.value)}
              placeholder="e.g., oscar-methanolysis-lab"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900 dark:bg-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Switch / Create
            </button>
          </div>
        </form>

        {/* Passcode Protection */}
        <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="text-xs font-semibold">Optional Cloud Workspace Passcode</div>
          <p className="text-[11px] text-slate-500">
            Protect your cloud data with a passcode so anyone opening your workspace ID must enter it before viewing or editing.
          </p>
          <form onSubmit={handleSetPasscode} className="flex gap-2">
            <input
              type="password"
              value={newPassInput}
              onChange={(e) => setNewPassInput(e.target.value)}
              placeholder={cloudLocked ? 'New passcode...' : 'Set passcode...'}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <Lock className="h-3.5 w-3.5" /> {cloudLocked ? 'Change Passcode' : 'Lock Workspace'}
            </button>
            {cloudLocked && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await clearWorkspacePasscode();
                  if (ok) setStatusMsg('Passcode removed from cloud workspace.');
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/40"
              >
                <Unlock className="h-3.5 w-3.5" /> Remove Lock
              </button>
            )}
          </form>
        </div>
      </div>
    </Modal>
  );
};
