import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { queueEngine } from './server/queue-engine.js';
import { JobType, QueuePriority } from './server/task-types.js';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API ROUTES FIRST

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // Current cluster snapshot
  app.get('/api/cluster/snapshot', (req, res) => {
    res.json(queueEngine.getSnapshot());
  });

  // SSE Stream for real-time live updates
  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    // Send snapshot immediately
    const sendState = () => {
      try {
        const snapshot = queueEngine.getSnapshot();
        res.write(`data: ${JSON.stringify(snapshot)}\n\n`);
      } catch (err) {
        // Client disconnected or write failed
      }
    };

    sendState();
    const interval = setInterval(sendState, 800); // 800ms stream pulse

    req.on('close', () => {
      clearInterval(interval);
      res.end();
    });
  });

  // Enqueue single task
  app.post('/api/tasks/enqueue', (req, res) => {
    const { name, type, priority, payload, maxRetries, delayMs, idempotencyKey, tags } = req.body;
    if (!name || !type) {
      return res.status(400).json({ error: 'name and type are required' });
    }

    const task = queueEngine.enqueueTask({
      name,
      type: type as JobType,
      priority: (priority as QueuePriority) || 'default',
      payload: payload || {},
      maxRetries: maxRetries !== undefined ? Number(maxRetries) : 3,
      delayMs: delayMs ? Number(delayMs) : undefined,
      idempotencyKey,
      tags,
    });

    res.status(201).json(task);
  });

  // Get task detail
  app.get('/api/tasks/:id', (req, res) => {
    const task = queueEngine.getTaskById(req.params.id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.json(task);
  });

  // Cancel task
  app.post('/api/tasks/:id/cancel', (req, res) => {
    const success = queueEngine.cancelTask(req.params.id);
    res.json({ success });
  });

  // Retry single task from DLQ
  app.post('/api/tasks/:id/retry', (req, res) => {
    const success = queueEngine.retryDlqTask(req.params.id);
    res.json({ success });
  });

  // Replay all DLQ tasks
  app.post('/api/dlq/retry-all', (req, res) => {
    const count = queueEngine.retryAllDlq();
    res.json({ count, success: true });
  });

  // Clear completed tasks
  app.post('/api/tasks/clear-completed', (req, res) => {
    queueEngine.clearCompleted();
    res.json({ success: true });
  });

  // Queue controls: pause / resume
  app.post('/api/queues/:name/pause', (req, res) => {
    const { paused } = req.body;
    const name = req.params.name as QueuePriority;
    queueEngine.pauseQueue(name, Boolean(paused));
    res.json({ success: true, name, paused });
  });

  // Queue purge
  app.post('/api/queues/:name/purge', (req, res) => {
    const name = req.params.name as QueuePriority;
    queueEngine.purgeQueue(name);
    res.json({ success: true, name });
  });

  // Worker controls: scale up
  app.post('/api/workers/scale-up', (req, res) => {
    const worker = queueEngine.addWorker();
    res.status(201).json(worker);
  });

  // Worker controls: kill / crash node (chaos testing)
  app.post('/api/workers/:id/kill', (req, res) => {
    const success = queueEngine.killWorker(req.params.id);
    res.json({ success });
  });

  // Worker controls: restart node
  app.post('/api/workers/:id/restart', (req, res) => {
    const success = queueEngine.restartWorker(req.params.id);
    res.json({ success });
  });

  // Worker controls: drain node
  app.post('/api/workers/:id/drain', (req, res) => {
    const success = queueEngine.drainWorker(req.params.id);
    res.json({ success });
  });

  // Worker controls: remove node
  app.delete('/api/workers/:id', (req, res) => {
    const success = queueEngine.removeWorker(req.params.id);
    res.json({ success });
  });

  // Chaos / Load generator: burst
  app.post('/api/chaos/burst', (req, res) => {
    const { count = 10, jobType, priority } = req.body;
    queueEngine.burstLoad(Number(count), jobType, priority);
    res.json({ success: true, count });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Queue Server & Monitor running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
