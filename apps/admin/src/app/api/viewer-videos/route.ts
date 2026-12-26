import { callerId, dbFor, deleteFile, fail, MAX_BYTES, newFileId, openUpload, VIDEO_TYPES } from '@/lib/viewer-video-server';

/** A signed-in reader wants to send a video: returns where to upload the file. */
export async function POST(req: Request) {
  const { title, poster, type, size } = await req.json().catch(() => ({}));
  if (typeof title !== 'string' || !title.trim() || title.length > 120 || typeof poster !== 'string') return fail(400, 'invalid');
  if (!VIDEO_TYPES.includes(type) || !Number.isInteger(size) || size <= 0) return fail(400, 'invalid');
  if (size > MAX_BYTES) return fail(413, 'too_big');
  if (!(await callerId(req))) return fail(401, 'signed_out');

  try {
    const id = await newFileId();
    const { data: unfinished, error } = await dbFor(req).rpc('start_viewer_video', { p_id: id, p_title: title, p_poster: poster });
    if (error?.message === 'viewer_video_limit') return fail(429, 'limit');
    if (error?.message === 'viewer_video_kyc') return fail(403, 'kyc');
    if (error) return fail(400, error.message);
    if (unfinished) await deleteFile(unfinished);
    const uploadUrl = await openUpload({ id, name: title.trim(), type, size }, req.headers.get('origin') ?? new URL(req.url).origin);
    return Response.json({ id, uploadUrl });
  } catch (e) {
    console.error('viewer video start', e);
    return fail(502, 'storage');
  }
}
