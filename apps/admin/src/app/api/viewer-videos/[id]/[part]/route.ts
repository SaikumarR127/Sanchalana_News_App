import { dbFor, download, fail, MAX_BYTES, PART_BYTES, VIDEO_TYPES } from '@/lib/viewer-video-server';

type Ctx = { params: Promise<{ id: string; part: string }> };

/** One piece of the video file: accepted ones for everyone, waiting ones for reviewers (row level security decides). */
export async function GET(req: Request, { params }: Ctx) {
  const { id, part } = await params;
  // Vercel's CDN skips its cache for Range requests and new query strings. Every miss uses the free plan's
  // 10 GB a month, and running out pauses the whole site, so the players fetch the plain addresses instead.
  if (req.headers.has('range') || new URL(req.url).search) return fail(400, 'plain_request_only');
  if (!/^\d$/.test(part) || Number(part) * PART_BYTES >= MAX_BYTES) return fail(404, 'not_found');

  const { data } = await dbFor(req).from('viewer_videos').select('status').eq('id', id).maybeSingle();
  if (!data) return fail(404, 'not_found');
  try {
    const file = await download(id, Number(part));
    if (!file) return fail(404, 'not_found');
    const type = file.headers.get('content-type') ?? '';
    const headers = new Headers({
      // Uploaded by strangers and served from the dashboard's own address: never as anything but a video.
      'Content-Type': VIDEO_TYPES.find((t) => type.startsWith(t)) ?? 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      // How the player knows when it has every piece.
      'X-Video-Size': file.headers.get('content-range')?.split('/')[1] ?? '',
      'Cache-Control':
        data.status === 'approved' && !req.headers.has('authorization') ? 'public, max-age=3600, s-maxage=86400' : 'private, no-store',
    });
    const length = file.headers.get('content-length');
    if (length) headers.set('Content-Length', length);
    return new Response(file.body, { headers });
  } catch (e) {
    console.error('viewer video play', e);
    return fail(502, 'storage');
  }
}
