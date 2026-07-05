import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Server } from 'node:http';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import galleryRoutes from './routes/gallery.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { getUploadDir } from './store/localFiles.js';
import { USE_MEMORY_STORE } from './config/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: [process.env.VITE_APP_URL || 'http://localhost:5173', 'http://localhost:5173'],
  credentials: true,
}));
app.use(compression({ level: 6, threshold: 1024 }));

if (USE_MEMORY_STORE) {
  app.use('/uploads', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  });
  app.use('/uploads', express.static(getUploadDir(), { maxAge: '7d', immutable: true }));
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use((err: Error & { status?: number; body?: unknown }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    res.status(400).json({ success: false, error: 'Invalid JSON in request body' });
    return;
  }
  next(err);
});
app.get('/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.json({ status: 'ok', service: 'shutter-studio-api', version: '1.0.0', mode: USE_MEMORY_STORE ? 'local' : 'supabase' });
});

app.use('/api/auth', authRoutes);
app.use('/api', dashboardRoutes);
app.use('/api/gallery', galleryRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

let server: Server | null = null;

function startServer(port: number): void {
  server = app.listen(port, () => {
    console.log(`🚀 Shutter Studio API running on http://localhost:${port}`);
    if (USE_MEMORY_STORE) console.log(`📁 Local uploads: http://localhost:${port}/uploads`);
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n❌ Port ${port} is already in use. Run: npm run kill-ports\n`);
      process.exit(1);
    }
    throw err;
  });
}

function shutdown(signal: string): void {
  console.log(`\n${signal} received. Shutting down API...`);
  server?.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

startServer(PORT);

export default app;
