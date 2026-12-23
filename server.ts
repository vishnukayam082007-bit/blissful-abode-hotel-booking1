import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { env } from './backend/config/env.ts';
import { ensureSchema, activeDialect } from './backend/config/db.ts';
import { seedDatabase } from './backend/config/seed.ts';
import { uploadsDir } from './backend/middleware/upload.ts';
import { errorHandler } from './backend/middleware/errorHandler.ts';
import authRoutes from './backend/routes/authRoutes.ts';
import roomRoutes from './backend/routes/roomRoutes.ts';
import bookingRoutes from './backend/routes/bookingRoutes.ts';
import reviewRoutes from './backend/routes/reviewRoutes.ts';
import contactRoutes from './backend/routes/contactRoutes.ts';
import adminRoutes from './backend/routes/adminRoutes.ts';

async function bootstrap() {
  await ensureSchema();
  await seedDatabase();

  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve uploaded room photographs safely
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      dotfiles: 'ignore',
      index: false,
      maxAge: '7d',
    })
  );

  // REST API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/rooms', roomRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api', contactRoutes);
  app.use('/api/admin', adminRoutes);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', database: activeDialect });
  });

  // Error handler for API routes
  app.use('/api', errorHandler);

  // Mount Vite middleware in development, static dist in production
  const isProd = env.nodeEnv === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`Blissful Abode server listening on http://localhost:${env.port} (${activeDialect})`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start Blissful Abode server:', err);
  process.exit(1);
});
