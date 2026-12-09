import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import multer from 'multer';
import path from 'path';
import { serverConfig, systemCapabilities } from './config.js';
import authRoutes from './routes/auth.js';
import intelligenceRoutes from './routes/intelligence.js';
import memoriesRoutes from './routes/memories.js';

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);

app.use(
  cors({
    origin: serverConfig.clientOrigin,
    credentials: true,
  })
);

app.use(express.json({ limit: '5mb' }));

// Health & capabilities endpoint (never exposes secrets)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    capabilities: systemCapabilities,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/memories', memoriesRoutes);
app.use('/api', intelligenceRoutes);

// Serve built frontend in production when dist/ exists
const distPath = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Global error handler (safe messages, handles Multer file errors)
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File exceeds maximum 25 MB limit.' });
      }
      return res.status(400).json({ error: err.message });
    }
    if (err instanceof Error) {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Unexpected server error.' });
  }
);

app.listen(serverConfig.port, () => {
  console.log(
    `[MemoryMap AI API] Listening on http://localhost:${serverConfig.port} | Mode: ${systemCapabilities.mode.toUpperCase()} | Gemini: ${systemCapabilities.geminiConfigured ? 'Connected' : 'Demo Local Extractor'} | Supabase: ${systemCapabilities.supabaseConfigured ? 'Connected' : 'Local Demo Store'}`
  );
});
