import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';

const STORE_NAME = 'research-workspaces';
const DEFAULT_WORKSPACE_ID = 'primary-methanolysis-lab';

interface CloudWorkspaceEnvelope {
  schemaVersion: number;
  workspaceId: string;
  updatedAt: string;
  passcodeHash: string | null;
  passcodeSalt: string | null;
  data: Record<string, unknown>;
}

function sanitizeWorkspaceId(raw: string | null): string {
  if (!raw) return DEFAULT_WORKSPACE_ID;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (cleaned.length < 3 || cleaned.length > 64) {
    return DEFAULT_WORKSPACE_ID;
  }
  return cleaned;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

async function hashPasscode(passcode: string, salt: string): Promise<string> {
  const encoded = new TextEncoder().encode(`${salt}:${passcode}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return toHex(new Uint8Array(digest));
}

async function verifyPasscode(
  passcode: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  const actualHex = await hashPasscode(passcode, salt);
  if (actualHex.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i += 1) {
    diff |= actualHex.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const workspaceId = sanitizeWorkspaceId(url.searchParams.get('workspaceId'));
  const store = getStore({ name: STORE_NAME, consistency: 'strong' });
  const headerPasscode = req.headers.get('x-workspace-passcode') ?? '';

  if (req.method === 'GET') {
    const envelope = (await store.get(workspaceId, {
      type: 'json',
    })) as CloudWorkspaceEnvelope | null;

    if (!envelope) {
      return Response.json(
        {
          exists: false,
          workspaceId,
          locked: false,
          updatedAt: null,
          data: null,
        },
        {
          headers: { 'cache-control': 'no-store' },
        }
      );
    }

    if (envelope.passcodeHash && envelope.passcodeSalt) {
      const ok =
        headerPasscode &&
        (await verifyPasscode(headerPasscode, envelope.passcodeSalt, envelope.passcodeHash));
      if (!ok) {
        return Response.json(
          {
            exists: true,
            workspaceId,
            locked: true,
            error: 'Workspace passcode required or incorrect.',
          },
          { status: 401, headers: { 'cache-control': 'no-store' } }
        );
      }
    }

    return Response.json(
      {
        exists: true,
        workspaceId,
        locked: Boolean(envelope.passcodeHash),
        updatedAt: envelope.updatedAt,
        data: envelope.data,
      },
      { headers: { 'cache-control': 'no-store' } }
    );
  }

  if (req.method === 'PUT') {
    let body: {
      data?: Record<string, unknown>;
      passcode?: string;
      newPasscode?: string;
      clearPasscode?: boolean;
      expectedUpdatedAt?: string | null;
      force?: boolean;
    };

    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'Invalid JSON request body' }, { status: 400 });
    }

    if (
      !body.data ||
      typeof body.data !== 'object' ||
      typeof body.data.schemaVersion !== 'number' ||
      !Array.isArray(body.data.tasks)
    ) {
      return Response.json(
        { error: 'Invalid research database payload' },
        { status: 400 }
      );
    }

    const existing = (await store.get(workspaceId, {
      type: 'json',
    })) as CloudWorkspaceEnvelope | null;

    const suppliedPasscode = body.passcode ?? headerPasscode;

    if (existing?.passcodeHash && existing.passcodeSalt) {
      const ok =
        suppliedPasscode &&
        (await verifyPasscode(suppliedPasscode, existing.passcodeSalt, existing.passcodeHash));
      if (!ok) {
        return Response.json(
          {
            error: 'Workspace passcode required or incorrect.',
            locked: true,
          },
          { status: 401 }
        );
      }
    }

    if (
      !body.force &&
      body.expectedUpdatedAt &&
      existing?.updatedAt &&
      existing.updatedAt > body.expectedUpdatedAt
    ) {
      return Response.json(
        {
          error: 'Cloud workspace has newer changes from another session.',
          conflict: true,
          cloudUpdatedAt: existing.updatedAt,
          cloudData: existing.data,
        },
        { status: 409 }
      );
    }

    let nextSalt = existing?.passcodeSalt ?? null;
    let nextHash = existing?.passcodeHash ?? null;

    if (body.clearPasscode) {
      nextSalt = null;
      nextHash = null;
    } else if (body.newPasscode && body.newPasscode.trim().length > 0) {
      nextSalt = generateSalt();
      nextHash = await hashPasscode(body.newPasscode.trim(), nextSalt);
    }

    const nowIso = new Date().toISOString();
    const nextEnvelope: CloudWorkspaceEnvelope = {
      schemaVersion: 1,
      workspaceId,
      updatedAt: nowIso,
      passcodeHash: nextHash,
      passcodeSalt: nextSalt,
      data: {
        ...body.data,
        lastUpdated: nowIso,
      },
    };

    await store.setJSON(workspaceId, nextEnvelope);

    return Response.json(
      {
        ok: true,
        workspaceId,
        locked: Boolean(nextHash),
        updatedAt: nowIso,
      },
      { headers: { 'cache-control': 'no-store' } }
    );
  }

  return Response.json({ error: 'Method not allowed' }, { status: 405 });
};

export const config: Config = {
  path: '/api/workspace',
  method: ['GET', 'PUT'],
};
