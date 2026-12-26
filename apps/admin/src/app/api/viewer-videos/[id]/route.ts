import { callerId, dbFor, deleteFile, fail, fileInfo, MAX_BYTES, VIDEO_TYPES } from '@/lib/viewer-video-server';

type Ctx = { params: Promise<{ id: string }> };

/** The reader's upload has finished: check the file and put it in the review queue. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!(await callerId(req))) return fail(401, 'signed_out');
  try {
    const file = await fileInfo(id);
    if (!file || file.size > MAX_BYTES || !VIDEO_TYPES.includes(file.type)) return fail(400, 'invalid');
    const { error } = await dbFor(req).rpc('submit_viewer_video', { p_id: id });
    return error ? fail(403, error.message) : Response.json({ ok: true });
  } catch (e) {
    console.error('viewer video submit', e);
    return fail(502, 'storage');
  }
}

/** Reject a waiting video or remove a published one: the Drive file first, so a failure can be retried. */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await callerId(req);
  if (!user) return fail(401, 'signed_out');
  const db = dbFor(req);
  const { data: me } = await db.from('profiles').select('role').eq('id', user).eq('active', true).maybeSingle();
  if (me?.role !== 'admin' && me?.role !== 'editor') return fail(403, 'not_allowed');
  const { data: video } = await db.from('viewer_videos').select('id').eq('id', id).maybeSingle();
  if (!video) return fail(404, 'not_found');
  try {
    await deleteFile(id);
  } catch (e) {
    console.error('viewer video delete', e);
    return fail(502, 'storage');
  }
  const { error } = await db.from('viewer_videos').delete().eq('id', id);
  return error ? fail(500, error.message) : Response.json({ ok: true });
}
