export type QueuePriority = 'critical' | 'high' | 'default' | 'bulk';

export type TaskStatus =
  | 'queued'
  | 'delayed'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'dlq';

export type JobType =
  | 'image_processing'
  | 'bulk_data_export'
  | 'webhook_dispatch'
  | 'llm_batch_inference'
  | 'custom_payload';

export interface TaskStep {
  name: string;
  timestamp: number;
  durationMs?: number;
  status: 'pending' | 'active' | 'completed' | 'failed';
  details?: string;
}

export interface Task {
  id: string;
  name: string;
  type: JobType;
  priority: QueuePriority;
  status: TaskStatus;
  payload: Record<string, any>;
  result?: Record<string, any>;
  error?: string;
  stackTrace?: string;
  createdAt: number;
  enqueuedAt: number;
  startedAt?: number;
  completedAt?: number;
  executionDurationMs?: number;
  totalDurationMs?: number;
  workerId?: string;
  workerName?: string;
  progress: number; // 0 to 100
  currentStep?: string;
  steps: TaskStep[];
  retryCount: number;
  maxRetries: number;
  nextRetryAt?: number;
  backoffDelayMs?: number;
  idempotencyKey?: string;
  tags?: string[];
}

export type WorkerState =
  | 'idle'
  | 'polling'
  | 'executing'
  | 'backoff'
  | 'draining'
  | 'crashed'
  | 'stopped';

export interface WorkerSlot {
  slotId: number;
  currentTaskId?: string;
  taskName?: string;
  taskType?: JobType;
  taskPriority?: QueuePriority;
  progress?: number;
  startedAt?: number;
}

export interface WorkerNode {
  id: string;
  name: string;
  state: WorkerState;
  concurrency: number;
  activeJobs: number;
  slots: WorkerSlot[];
  cpuUsage: number; // 0 - 100%
  memoryRssMb: number;
  uptimeSeconds: number;
  lastHeartbeat: number;
  processedCount: number;
  failedCount: number;
  assignedQueues: QueuePriority[];
  createdAt: number;
}

export interface QueueState {
  name: QueuePriority;
  depth: number;
  paused: boolean;
  rateLimitPerSec: number;
  inFlightCount: number;
  totalProcessed: number;
  totalFailed: number;
}

export interface ClusterMetrics {
  totalTasksProcessed: number;
  totalTasksFailed: number;
  totalTasksInDlq: number;
  currentTasksPerSec: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  activeWorkers: number;
  totalWorkers: number;
  activeSlots: number;
  totalSlots: number;
  totalQueued: number;
  totalInFlight: number;
  totalDelayed: number;
  uptimeSeconds: number;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  level: 'debug' | 'info' | 'warn' | 'error';
  source: string;
  message: string;
  taskId?: string;
  workerId?: string;
  metadata?: Record<string, any>;
}

export interface ClusterSnapshot {
  metrics: ClusterMetrics;
  queues: Record<QueuePriority, QueueState>;
  workers: WorkerNode[];
  recentTasks: Task[];
  delayedTasks: Task[];
  dlqTasks: Task[];
  recentLogs: LogEntry[];
  throughputHistory: Array<{
    timestamp: number;
    tasksPerSec: number;
    activeTasks: number;
    cpuAvg: number;
    latencyMs: number;
  }>;
}
