# Distributed Task Queue & Real-Time Job Monitor

An asynchronous task processing engine and real-time monitoring dashboard built with Node.js, Express, React, and Server-Sent Events (SSE). It simulates a distributed worker cluster with priority queues, concurrency slots, exponential backoff retries, a Dead Letter Queue (DLQ), and live telemetry.

## Features

- **Priority Queue Orchestration**: Four isolated priority queues (`critical`, `high`, `default`, `bulk`) with per-queue rate limits, pause/resume controls, and queue purging.
- **Worker Pool Management**: Starts with 4 worker nodes (`Worker-01 (Orion)`, `Worker-02 (Vanguard)`, `Worker-03 (Hyperion)`, `Worker-04 (Zephyr)`), each with 2 concurrency slots. Supports dynamic scale-up, draining, simulated crashes (`kill`), restarting, and node removal.
- **Job Lifecycle & Execution Steps**: Supports 5 job types (`image_processing`, `bulk_data_export`, `webhook_dispatch`, `llm_batch_inference`, `custom_payload`) with step-by-step progress tracking, delayed scheduling, cancellation, and idempotency keys.
- **Retries & Dead Letter Queue (DLQ)**: Configurable `maxRetries` with exponential backoff and retry-all / per-task replay directly from the DLQ.
- **Real-Time SSE Telemetry**: Streams cluster snapshots every 800ms via `GET /api/stream` (throughput, latency percentiles, worker CPU/memory, queue depths, and live structured logs).
- **Chaos & Load Testing**: Built-in `+10 Burst` and `+50 Stress` triggers in the header plus node-crash simulation for testing fault tolerance.
- **Interactive Dashboard Views**:
  - **Cluster Overview** — high-level throughput/latency metrics, worker pool status, and active task stream
  - **Worker Pool** — per-node CPU/RAM metrics, slot utilization, and lifecycle actions
  - **Queues & DLQ** — queue depths, rate limits, delayed tasks, and DLQ replay controls
  - **Task Stream** — live filterable job table and detailed task execution modal
  - **Topology Map** — visual cluster architecture and routing view
  - **CS Fundamentals** — interactive architecture guide
  - **Live Logs** — real-time structured log console

## Tech Stack

- **Backend**: Node.js, Express, TypeScript (`tsx`)
- **Frontend**: React 19, Vite 6, Tailwind CSS v4, Recharts, Lucide React, Motion
- **Real-Time Transport**: Server-Sent Events (SSE)

## Project Structure

```text
├── server.ts                  # Express server, API routes, SSE stream & Vite middleware
├── server/
│   ├── queue-engine.ts        # In-memory distributed queue, scheduler & worker simulator
│   └── task-types.ts          # Shared TypeScript interfaces for tasks, queues & workers
├── src/
│   ├── App.tsx                # Main dashboard layout and tab routing
│   ├── context/QueueContext.tsx
│   ├── types.ts
│   └── components/            # Dashboard views, charts, topology & modals
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended; tested on Node v22)
- **npm**

### Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. *(Optional)* Copy `.env.example` to `.env.local` if configuring `GEMINI_API_KEY` or `APP_URL`:
   ```bash
   cp .env.example .env.local
   ```

### Running in Development

Start the Express backend + Vite dev server on port `3000`:

```bash
npm run dev
```

> **Windows Note:** If your project directory path contains `&` (such as `distributed-task-queue-&-real-time-job-monitor`), `cmd.exe` shim scripts like `npm run dev` may fail to parse `.bin\tsx.cmd`. Run the server directly with Node instead:
> ```bash
> node ./node_modules/tsx/dist/cli.mjs server.ts
> ```

Then open **http://localhost:3000** in your browser.

### Building for Production

```bash
npm run build
npm start
```

### Deploying to Vercel

This repository includes [vercel.json](vercel.json) configured to build the Vite frontend (`vite build` -> `dist/`). When deployed without a Node/Express backend, the dashboard automatically falls back to running the `DistributedQueueEngine` simulation locally in the browser so all queues, workers, logs, and chaos controls work out of the box.

### Type Checking

```bash
npm run lint
```

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health check |
| `GET` | `/api/cluster/snapshot` | Current cluster snapshot |
| `GET` | `/api/stream` | SSE stream pushing cluster snapshots every 800ms |
| `POST` | `/api/tasks/enqueue` | Enqueue a new task (`name`, `type`, `priority`, `payload`, `maxRetries`, `delayMs`, `idempotencyKey`, `tags`) |
| `GET` | `/api/tasks/:id` | Get full details for a task |
| `POST` | `/api/tasks/:id/cancel` | Cancel an active or queued task |
| `POST` | `/api/tasks/:id/retry` | Retry a single task from the DLQ |
| `POST` | `/api/dlq/retry-all` | Replay all tasks in the DLQ |
| `POST` | `/api/tasks/clear-completed` | Clear completed task history |
| `POST` | `/api/queues/:name/pause` | Pause or resume a queue (`critical`, `high`, `default`, `bulk`) |
| `POST` | `/api/queues/:name/purge` | Purge all queued tasks in a queue |
| `POST` | `/api/workers/scale-up` | Add a new worker node to the pool |
| `POST` | `/api/workers/:id/kill` | Simulate a worker crash |
| `POST` | `/api/workers/:id/restart` | Restart a crashed/stopped worker |
| `POST` | `/api/workers/:id/drain` | Drain a worker before stopping |
| `DELETE` | `/api/workers/:id` | Remove a worker node |
| `POST` | `/api/chaos/burst` | Inject a burst of tasks (`count`, `jobType`, `priority`) |
