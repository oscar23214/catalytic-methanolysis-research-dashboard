import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';

const WORKSPACE_STORE = 'research-workspaces';
const FILES_STORE = 'research-files';
const DEFAULT_WORKSPACE_ID = 'primary-methanolysis-lab';
const MAX_UPLOAD_BYTES = 4.5 * 1024 * 1024; // Keep safely below Netlify Function 6 MB payload cap

interface WorkspaceAuthEnvelope {
  passcodeHash?: string | null;
  passcodeSalt?: string | null;
}

function sanitizeWorkspaceId(raw: string | null): string {
  if (!raw) return DEFAULT_WORKSPACE_ID;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (cleaned.length < 3 || cleaned.length > 64) {
    return DEFAULT_WORKSPACE_ID;
  }
  return cleaned;
}

function sanitizeFileKey(raw: string | null): string {
  if (!raw) return '';
  return raw.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 120);
}

async function verifyWorkspaceAccess(
  workspaceId: string,
  headerPasscode: string
): Promise<boolean> {
  const wsStore = getStore({ name: WORKSPACE_STORE, consistency: 'strong' });
  const envelope = (await wsStore.get(workspaceId, {
    type: 'json',
  })) as WorkspaceAuthEnvelope | null;

  if (!envelope?.passcodeHash || !envelope?.passcodeSalt) {
    return true;
  }
  if (!headerPasscode) return false;

  const encoded = new TextEncoder().encode(`${envelope.passcodeSalt}:${headerPasscode}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const actualHex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (actualHex.length !== envelope.passcodeHash.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i += 1) {
    diff |= actualHex.charCodeAt(i) ^ envelope.passcodeHash.charCodeAt(i);
  }
  return diff === 0;
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const workspaceId = sanitizeWorkspaceId(url.searchParams.get('workspaceId'));
  const headerPasscode = req.headers.get('x-workspace-passcode') ?? '';

  const authorized = await verifyWorkspaceAccess(workspaceId, headerPasscode);
  if (!authorized) {
    return Response.json(
      { error: 'Workspace passcode required or incorrect.', locked: true },
      { status: 401 }
    );
  }

  const filesStore = getStore({ name: FILES_STORE, consistency: 'strong' });

  if (req.method === 'GET') {
    const key = sanitizeFileKey(url.searchParams.get('key'));
    if (!key) {
      return Response.json({ error: 'Missing file key' }, { status: 400 });
    }
    const blobKey = `${workspaceId}/${key}`;
    const entry = await filesStore.getWithMetadata(blobKey, { type: 'arrayBuffer' });
    if (!entry || !entry.data) {
      return Response.json({ error: 'File not found' }, { status: 404 });
    }
    const meta = (entry.metadata ?? {}) as { fileName?: string; mimeType?: string };
    const mimeType = meta.mimeType || 'application/octet-stream';
    const fileName = (meta.fileName || key).replace(/["\r\n]/g, '_');

    return new Response(entry.data, {
      status: 200,
      headers: {
        'content-type': mimeType,
        'content-disposition': `inline; filename="${fileName}"`,
        'cache-control': 'private, max-age=3600',
      },
    });
  }

  if (req.method === 'POST') {
    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      return Response.json({ error: 'Expected multipart/form-data' }, { status: 400 });
    }

    const uploaded = formData.get('file');
    if (!(uploaded instanceof File)) {
      return Response.json({ error: 'Missing file field' }, { status: 400 });
    }

    if (uploaded.size > MAX_UPLOAD_BYTES) {
      return Response.json(
        { error: 'File exceeds 4.5 MB cloud upload limit per file.' },
        { status: 413 }
      );
    }

    const safeExt = uploaded.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60);
    const uniqueKey = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${safeExt}`;
    const blobKey = `${workspaceId}/${uniqueKey}`;
    const buffer = await uploaded.arrayBuffer();
    const mimeType = uploaded.type || 'application/octet-stream';

    await filesStore.set(blobKey, buffer, {
      metadata: {
        fileName: uploaded.name,
        mimeType,
        sizeBytes: uploaded.size,
      },
    });

    const fileUrl = `/api/files?workspaceId=${encodeURIComponent(workspaceId)}&key=${encodeURIComponent(uniqueKey)}`;

    return Response.json(
      {
        ok: true,
        key: uniqueKey,
        fileName: uploaded.name,
        mimeType,
        sizeBytes: uploaded.size,
        url: fileUrl,
      },
      { status: 201 }
    );
  }

  if (req.method === 'DELETE') {
    const key = sanitizeFileKey(url.searchParams.get('key'));
    if (!key) {
      return Response.json({ error: 'Missing file key' }, { status: 400 });
    }
    await filesStore.delete(`${workspaceId}/${key}`);
    return Response.json({ ok: true });
  }

  return Response.json({ error: 'Method not allowed' }, { status: 405 });
};

export const config: Config = {
  path: '/api/files',
  method: ['GET', 'POST', 'DELETE'],
};
