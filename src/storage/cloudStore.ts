import { ResearchDatabase } from '../types/research';

export const DEFAULT_WORKSPACE_ID = 'primary-methanolysis-lab';
const WORKSPACE_ID_KEY = 'cm_cloud_workspace_id';
const PASSCODE_KEY_PREFIX = 'cm_cloud_passcode_';

export type CloudSyncState =
  | 'synced'
  | 'syncing'
  | 'offline'
  | 'locked'
  | 'conflict'
  | 'error';

export function getStoredWorkspaceId(): string {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('ws');
    if (fromUrl && /^[a-zA-Z0-9_-]{3,64}$/.test(fromUrl.trim())) {
      const clean = fromUrl.trim();
      localStorage.setItem(WORKSPACE_ID_KEY, clean);
      return clean;
    }
    const stored = localStorage.getItem(WORKSPACE_ID_KEY);
    if (stored && /^[a-zA-Z0-9_-]{3,64}$/.test(stored)) {
      return stored;
    }
  }
  return DEFAULT_WORKSPACE_ID;
}

export function setStoredWorkspaceId(workspaceId: string): string {
  const clean = workspaceId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  const valid = clean.length >= 3 ? clean.slice(0, 64) : DEFAULT_WORKSPACE_ID;
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(WORKSPACE_ID_KEY, valid);
  }
  return valid;
}

export function getStoredPasscode(workspaceId: string): string {
  if (typeof localStorage === 'undefined') return '';
  return localStorage.getItem(`${PASSCODE_KEY_PREFIX}${workspaceId}`) ?? '';
}

export function setStoredPasscode(workspaceId: string, passcode: string): void {
  if (typeof localStorage === 'undefined') return;
  if (!passcode) {
    localStorage.removeItem(`${PASSCODE_KEY_PREFIX}${workspaceId}`);
  } else {
    localStorage.setItem(`${PASSCODE_KEY_PREFIX}${workspaceId}`, passcode);
  }
}

export interface CloudFetchResult {
  status: 'ok' | 'empty' | 'locked' | 'unavailable';
  locked: boolean;
  updatedAt: string | null;
  data: ResearchDatabase | null;
}

export async function fetchCloudWorkspace(
  workspaceId: string,
  passcode = ''
): Promise<CloudFetchResult> {
  try {
    const res = await fetch(
      `/api/workspace?workspaceId=${encodeURIComponent(workspaceId)}`,
      {
        method: 'GET',
        headers: passcode ? { 'x-workspace-passcode': passcode } : {},
      }
    );

    if (res.status === 401) {
      return { status: 'locked', locked: true, updatedAt: null, data: null };
    }

    if (!res.ok) {
      return { status: 'unavailable', locked: false, updatedAt: null, data: null };
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      // Happens in standalone `vite preview` or tests where /api/workspace falls back to index.html
      return { status: 'unavailable', locked: false, updatedAt: null, data: null };
    }

    const payload = (await res.json()) as {
      exists: boolean;
      locked: boolean;
      updatedAt: string | null;
      data: ResearchDatabase | null;
    };

    if (!payload.exists || !payload.data) {
      return {
        status: 'empty',
        locked: payload.locked,
        updatedAt: null,
        data: null,
      };
    }

    return {
      status: 'ok',
      locked: payload.locked,
      updatedAt: payload.updatedAt,
      data: payload.data,
    };
  } catch {
    return { status: 'unavailable', locked: false, updatedAt: null, data: null };
  }
}

export interface CloudPushResult {
  ok: boolean;
  locked?: boolean;
  conflict?: boolean;
  unavailable?: boolean;
  updatedAt?: string;
  cloudUpdatedAt?: string;
  cloudData?: ResearchDatabase;
  error?: string;
}

export async function pushCloudWorkspace(
  workspaceId: string,
  data: ResearchDatabase,
  options?: {
    passcode?: string;
    newPasscode?: string;
    clearPasscode?: boolean;
    expectedUpdatedAt?: string | null;
    force?: boolean;
  }
): Promise<CloudPushResult> {
  try {
    const res = await fetch(
      `/api/workspace?workspaceId=${encodeURIComponent(workspaceId)}`,
      {
        method: 'PUT',
        headers: {
          'content-type': 'application/json',
          ...(options?.passcode ? { 'x-workspace-passcode': options.passcode } : {}),
        },
        body: JSON.stringify({
          data,
          passcode: options?.passcode,
          newPasscode: options?.newPasscode,
          clearPasscode: options?.clearPasscode,
          expectedUpdatedAt: options?.expectedUpdatedAt,
          force: options?.force,
        }),
      }
    );

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return { ok: false, unavailable: true };
    }

    const payload = await res.json();

    if (res.status === 401) {
      return { ok: false, locked: true, error: payload.error };
    }
    if (res.status === 409) {
      return {
        ok: false,
        conflict: true,
        cloudUpdatedAt: payload.cloudUpdatedAt,
        cloudData: payload.cloudData,
        error: payload.error,
      };
    }
    if (!res.ok) {
      return { ok: false, error: payload.error || 'Cloud save failed' };
    }

    return {
      ok: true,
      locked: payload.locked,
      updatedAt: payload.updatedAt,
    };
  } catch {
    return { ok: false, unavailable: true };
  }
}

export interface CloudFileUploadResult {
  ok: boolean;
  unavailable?: boolean;
  error?: string;
  key?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  url?: string;
}

export async function uploadCloudFile(
  workspaceId: string,
  file: File,
  passcode = ''
): Promise<CloudFileUploadResult> {
  try {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(
      `/api/files?workspaceId=${encodeURIComponent(workspaceId)}`,
      {
        method: 'POST',
        headers: passcode ? { 'x-workspace-passcode': passcode } : {},
        body: form,
      }
    );
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return { ok: false, unavailable: true };
    }
    const payload = await res.json();
    if (!res.ok) {
      return { ok: false, error: payload.error || `Upload failed (${res.status})` };
    }
    return {
      ok: true,
      key: payload.key,
      fileName: payload.fileName,
      mimeType: payload.mimeType,
      sizeBytes: payload.sizeBytes,
      url: payload.url,
    };
  } catch {
    return { ok: false, unavailable: true };
  }
}

export async function deleteCloudFile(
  workspaceId: string,
  key: string,
  passcode = ''
): Promise<void> {
  try {
    await fetch(
      `/api/files?workspaceId=${encodeURIComponent(workspaceId)}&key=${encodeURIComponent(key)}`,
      {
        method: 'DELETE',
        headers: passcode ? { 'x-workspace-passcode': passcode } : {},
      }
    );
  } catch {
    // Ignore cleanup network errors
  }
}

