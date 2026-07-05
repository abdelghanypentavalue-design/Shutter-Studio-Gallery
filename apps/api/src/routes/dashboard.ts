import { Router, Request, Response } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import {
  EventRepository,
  ClientRepository,
  MediaRepository,
  AnalyticsRepository,
  ActivityRepository,
  SettingsRepository,
  StorageService,
} from '../repositories/index.js';
import { PUBLIC_URL } from '../config/index.js';
import { param } from '../utils/params.js';
import multer from 'multer';
import QRCode from 'qrcode';
import archiver from 'archiver';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 200 },
});

const events = new EventRepository();
const clients = new ClientRepository();
const media = new MediaRepository();
const analytics = new AnalyticsRepository();
const activities = new ActivityRepository();
const settings = new SettingsRepository();
const storage = new StorageService();

router.get('/stats', authMiddleware, async (_req: Request, res: Response) => {
  try {
    const eventStats = await events.getStats();
    const analyticsStats = await analytics.getGlobalStats();
    const storageUsage = await media.getStorageUsage();
    res.json({
      success: true,
      data: { ...eventStats, ...analyticsStats, storage_usage_bytes: storageUsage },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.get('/activities', authMiddleware, async (_req: Request, res: Response) => {
  try {
    const data = await activities.getRecent(15);
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.get('/events', authMiddleware, async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await events.findAll(page, limit);
    res.json({ success: true, data: result.data, total: result.total, page, limit });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.get('/events/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const event = await events.findById(param(req, 'id'));
    if (!event) {
      res.status(404).json({ success: false, error: 'Event not found' });
      return;
    }
    res.json({ success: true, data: event });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.post('/events', authMiddleware, (req, res, next) => {
  upload.fields([
    { name: 'client_logo', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
    { name: 'presented_front', maxCount: 1 },
    { name: 'presented_back', maxCount: 1 },
    { name: 'photos', maxCount: 200 },
    { name: 'videos', maxCount: 100 },
  ])(req, res, (err) => {
    if (err) {
      res.status(400).json({ success: false, error: err.message || 'Upload failed' });
      return;
    }
    next();
  });
}, async (req: Request, res: Response) => {
  try {
    const body = req.body;
    const files = req.files as Record<string, Express.Multer.File[]>;

    let logoUrl: string | undefined;
    if (files?.client_logo?.[0]) {
      logoUrl = await storage.upload(files.client_logo[0], `logos/${Date.now()}-${files.client_logo[0].originalname}`);
    }

    const client = await clients.create(body.client_name, logoUrl);

    let coverUrl: string | undefined;
    if (files?.cover?.[0]) {
      coverUrl = await storage.upload(files.cover[0], `covers/${Date.now()}-${files.cover[0].originalname}`);
    }

    let presentedFrontUrl: string | undefined;
    if (files?.presented_front?.[0]) {
      presentedFrontUrl = await storage.upload(files.presented_front[0], `presented/${Date.now()}-front-${files.presented_front[0].originalname}`);
    }

    let presentedBackUrl: string | undefined;
    if (files?.presented_back?.[0]) {
      presentedBackUrl = await storage.upload(files.presented_back[0], `presented/${Date.now()}-back-${files.presented_back[0].originalname}`);
    }

    const event = await events.create({
      client_id: client.id,
      name: body.event_name,
      description: body.description,
      start_date: body.start_date,
      end_date: body.end_date,
      publish_date: body.publish_date,
      expire_date: body.expire_date,
      theme_color: body.theme_color || '#8B5CF6',
      cover_url: coverUrl,
      presented_front_url: presentedFrontUrl,
      presented_back_url: presentedBackUrl,
      status: 'draft',
    });

    if (files?.photos) {
      for (const [i, photo] of files.photos.entries()) {
        const url = await storage.upload(photo, `events/${event.id}/photos/${Date.now()}-${photo.originalname}`);
        await media.create({
          event_id: event.id,
          type: 'photo',
          url,
          thumbnail_url: url,
          filename: photo.originalname,
          mime_type: photo.mimetype,
          size: photo.size,
          width: null,
          height: null,
          duration: null,
          is_highlight: i < 3,
          sort_order: i,
        });
      }
    }

    if (files?.videos) {
      for (const [i, video] of files.videos.entries()) {
        const url = await storage.upload(video, `events/${event.id}/videos/${Date.now()}-${video.originalname}`);
        await media.create({
          event_id: event.id,
          type: 'video',
          url,
          thumbnail_url: null,
          filename: video.originalname,
          mime_type: video.mimetype,
          size: video.size,
          width: null,
          height: null,
          duration: null,
          is_highlight: false,
          sort_order: i,
        });
      }
    }

    await activities.log('event_created', `Event "${event.name}" created`, event.id);
    res.json({ success: true, data: event, message: 'Event created successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.post('/events/:id/publish', authMiddleware, async (req: Request, res: Response) => {
  try {
    const event = await events.findById(param(req, 'id'));
    if (!event) {
      res.status(404).json({ success: false, error: 'Event not found' });
      return;
    }

    const client = event.client || (await clients.findById(event.client_id));
    const publicUrl = `${PUBLIC_URL}/${client?.name.toLowerCase().replace(/\s+/g, '-')}/${event.slug}`;
    const qrTargetUrl = `${publicUrl}?src=qr`;
    const qrPngBuffer = await QRCode.toBuffer(qrTargetUrl, { width: 512, margin: 2, color: { dark: event.theme_color } });
    const qrSvg = await QRCode.toString(qrTargetUrl, { type: 'svg', width: 512 });

    const qrPngUrl = await storage.uploadBuffer(qrPngBuffer, `qr/${event.id}.png`, 'image/png');
    const qrSvgUrl = await storage.uploadBuffer(Buffer.from(qrSvg), `qr/${event.id}.svg`, 'image/svg+xml');

    const updated = await events.update(event.id, {
      status: 'published',
      public_url: publicUrl,
      qr_code_png_url: qrPngUrl,
      qr_code_svg_url: qrSvgUrl,
      publish_date: new Date().toISOString(),
    });

    await activities.log('event_published', `Event "${event.name}" published`, event.id);
    res.json({ success: true, data: updated, message: 'Gallery published successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.delete('/events/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    await events.delete(param(req, 'id'));
    res.json({ success: true, message: 'Event deleted' });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.put('/events/:id', authMiddleware, (req, res, next) => {
  upload.fields([
    { name: 'cover', maxCount: 1 },
    { name: 'client_logo', maxCount: 1 },
    { name: 'presented_front', maxCount: 1 },
    { name: 'presented_back', maxCount: 1 },
  ])(req, res, (err) => {
    if (err) {
      res.status(400).json({ success: false, error: err.message || 'Upload failed' });
      return;
    }
    next();
  });
}, async (req: Request, res: Response) => {
  try {
    const id = param(req, 'id');
    const event = await events.findById(id);
    if (!event) {
      res.status(404).json({ success: false, error: 'Event not found' });
      return;
    }

    const body = req.body;
    const files = req.files as Record<string, Express.Multer.File[]>;

    if (body.client_name && event.client_id) {
      await clients.update(event.client_id, { name: body.client_name });
    }

    if (files?.client_logo?.[0]) {
      const logoUrl = await storage.upload(files.client_logo[0], `logos/${Date.now()}-${files.client_logo[0].originalname}`);
      await clients.update(event.client_id, { logo_url: logoUrl });
    }

    const updates: Record<string, unknown> = {};
    if (body.event_name) updates.name = body.event_name;
    if (body.description !== undefined) updates.description = body.description;
    if (body.start_date) updates.start_date = body.start_date;
    if (body.end_date) updates.end_date = body.end_date;
    if (body.publish_date) updates.publish_date = body.publish_date;
    if (body.expire_date) updates.expire_date = body.expire_date;
    if (body.theme_color) updates.theme_color = body.theme_color;
    if (body.status) updates.status = body.status;

    if (files?.cover?.[0]) {
      updates.cover_url = await storage.upload(files.cover[0], `covers/${Date.now()}-${files.cover[0].originalname}`);
    }

    if (files?.presented_front?.[0]) {
      updates.presented_front_url = await storage.upload(files.presented_front[0], `presented/${Date.now()}-front-${files.presented_front[0].originalname}`);
    }

    if (files?.presented_back?.[0]) {
      updates.presented_back_url = await storage.upload(files.presented_back[0], `presented/${Date.now()}-back-${files.presented_back[0].originalname}`);
    }

    const updated = await events.update(id, updates as Parameters<typeof events.update>[1]);
    await activities.log('event_updated', `Event "${updated.name}" updated`, id);
    res.json({ success: true, data: updated, message: 'Event updated successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.get('/events/:id/media', authMiddleware, async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const type = req.query.type as string | undefined;
    const result = await media.findByEvent(param(req, 'id'), type, page, limit);
    res.json({ success: true, ...result, page, limit, has_more: page * limit < result.total });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.get('/analytics', authMiddleware, async (_req: Request, res: Response) => {
  try {
    const stats = await analytics.getGlobalStats();
    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.get('/analytics/:eventId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const data = await analytics.getEventAnalytics(param(req, 'eventId'));
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.get('/settings', authMiddleware, async (_req: Request, res: Response) => {
  try {
    const data = await settings.get();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

router.put('/settings', authMiddleware, async (req: Request, res: Response) => {
  try {
    const data = await settings.update(req.body);
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
});

export default router;
