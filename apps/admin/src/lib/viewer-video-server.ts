// Server only: viewer videos live as private files in the newsroom's Google Drive.
// The browser uploads straight to Google (Vercel accepts at most 4.5 MB per request);
// playback and deletion go through /admin/api/viewer-videos so files are never shared.
import { createClient } from '@supabase/supabase-js';

/** Same limit as MAX_BYTES in apps/mobile/src/components/Recorder.web.tsx. */
export const MAX_BYTES = 50 * 1024 * 1024;
/** Videos are played back in pieces: Vercel's CDN only caches streamed responses up to 20 MB. */
export const PART_BYTES = 16 * 1024 * 1024;
export const VIDEO_TYPES = ['video/mp4', 'video/webm'];

const FILES = 'https://www.googleapis.com/drive/v3/files';

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Supabase as the caller: row level security decides, no secret key needed. */
export function dbFor(req: Request) {
  const authorization = req.headers.get('authorization');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: authorization ? { Authorization: authorization } : {} },
  });
}

/** The signed-in caller's ID, or null. */
export async function callerId(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) return null;
  const { data } = await dbFor(req).auth.getUser(token);
  return data.user?.id ?? null;
}

let token = { value: '', expires: 0 };
async function accessToken() {
  if (Date.now() < token.expires) return token.value;
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) throw new Error('Google Drive is not set up (GOOGLE_* variables)');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: GOOGLE_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Google sign-in failed: ${body.error}`);
  token = { value: body.access_token, expires: Date.now() + (body.expires_in - 60) * 1000 };
  return token.value;
}

async function drive(url: string, init: RequestInit = {}, allow: number[] = []) {
  const res = await fetch(url, {
    ...init,
    headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${await accessToken()}` },
  });
  if (!res.ok && !allow.includes(res.status)) throw new Error(`Google Drive ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

export async function newFileId(): Promise<string> {
  return (await (await drive(`${FILES}/generateIds?count=1`)).json()).ids[0];
}

/** Opens an upload the browser can send the file to. Google allows that origin only if it is named here. */
export async function openUpload(file: { id: string; name: string; type: string; size: number }, origin: string) {
  const res = await drive('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': file.type,
      'X-Upload-Content-Length': String(file.size),
      Origin: origin,
    },
    body: JSON.stringify({ id: file.id, name: file.name, mimeType: file.type }),
  });
  return res.headers.get('location')!;
}

/** Null when the file is not in Drive. */
export async function fileInfo(id: string): Promise<{ size: number; type: string } | null> {
  const res = await drive(`${FILES}/${encodeURIComponent(id)}?fields=size,mimeType`, {}, [404]);
  if (res.status === 404) return null;
  const f = await res.json();
  return { size: Number(f.size), type: f.mimeType };
}

/** One piece of the file, or null past its end. */
export async function download(id: string, part: number) {
  const start = part * PART_BYTES;
  const res = await drive(
    `${FILES}/${encodeURIComponent(id)}?alt=media`,
    { cache: 'no-store', headers: { Range: `bytes=${start}-${start + PART_BYTES - 1}` } },
    [416],
  );
  return res.status === 416 ? null : res;
}

/** Permanent: files.delete skips Drive's trash. Already gone counts as done. */
export async function deleteFile(id: string) {
  await drive(`${FILES}/${encodeURIComponent(id)}`, { method: 'DELETE' }, [404]);
}
