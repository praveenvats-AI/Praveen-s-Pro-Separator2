import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  
  // Port configuration: Defaults to 3000 for the platform.
  const PORT = process.env.PORT || 3000;

  const io = new Server(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] }
  });

  // Health check
  app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));

  // Real-time user tracking
  const activeUsers = new Map<string, { name: string; joinedAt: number }>();
  const hostSockets = new Set<string>();
  const ADMIN_KEY = 'praveen-pro-admin';

  const broadcastState = () => {
    const list = Array.from(activeUsers.values());
    const count = activeUsers.size;
    io.emit('user_count', count);
    hostSockets.forEach(socketId => {
      io.to(socketId).emit('detailed_user_list', list);
    });
  };

  io.on('connection', (socket) => {
    socket.on('join', (name: string) => {
      activeUsers.set(socket.id, { name: name || 'Anonymous', joinedAt: Date.now() });
      broadcastState();
    });

    socket.on('authenticate_host', (key: string) => {
      if (key === ADMIN_KEY) {
        hostSockets.add(socket.id);
        socket.emit('auth_success');
        broadcastState();
      } else {
        socket.emit('auth_error', 'Invalid Host Key');
      }
    });

    socket.on('disconnect', () => {
      activeUsers.delete(socket.id);
      hostSockets.delete(socket.id);
      broadcastState();
    });
  });

  // Vite integration
  if (process.env.NODE_ENV !== 'production') {
    console.log('Starting in Development mode...');
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: false // HMR is disabled by platform, setting explicitly
      },
      appType: 'spa',
    });
    
    app.use(vite.middlewares);

    // Development Catch-all: Manually transform and serve index.html
    app.get('*', async (req, res, next) => {
      const url = req.originalUrl;
      try {
        let template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    console.log('Starting in Production mode...');
    const distPath = path.join(process.cwd(), 'dist');
    
    // Serve static files
    app.use(express.static(distPath));

    // SPA fallback
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Praveen Pro Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
