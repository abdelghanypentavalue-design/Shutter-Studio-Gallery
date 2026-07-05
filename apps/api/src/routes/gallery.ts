import { Router, Request, Response } from 'express';
import {
  EventRepository,
  MediaRepository,
  AnalyticsRepository,
} from '../repositories/index.js';
import archiver from 'archiver';
import { param } from '../utils/params.js';

const router = Router();
const events = new EventRepository();
const media = new MediaRepository();
const analytics = new AnalyticsRepository();

function parseUserAgent(ua: string) {
  const device = /mobile/i.test(ua) ? 'Mobile' : /tablet/i.test(ua) ? 'Tablet' : 'Desktop';
  let os = 'Unknown';
  if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac/i.test(ua)) os = 'macOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad/i.test(ua)) os = 'iOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Unknown';
  if (/chrome/i.test(ua) && !/edge/i.test(ua)) browser = 'Chrome';
  else if (/firefox/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = 'Safari';
  else if (/edge/i.test(ua)) browser = 'Edge';

  return { device, os, browser };
}

router.get('/:clientSlug/:eventSlug', async (req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    const event = await events.findBySlug(param(req, 'eventSlug'));
    if (!event) {
      res.status(404).json({ success: false, error: 'Gallery not found' });
      return;
    }

    if (event.status === 'expired' || (event.expire_date && new Date(event.expire_date) < new Date())) {
      res.json({ success: true, data: { ...event, expired: true } });
      return;
    }

    if (event.status !== 'published') {
      res.status(403).json({ success: false, error: 'Gallery not available' });
      return;
    }

    res.json({ success: true, data: event });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.get('/:clientSlug/:eventSlug/media', async (req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    const event = await events.findBySlug(param(req, 'eventSlug'));
    if (!event) {
      res.status(404).json({ success: false, error: 'Gallery not found' });
      return;
    }

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 30;
    const type = req.query.type as string | undefined;
    const result = await media.findByEvent(event.id, type, page, limit);
    res.json({ success: true, ...result, page, limit, has_more: page * limit < result.total });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.post('/:clientSlug/:eventSlug/track', async (req: Request, res: Response) => {
  try {
    const event = await events.findBySlug(param(req, 'eventSlug'));
    if (!event) {
      res.status(404).json({ success: false, error: 'Gallery not found' });
      return;
    }

    const ua = req.headers['user-agent'] || '';
    const { device, os, browser } = parseUserAgent(ua);

    await analytics.track({
      event_id: event.id,
      type: req.body.type || 'gallery_view',
      visitor_id: req.body.visitor_id || 'anonymous',
      country: req.body.country,
      device,
      os,
      browser,
      source: req.body.source || req.headers.referer,
      session_duration: req.body.session_duration,
      metadata: req.body.metadata || {},
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.get('/:clientSlug/:eventSlug/download/:mediaId', async (req: Request, res: Response) => {
  try {
    const event = await events.findBySlug(param(req, 'eventSlug'));
    if (!event) {
      res.status(404).json({ success: false, error: 'Gallery not found' });
      return;
    }

    const { data: mediaItems } = await media.findByEvent(event.id);
    const item = mediaItems.find((m) => m.id === param(req, 'mediaId'));
    if (!item) {
      res.status(404).json({ success: false, error: 'Media not found' });
      return;
    }

    await analytics.track({
      event_id: event.id,
      type: 'download',
      visitor_id: (req.query.visitor_id as string) || 'anonymous',
    });

    res.redirect(item.url);
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.get('/:clientSlug/:eventSlug/download-all', async (req: Request, res: Response) => {
  try {
    const event = await events.findBySlug(param(req, 'eventSlug'));
    if (!event) {
      res.status(404).json({ success: false, error: 'Gallery not found' });
      return;
    }

    const { data: mediaItems } = await media.findByEvent(event.id, 'photo', 1, 10000);
    const photos = mediaItems.filter((m) => m.type === 'photo');

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${event.slug}-photos.zip"`);

    const archive = archiver('zip', { zlib: { level: 5 } });
    archive.pipe(res);

    for (const photo of photos) {
      try {
        const response = await fetch(photo.url);
        const buffer = Buffer.from(await response.arrayBuffer());
        archive.append(buffer, { name: photo.filename });
      } catch {
        // skip failed downloads
      }
    }

    await archive.finalize();
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

export default router;
