import express from 'express';
import compression from 'compression';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { apiRouter } from './src/api/router';
import { errorHandler } from './src/api/middlewares/errorHandler';
import { placementService } from './src/services/placement.service';
import { checkDatabaseConnection } from './src/lib/db';
import { placementRepository } from './src/db/repository';

// Path resolution that works in both ESM (dev) and CJS (prod)
const IS_PROD = process.env.NODE_ENV === 'production';
const distPath = path.join(process.cwd(), 'dist');

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || 'localhost';

  app.use(compression({ threshold: 1024, level: 6 }));
  app.use(express.json());

  // Initialization: Seed database if empty and connected
  try {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      console.log('[Placement Week Scheduler] Database connected. Checking for initial data...');
      
      // Manual Migration: Ensure unscheduledReason column exists
      // This bypasses CLI push issues by using the established runtime connection
      try {
        const { prisma } = await import('./src/lib/db');
        await prisma.$executeRawUnsafe(`
          DO $$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 
              FROM information_schema.columns 
              WHERE table_name='Interview' AND column_name='unscheduledReason'
            ) THEN
              ALTER TABLE "Interview" ADD COLUMN "unscheduledReason" TEXT;
            END IF;
          END $$;
        `);
        
        // Also ensure enum values are present (idempotent addition)
        const statuses = ['MOVED', 'DELAYED', 'UNSCHEDULED'];
        for (const status of statuses) {
          try {
            await prisma.$executeRawUnsafe(`ALTER TYPE "InterviewStatus" ADD VALUE '${status}'`);
          } catch (e: any) {
            // Ignore "already exists" errors
            if (!e.message.includes('already exists')) {
              console.warn(`[Migration] Could not add ${status} to enum:`, e.message);
            }
          }
        }
      } catch (migErr) {
        console.error('[Placement Week Scheduler] Manual Migration Error:', migErr);
      }

      const counts = await placementRepository.getEntityCounts();
      if (counts.companies === 0) {
        console.log('[Placement Week Scheduler] Database empty. Generating initial demo dataset...');
        await placementService.generateDataset();
        console.log('[Placement Week Scheduler] Initial dataset generated successfully.');
      }
    } else {
      console.warn('[Placement Week Scheduler] Database not connected. Using in-memory fallback.');
    }
  } catch (err) {
    console.error('[Placement Week Scheduler] Initialization Warning:', err);
  }

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'The Placement Week Scheduler API',
      timestamp: new Date().toISOString(),
    });
  });

  // Mount API Router
  app.use('/api', apiRouter);

  // Mount central error handler
  app.use(errorHandler);

  // Vite middleware for development vs static build for production
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`[Placement Week Scheduler] Server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Server Startup Error]:', err);
  process.exit(1);
});
