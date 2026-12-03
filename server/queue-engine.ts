import {
  ClusterMetrics,
  ClusterSnapshot,
  JobType,
  LogEntry,
  QueuePriority,
  QueueState,
  Task,
  TaskStep,
  WorkerNode,
  WorkerSlot,
  WorkerState,
} from './task-types.js';

export class DistributedQueueEngine {
  private queues: Record<QueuePriority, Task[]> = {
    critical: [],
    high: [],
    default: [],
    bulk: [],
  };

  private queueStates: Record<QueuePriority, QueueState> = {
    critical: {
      name: 'critical',
      depth: 0,
      paused: false,
      rateLimitPerSec: 50,
      inFlightCount: 0,
      totalProcessed: 0,
      totalFailed: 0,
    },
    high: {
      name: 'high',
      depth: 0,
      paused: false,
      rateLimitPerSec: 30,
      inFlightCount: 0,
      totalProcessed: 0,
      totalFailed: 0,
    },
    default: {
      name: 'default',
      depth: 0,
      paused: false,
      rateLimitPerSec: 20,
      inFlightCount: 0,
      totalProcessed: 0,
      totalFailed: 0,
    },
    bulk: {
      name: 'bulk',
      depth: 0,
      paused: false,
      rateLimitPerSec: 10,
      inFlightCount: 0,
      totalProcessed: 0,
      totalFailed: 0,
    },
  };

  private delayedTasks: Task[] = [];
  private inFlightTasks: Map<string, { task: Task; workerId: string; slotId: number; leaseExpiresAt: number }> = new Map();
  private completedTasks: Task[] = [];
  private dlqTasks: Task[] = [];
  private workers: Map<string, WorkerNode> = new Map();
  private logs: LogEntry[] = [];
  private startTime: number = Date.now();

  // Telemetry & metrics
  private throughputHistory: Array<{
    timestamp: number;
    tasksPerSec: number;
    activeTasks: number;
    cpuAvg: number;
    latencyMs: number;
  }> = [];

  private totalProcessedCount = 0;
  private totalFailedCount = 0;
  private latencies: number[] = [];
  private processedInLastSecond = 0;

  // Background loops
  private schedulerInterval: ReturnType<typeof setInterval> | null = null;
  private metricsInterval: ReturnType<typeof setInterval> | null = null;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  // Active execution promises
  private activeExecutions: Map<string, { cancel: () => void }> = new Map();

  constructor() {
    this.initDefaultWorkers();
    this.startEngineLoops();
    this.seedInitialTasks();
  }

  private initDefaultWorkers() {
    const workerNames = [
      { name: 'Worker-01 (Orion)', queues: ['critical', 'high', 'default', 'bulk'] as QueuePriority[] },
      { name: 'Worker-02 (Vanguard)', queues: ['critical', 'high', 'default', 'bulk'] as QueuePriority[] },
      { name: 'Worker-03 (Hyperion)', queues: ['default', 'bulk'] as QueuePriority[] },
      { name: 'Worker-04 (Zephyr)', queues: ['critical', 'high'] as QueuePriority[] },
    ];

    for (let i = 0; i < workerNames.length; i++) {
      const id = `w-${i + 1}`;
      const concurrency = 2;
      const slots: WorkerSlot[] = Array.from({ length: concurrency }, (_, sIdx) => ({
        slotId: sIdx,
      }));

      const worker: WorkerNode = {
        id,
        name: workerNames[i].name,
        state: 'idle',
        concurrency,
        activeJobs: 0,
        slots,
        cpuUsage: 12 + Math.floor(Math.random() * 10),
        memoryRssMb: 85 + Math.floor(Math.random() * 20),
        uptimeSeconds: 0,
        lastHeartbeat: Date.now(),
        processedCount: 0,
        failedCount: 0,
        assignedQueues: workerNames[i].queues,
        createdAt: Date.now(),
      };

      this.workers.set(id, worker);
    }

    this.addLog('info', 'CLUSTER_INIT', 'Distributed Worker Cluster initialized with 4 nodes.');
  }

  private seedInitialTasks() {
    // Seed some initial demonstration tasks
    this.enqueueTask({
      name: 'Transcode High-Res Asset Pack #104',
      type: 'image_processing',
      priority: 'high',
      payload: {
        dimensions: '3840x2160',
        filters: ['sharpen', 'color_grade', 'watermark'],
        targetFormat: 'webp',
        sourceUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe',
      },
      maxRetries: 3,
    });

    this.enqueueTask({
      name: 'Generate Global Financial Report Q3',
      type: 'bulk_data_export',
      priority: 'default',
      payload: {
        rowCount: 85000,
        format: 'csv.gz',
        columns: ['tx_id', 'amount', 'timestamp', 'status', 'merchant_id'],
        includeAuditTrail: true,
      },
      maxRetries: 2,
    });

    this.enqueueTask({
      name: 'Webhook: Sync Stripe Payment Event #9283',
      type: 'webhook_dispatch',
      priority: 'critical',
      payload: {
        targetUrl: 'https://api.merchant-gateway.internal/webhooks/payment',
        event: 'payment_intent.succeeded',
        amount: 49900,
        currency: 'usd',
      },
      maxRetries: 4,
    });
  }

  private startEngineLoops() {
    // 1. Queue Dispatcher & Worker Polling Loop (every 100ms)
    this.schedulerInterval = setInterval(() => {
      this.processDelayedQueue();
      this.dispatchTasksToWorkers();
    }, 100);

    // 2. Metrics & Telemetry Sample Loop (every 1000ms)
    this.metricsInterval = setInterval(() => {
      this.sampleTelemetry();
    }, 1000);

    // 3. Heartbeat & Orphan Sweep Loop (every 1500ms)
    this.heartbeatInterval = setInterval(() => {
      this.sweepHeartbeatsAndOrphans();
    }, 1500);
  }

  public addLog(
    level: 'debug' | 'info' | 'warn' | 'error',
    source: string,
    message: string,
    metadata?: Record<string, any>,
    taskId?: string,
    workerId?: string
  ) {
    const entry: LogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: Date.now(),
      level,
      source,
      message,
      metadata,
      taskId,
      workerId,
    };

    this.logs.unshift(entry);
    if (this.logs.length > 250) {
      this.logs.pop();
    }
  }

  public enqueueTask(params: {
    name: string;
    type: JobType;
    priority?: QueuePriority;
    payload?: Record<string, any>;
    maxRetries?: number;
    delayMs?: number;
    idempotencyKey?: string;
    tags?: string[];
  }): Task {
    const priority: QueuePriority = params.priority || 'default';
    const id = `task-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const now = Date.now();

    // Check idempotency if provided
    if (params.idempotencyKey) {
      const existing = this.findTaskByIdempotency(params.idempotencyKey);
      if (existing) {
        this.addLog('warn', 'IDEMPOTENCY', `Task with idempotency key ${params.idempotencyKey} already exists (${existing.id}). Returning existing.`, {
          key: params.idempotencyKey,
        });
        return existing;
      }
    }

    const task: Task = {
      id,
      name: params.name,
      type: params.type,
      priority,
      status: params.delayMs && params.delayMs > 0 ? 'delayed' : 'queued',
      payload: params.payload || {},
      createdAt: now,
      enqueuedAt: now,
      progress: 0,
      steps: [
        {
          name: 'Task Enqueued',
          timestamp: now,
          status: 'completed',
          details: `Priority [${priority.toUpperCase()}], Max Retries: ${params.maxRetries ?? 3}`,
        },
      ],
      retryCount: 0,
      maxRetries: params.maxRetries !== undefined ? params.maxRetries : 3,
      idempotencyKey: params.idempotencyKey,
      tags: params.tags || [params.type, priority],
    };

    if (params.delayMs && params.delayMs > 0) {
      task.nextRetryAt = now + params.delayMs;
      task.backoffDelayMs = params.delayMs;
      this.delayedTasks.push(task);
      this.addLog(
        'info',
        'DELAY_SCHEDULER',
        `Task [${task.id}] scheduled for delayed execution in ${(params.delayMs / 1000).toFixed(1)}s`,
        { delayMs: params.delayMs },
        task.id
      );
    } else {
      this.queues[priority].push(task);
      this.queueStates[priority].depth = this.queues[priority].length;
      this.addLog(
        'info',
        'DISPATCHER',
        `Enqueued task [${task.name}] into queue '${priority}'`,
        { priority, queueDepth: this.queues[priority].length },
        task.id
      );
    }

    return task;
  }

  private findTaskByIdempotency(key: string): Task | null {
    for (const p of Object.keys(this.queues) as QueuePriority[]) {
      const match = this.queues[p].find((t) => t.idempotencyKey === key);
      if (match) return match;
    }
    for (const [, inflight] of this.inFlightTasks) {
      if (inflight.task.idempotencyKey === key) return inflight.task;
    }
    const completed = this.completedTasks.find((t) => t.idempotencyKey === key);
    if (completed) return completed;
    return null;
  }

  private processDelayedQueue() {
    const now = Date.now();
    const readyIndices: number[] = [];

    for (let i = 0; i < this.delayedTasks.length; i++) {
      const task = this.delayedTasks[i];
      if (task.nextRetryAt && task.nextRetryAt <= now) {
        readyIndices.push(i);
      }
    }

    if (readyIndices.length > 0) {
      // Process backwards to safely splice
      for (let i = readyIndices.length - 1; i >= 0; i--) {
        const idx = readyIndices[i];
        const [task] = this.delayedTasks.splice(idx, 1);
        task.status = 'queued';
        task.enqueuedAt = now;
        this.queues[task.priority].push(task);
        this.queueStates[task.priority].depth = this.queues[task.priority].length;

        this.addLog(
          'info',
          'RETRY_MANAGER',
          `Delayed task [${task.id}] timer expired. Moved to '${task.priority}' queue.`,
          { retryCount: task.retryCount },
          task.id
        );
      }
    }
  }

  private dispatchTasksToWorkers() {
    const priorityOrder: QueuePriority[] = ['critical', 'high', 'default', 'bulk'];

    // Iterate through workers to find available slots
    for (const [, worker] of this.workers) {
      if (worker.state === 'crashed' || worker.state === 'stopped' || worker.state === 'draining') {
        continue;
      }

      // Check available slots in this worker
      for (const slot of worker.slots) {
        if (slot.currentTaskId) {
          continue; // Slot occupied
        }

        // Find highest priority task this worker is assigned to handle
        let candidateTask: Task | null = null;
        let candidatePriority: QueuePriority | null = null;

        for (const prio of priorityOrder) {
          if (!worker.assignedQueues.includes(prio)) continue;
          if (this.queueStates[prio].paused) continue;

          if (this.queues[prio].length > 0) {
            candidateTask = this.queues[prio].shift() || null;
            candidatePriority = prio;
            this.queueStates[prio].depth = this.queues[prio].length;
            break;
          }
        }

        if (candidateTask && candidatePriority) {
          this.assignTaskToWorkerSlot(candidateTask, worker, slot);
        }
      }
    }
  }

  private assignTaskToWorkerSlot(task: Task, worker: WorkerNode, slot: WorkerSlot) {
    const now = Date.now();
    task.status = 'running';
    task.startedAt = now;
    task.workerId = worker.id;
    task.workerName = worker.name;
    task.currentStep = 'Acquired Lock & Initializing';

    task.steps.push({
      name: 'Worker Claimed Lock',
      timestamp: now,
      status: 'active',
      details: `Worker ${worker.name} (Slot #${slot.slotId}) acquired execution lease.`,
    });

    slot.currentTaskId = task.id;
    slot.taskName = task.name;
    slot.taskType = task.type;
    slot.taskPriority = task.priority;
    slot.progress = 0;
    slot.startedAt = now;

    worker.activeJobs++;
    worker.state = 'executing';
    this.queueStates[task.priority].inFlightCount++;

    // Lease valid for 15s (heartbeats renew lease)
    const leaseExpiresAt = now + 15000;
    this.inFlightTasks.set(task.id, {
      task,
      workerId: worker.id,
      slotId: slot.slotId,
      leaseExpiresAt,
    });

    this.addLog(
      'info',
      'IPC_BROKER',
      `Worker [${worker.name}] claimed task [${task.id}] (Priority: ${task.priority.toUpperCase()})`,
      { workerId: worker.id, slotId: slot.slotId },
      task.id,
      worker.id
    );

    // Start execution in background
    this.executeTask(task, worker, slot);
  }

  private async executeTask(task: Task, worker: WorkerNode, slot: WorkerSlot) {
    let isCancelled = false;
    this.activeExecutions.set(task.id, {
      cancel: () => {
        isCancelled = true;
      },
    });

    const startTime = Date.now();

    try {
      // Define task execution stages based on type
      const stages = this.getTaskStages(task);

      for (let i = 0; i < stages.length; i++) {
        if (isCancelled || worker.state === 'crashed') {
          throw new Error(isCancelled ? 'Task manually cancelled by operator' : 'Worker process crashed abruptly');
        }

        const stage = stages[i];
        task.currentStep = stage.name;
        task.progress = Math.round(((i) / stages.length) * 100);
        slot.progress = task.progress;

        const stageStep: TaskStep = {
          name: stage.name,
          timestamp: Date.now(),
          status: 'active',
          details: stage.details,
        };
        task.steps.push(stageStep);

        // Simulate step execution duration
        const stepDuration = stage.durationMs;
        await new Promise((resolve) => setTimeout(resolve, stepDuration));

        stageStep.status = 'completed';
        stageStep.durationMs = stepDuration;

        // Simulate failure trigger for flaky / chaos or custom payload
        if (stage.shouldFail) {
          throw new Error(stage.failureReason || 'Simulated runtime execution failure in processing stage');
        }
      }

      // Complete successfully
      const endTime = Date.now();
      task.progress = 100;
      slot.progress = 100;
      task.status = 'completed';
      task.completedAt = endTime;
      task.executionDurationMs = endTime - startTime;
      task.totalDurationMs = endTime - task.enqueuedAt;
      task.result = this.generateTaskResult(task);

      task.steps.push({
        name: 'Task Completed',
        timestamp: endTime,
        status: 'completed',
        details: `Finished in ${task.executionDurationMs}ms with exit code 0.`,
      });

      this.totalProcessedCount++;
      this.processedInLastSecond++;
      this.latencies.push(task.executionDurationMs);
      if (this.latencies.length > 500) this.latencies.shift();

      worker.processedCount++;
      this.queueStates[task.priority].totalProcessed++;

      this.addLog(
        'info',
        'TASK_COMPLETE',
        `Task [${task.name}] completed successfully in ${task.executionDurationMs}ms`,
        { durationMs: task.executionDurationMs },
        task.id,
        worker.id
      );

      this.completedTasks.unshift(task);
      if (this.completedTasks.length > 100) this.completedTasks.pop();
    } catch (err: any) {
      const errorMsg = err?.message || 'Execution error';
      this.handleTaskFailure(task, worker, slot, errorMsg);
    } finally {
      this.activeExecutions.delete(task.id);
      this.releaseWorkerSlot(task, worker, slot);
    }
  }

  private handleTaskFailure(task: Task, worker: WorkerNode, slot: WorkerSlot, errorMessage: string) {
    const now = Date.now();
    task.error = errorMessage;
    task.stackTrace = `Error: ${errorMessage}\n    at WorkerProcess.executeStage (/engine/worker.ts:241:18)\n    at processTicksAndRejections (node:internal/process/task_queues:95:5)`;
    
    task.steps.push({
      name: `Execution Failed: ${errorMessage}`,
      timestamp: now,
      status: 'failed',
      details: `Attempt #${task.retryCount + 1} of ${task.maxRetries}.`,
    });

    task.retryCount++;
    worker.failedCount++;
    this.totalFailedCount++;
    this.queueStates[task.priority].totalFailed++;

    if (task.retryCount <= task.maxRetries) {
      // Calculate Exponential Backoff with Full Jitter
      // Formula: t = min(max_delay, base_delay * 2^attempt) * (0.5 + 0.5 * rand)
      const baseDelayMs = 1500;
      const maxDelayMs = 30000;
      const exponentialBase = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, task.retryCount - 1));
      const jitterFactor = 0.5 + Math.random() * 0.5; // full jitter
      const backoffMs = Math.round(exponentialBase * jitterFactor);

      task.status = 'delayed';
      task.nextRetryAt = now + backoffMs;
      task.backoffDelayMs = backoffMs;
      task.progress = 0;

      this.delayedTasks.push(task);

      this.addLog(
        'warn',
        'EXP_BACKOFF',
        `Task [${task.id}] failed. Retrying (attempt ${task.retryCount}/${task.maxRetries}) in ${(backoffMs / 1000).toFixed(1)}s [Jittered Backoff]`,
        { retryCount: task.retryCount, backoffMs, reason: errorMessage },
        task.id,
        worker.id
      );
    } else {
      // Send to Dead-Letter Queue (DLQ)
      task.status = 'dlq';
      task.progress = 0;
      this.dlqTasks.unshift(task);
      if (this.dlqTasks.length > 50) this.dlqTasks.pop();

      this.addLog(
        'error',
        'DLQ_ROUTING',
        `Task [${task.id}] exceeded maximum retries (${task.maxRetries}). Routed to Dead Letter Queue (DLQ).`,
        { maxRetries: task.maxRetries, error: errorMessage },
        task.id,
        worker.id
      );
    }
  }

  private releaseWorkerSlot(task: Task, worker: WorkerNode, slot: WorkerSlot) {
    this.inFlightTasks.delete(task.id);
    this.queueStates[task.priority].inFlightCount = Math.max(0, this.queueStates[task.priority].inFlightCount - 1);

    slot.currentTaskId = undefined;
    slot.taskName = undefined;
    slot.taskType = undefined;
    slot.taskPriority = undefined;
    slot.progress = 0;
    slot.startedAt = undefined;

    worker.activeJobs = Math.max(0, worker.activeJobs - 1);

    if (worker.activeJobs === 0) {
      if (worker.state === 'draining') {
        worker.state = 'stopped';
        this.addLog('info', 'WORKER_DRAINED', `Worker ${worker.name} finished all active tasks and is now STOPPED.`, {}, undefined, worker.id);
      } else if (worker.state !== 'crashed' && worker.state !== 'stopped') {
        worker.state = 'idle';
      }
    }
  }

  private getTaskStages(task: Task): Array<{ name: string; durationMs: number; details: string; shouldFail?: boolean; failureReason?: string }> {
    const payload = task.payload || {};
    const failureChance = payload.simulateFailureRate || (task.name.includes('Flaky') ? 0.6 : 0.05);
    const willFail = Math.random() < failureChance;
    const failStageIdx = willFail ? Math.floor(Math.random() * 3) + 1 : -1;

    switch (task.type) {
      case 'image_processing': {
        const filters = payload.filters || ['resize', 'gaussian_blur', 'sharpen'];
        return [
          { name: 'Download Source Buffer & Decode', durationMs: 400 + Math.random() * 300, details: `Format: ${payload.targetFormat || 'webp'}, Dim: ${payload.dimensions || '2048x1080'}` },
          { name: 'Apply Convolution Kernels & Filters', durationMs: 700 + Math.random() * 500, details: `Filters applied: ${filters.join(', ')}`, shouldFail: failStageIdx === 1, failureReason: 'Out of memory during large kernel convolution' },
          { name: 'Color Space Conversion & Watermark', durationMs: 500 + Math.random() * 400, details: 'Alpha compositing & metadata stripping', shouldFail: failStageIdx === 2, failureReason: 'Corrupted alpha channel chunk in buffer' },
          { name: 'Entropy Encoding & Upload to S3', durationMs: 600 + Math.random() * 400, details: 'GZIP streaming and CDN cache invalidation' },
        ];
      }
      case 'bulk_data_export': {
        const rows = payload.rowCount || 50000;
        return [
          { name: 'Execute Read Replica Query', durationMs: 600 + Math.random() * 400, details: `Fetching ${rows.toLocaleString()} records with cursor streaming` },
          { name: 'Stream Transformation & Serialization', durationMs: 800 + Math.random() * 600, details: `Encoding ${payload.format || 'csv.gz'} with checksum hash`, shouldFail: failStageIdx === 1, failureReason: 'Database connection reset by peer during cursor read' },
          { name: 'Compress & Calculate SHA-256', durationMs: 600 + Math.random() * 400, details: 'Multi-threaded gzip compression' },
          { name: 'Dispatch Signed URL Notification', durationMs: 400 + Math.random() * 300, details: 'Emitting webhook completion payload' },
        ];
      }
      case 'webhook_dispatch': {
        return [
          { name: 'Format Webhook Body & Sign HMAC-SHA256', durationMs: 250 + Math.random() * 200, details: `Target: ${payload.targetUrl || 'https://api.internal/webhook'}` },
          { name: 'Establish TLS Handshake & Send POST', durationMs: 600 + Math.random() * 500, details: `Event: ${payload.event || 'event.dispatched'}`, shouldFail: failStageIdx === 1, failureReason: 'HTTP 429 Too Many Requests: Upstream rate limit exceeded' },
          { name: 'Parse Response & Record Telemetry', durationMs: 200 + Math.random() * 150, details: 'Response Status: 200 OK (Latency: 48ms)' },
        ];
      }
      case 'llm_batch_inference': {
        return [
          { name: 'Tokenize Prompt & Allocate KV Cache', durationMs: 350 + Math.random() * 250, details: 'Context tokens: 1,420 | Temperature: 0.7' },
          { name: 'Forward Pass Matrix Computation', durationMs: 900 + Math.random() * 700, details: 'FlashAttention-2 kernel execution', shouldFail: failStageIdx === 1, failureReason: 'CUDA kernel timeout in tensor core allocation' },
          { name: 'Sample & Detokenize Response Stream', durationMs: 500 + Math.random() * 300, details: 'Generated 348 completion tokens (42 t/s)' },
        ];
      }
      case 'custom_payload':
      default: {
        const customDuration = payload.durationMs || 1500;
        const perStage = Math.max(200, Math.floor(customDuration / 3));
        return [
          { name: 'Stage 1: Validate Payload Schema', durationMs: perStage, details: 'Schema check & lock reservation' },
          { name: 'Stage 2: Execute Core Logic', durationMs: perStage, details: 'Computing mathematical output', shouldFail: payload.shouldFail || willFail, failureReason: payload.failureReason || 'Process execution returned non-zero code' },
          { name: 'Stage 3: Write Output & Acknowledge', durationMs: perStage, details: 'Flushing results to persistent store' },
        ];
      }
    }
  }

  private generateTaskResult(task: Task): Record<string, any> {
    switch (task.type) {
      case 'image_processing':
        return {
          outputDimensions: task.payload.dimensions || '1920x1080',
          outputFormat: task.payload.targetFormat || 'webp',
          compressedSizeBytes: 142050 + Math.floor(Math.random() * 20000),
          compressionRatio: '78.4%',
          s3StorageKey: `processed/images/${task.id}.webp`,
          checksumSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          previewGradient: ['#3b82f6', '#8b5cf6', '#ec4899'][Math.floor(Math.random() * 3)],
        };
      case 'bulk_data_export':
        return {
          rowsExported: task.payload.rowCount || 50000,
          archiveSizeBytes: 4892010 + Math.floor(Math.random() * 50000),
          downloadUrl: `https://storage.internal/exports/${task.id}.csv.gz`,
          expiresInSeconds: 86400,
          md5: '7d793037a0760186574b0282f2f435e7',
        };
      case 'webhook_dispatch':
        return {
          httpStatus: 200,
          roundtripLatencyMs: 64 + Math.floor(Math.random() * 20),
          remoteServerSignature: 'nginx/1.24.0-edge',
          ackReceiptId: `ack_${Math.random().toString(36).substring(2, 10)}`,
        };
      case 'llm_batch_inference':
        return {
          promptTokens: 1240,
          completionTokens: 312,
          tokensPerSecond: 44.8,
          modelName: 'deepmind/gemini-pro-distrib-v2',
          finishReason: 'stop',
          summaryPreview: 'Batch analysis completed across 50 data records with confidence score 0.984.',
        };
      default:
        return {
          status: 'success',
          executedAt: new Date().toISOString(),
          metrics: { cpuTimeMs: task.executionDurationMs, memoryAllocatedKb: 1024 },
        };
    }
  }

  private sampleTelemetry() {
    const now = Date.now();
    const tasksPerSec = this.processedInLastSecond;
    this.processedInLastSecond = 0;

    let totalCpu = 0;
    let totalMemory = 0;
    let activeSlots = 0;
    let totalSlots = 0;
    let activeWorkers = 0;

    for (const [, worker] of this.workers) {
      totalSlots += worker.concurrency;
      activeSlots += worker.activeJobs;
      worker.uptimeSeconds = Math.floor((now - worker.createdAt) / 1000);

      // Realistic CPU load simulation: idle is 8-15%, each active job adds 25-38% CPU
      if (worker.state === 'crashed' || worker.state === 'stopped') {
        worker.cpuUsage = 0;
        worker.memoryRssMb = 0;
      } else {
        activeWorkers++;
        const targetCpu = 8 + (worker.activeJobs / worker.concurrency) * 65 + (Math.random() * 8 - 4);
        worker.cpuUsage = Math.min(99, Math.max(5, Math.round(targetCpu)));
        const targetMem = 80 + worker.activeJobs * 45 + (Math.random() * 10 - 5);
        worker.memoryRssMb = Math.round(targetMem);
      }

      totalCpu += worker.cpuUsage;
      totalMemory += worker.memoryRssMb;
    }

    const cpuAvg = activeWorkers > 0 ? Math.round(totalCpu / activeWorkers) : 0;
    const avgLatency = this.latencies.length > 0 ? Math.round(this.latencies.reduce((a, b) => a + b, 0) / this.latencies.length) : 0;

    this.throughputHistory.push({
      timestamp: now,
      tasksPerSec,
      activeTasks: activeSlots,
      cpuAvg,
      latencyMs: avgLatency,
    });

    if (this.throughputHistory.length > 40) {
      this.throughputHistory.shift();
    }
  }

  private sweepHeartbeatsAndOrphans() {
    const now = Date.now();

    // Pulse heartbeats for living workers
    for (const [, worker] of this.workers) {
      if (worker.state !== 'crashed' && worker.state !== 'stopped') {
        worker.lastHeartbeat = now;
      }
    }

    // Sweep in-flight tasks for expired leases (orphan detection)
    for (const [taskId, inFlight] of this.inFlightTasks) {
      const worker = this.workers.get(inFlight.workerId);
      const isWorkerDead = !worker || worker.state === 'crashed' || worker.state === 'stopped';
      const isLeaseExpired = inFlight.leaseExpiresAt < now;

      if (isWorkerDead || isLeaseExpired) {
        this.addLog(
          'warn',
          'ORPHAN_SWEEPER',
          `Orphan task detected [${taskId}]. Worker [${inFlight.workerId}] heartbeat lost. Reclaiming task lease and re-queueing with high priority.`,
          { taskId, workerId: inFlight.workerId },
          taskId
        );

        this.inFlightTasks.delete(taskId);
        const task = inFlight.task;
        task.status = 'queued';
        task.workerId = undefined;
        task.workerName = undefined;
        task.steps.push({
          name: 'Orphan Recovery',
          timestamp: now,
          status: 'completed',
          details: 'Previous worker node became unresponsive. Task recovered by cluster supervisor.',
        });

        // Push to front of its queue
        this.queues[task.priority].unshift(task);
        this.queueStates[task.priority].depth = this.queues[task.priority].length;
      }
    }
  }

  // PUBLIC OPERATOR ACTIONS
  public pauseQueue(priority: QueuePriority, paused: boolean) {
    this.queueStates[priority].paused = paused;
    this.addLog('warn', 'QUEUE_CONTROL', `Queue '${priority}' state set to ${paused ? 'PAUSED' : 'ACTIVE'}`);
  }

  public purgeQueue(priority: QueuePriority) {
    const count = this.queues[priority].length;
    this.queues[priority] = [];
    this.queueStates[priority].depth = 0;
    this.addLog('warn', 'QUEUE_PURGE', `Purged ${count} pending tasks from queue '${priority}'`);
  }

  public cancelTask(taskId: string): boolean {
    // Check in-flight
    const exec = this.activeExecutions.get(taskId);
    if (exec) {
      exec.cancel();
      this.addLog('warn', 'OPERATOR_CANCEL', `Signal sent to cancel active in-flight task [${taskId}]`, {}, taskId);
      return true;
    }

    // Check queues
    for (const p of Object.keys(this.queues) as QueuePriority[]) {
      const idx = this.queues[p].findIndex((t) => t.idempotencyKey === taskId || t.id === taskId);
      if (idx !== -1) {
        const [task] = this.queues[p].splice(idx, 1);
        this.queueStates[p].depth = this.queues[p].length;
        task.status = 'cancelled';
        task.steps.push({
          name: 'Cancelled by Operator',
          timestamp: Date.now(),
          status: 'completed',
        });
        this.completedTasks.unshift(task);
        this.addLog('info', 'OPERATOR_CANCEL', `Removed pending task [${taskId}] from '${p}' queue.`, {}, taskId);
        return true;
      }
    }

    return false;
  }

  public retryDlqTask(taskId: string): boolean {
    const idx = this.dlqTasks.findIndex((t) => t.id === taskId);
    if (idx !== -1) {
      const [task] = this.dlqTasks.splice(idx, 1);
      task.status = 'queued';
      task.retryCount = 0;
      task.error = undefined;
      task.stackTrace = undefined;
      task.enqueuedAt = Date.now();
      task.steps.push({
        name: 'Manually Re-enqueued from DLQ',
        timestamp: Date.now(),
        status: 'completed',
        details: 'Operator reset retry budget and re-queued task.',
      });

      this.queues[task.priority].push(task);
      this.queueStates[task.priority].depth = this.queues[task.priority].length;

      this.addLog('info', 'DLQ_REPLAY', `Re-enqueued DLQ task [${task.id}] into '${task.priority}' queue`, {}, task.id);
      return true;
    }
    return false;
  }

  public retryAllDlq(): number {
    const count = this.dlqTasks.length;
    while (this.dlqTasks.length > 0) {
      const task = this.dlqTasks.pop()!;
      task.status = 'queued';
      task.retryCount = 0;
      task.error = undefined;
      task.stackTrace = undefined;
      task.enqueuedAt = Date.now();
      this.queues[task.priority].push(task);
      this.queueStates[task.priority].depth = this.queues[task.priority].length;
    }
    this.addLog('info', 'DLQ_REPLAY_ALL', `Re-enqueued all ${count} tasks from Dead Letter Queue.`);
    return count;
  }

  public clearCompleted() {
    this.completedTasks = [];
    this.totalProcessedCount = 0;
    for (const q of Object.keys(this.queueStates) as QueuePriority[]) {
      this.queueStates[q].totalProcessed = 0;
    }
    for (const [, worker] of this.workers) {
      worker.processedCount = 0;
    }
    this.addLog('info', 'CLEANUP', 'Cleared history of completed tasks.');
  }

  public addWorker(): WorkerNode {
    const index = this.workers.size + 1;
    const greekNames = ['Orion', 'Vanguard', 'Hyperion', 'Zephyr', 'Aegis', 'Titan', 'Chronos', 'Prometheus', 'Atlas', 'Phoenix'];
    const name = `Worker-${index.toString().padStart(2, '0')} (${greekNames[index - 1] || 'Node-' + index})`;
    const id = `w-${Date.now().toString(36)}`;
    const concurrency = 2;

    const worker: WorkerNode = {
      id,
      name,
      state: 'idle',
      concurrency,
      activeJobs: 0,
      slots: Array.from({ length: concurrency }, (_, sIdx) => ({ slotId: sIdx })),
      cpuUsage: 8,
      memoryRssMb: 85,
      uptimeSeconds: 0,
      lastHeartbeat: Date.now(),
      processedCount: 0,
      failedCount: 0,
      assignedQueues: ['critical', 'high', 'default', 'bulk'],
      createdAt: Date.now(),
    };

    this.workers.set(id, worker);
    this.addLog('info', 'SCALE_UP', `Added new worker node ${name} [${id}] to cluster. Concurrency: ${concurrency}`);
    return worker;
  }

  public killWorker(workerId: string): boolean {
    const worker = this.workers.get(workerId);
    if (worker) {
      worker.state = 'crashed';
      worker.cpuUsage = 0;
      worker.memoryRssMb = 0;
      this.addLog('error', 'CHAOS_KILL', `Worker node ${worker.name} [${workerId}] terminated abruptly by operator / chaos test!`, {}, undefined, workerId);
      return true;
    }
    return false;
  }

  public restartWorker(workerId: string): boolean {
    const worker = this.workers.get(workerId);
    if (worker) {
      worker.state = 'idle';
      worker.lastHeartbeat = Date.now();
      worker.activeJobs = 0;
      worker.slots.forEach((s) => {
        s.currentTaskId = undefined;
        s.taskName = undefined;
        s.progress = 0;
      });
      this.addLog('info', 'WORKER_RESTART', `Worker node ${worker.name} rebooted and re-joined worker pool.`, {}, undefined, workerId);
      return true;
    }
    return false;
  }

  public drainWorker(workerId: string): boolean {
    const worker = this.workers.get(workerId);
    if (worker) {
      if (worker.activeJobs > 0) {
        worker.state = 'draining';
        this.addLog('warn', 'WORKER_DRAIN', `Worker ${worker.name} placed in DRAINING mode. Will shut down after finishing ${worker.activeJobs} active tasks.`, {}, undefined, workerId);
      } else {
        worker.state = 'stopped';
        this.addLog('info', 'WORKER_STOPPED', `Worker ${worker.name} has no active tasks and is now STOPPED.`, {}, undefined, workerId);
      }
      return true;
    }
    return false;
  }

  public removeWorker(workerId: string): boolean {
    const worker = this.workers.get(workerId);
    if (worker) {
      if (worker.activeJobs > 0) {
        // Drain first
        this.drainWorker(workerId);
      } else {
        this.workers.delete(workerId);
        this.addLog('info', 'SCALE_DOWN', `Removed worker ${worker.name} from cluster.`);
      }
      return true;
    }
    return false;
  }

  public burstLoad(count: number, jobType?: JobType, priority?: QueuePriority) {
    const types: JobType[] = jobType ? [jobType] : ['image_processing', 'bulk_data_export', 'webhook_dispatch', 'llm_batch_inference'];
    const priorities: QueuePriority[] = priority ? [priority] : ['critical', 'high', 'default', 'bulk'];

    for (let i = 0; i < count; i++) {
      const chosenType = types[Math.floor(Math.random() * types.length)];
      const chosenPrio = priorities[Math.floor(Math.random() * priorities.length)];

      let name = '';
      let payload: Record<string, any> = {};

      if (chosenType === 'image_processing') {
        name = `Batch Resize & Watermark #${1000 + i}`;
        payload = { dimensions: '2560x1440', filters: ['sharpen', 'vignette'], targetFormat: 'webp' };
      } else if (chosenType === 'bulk_data_export') {
        name = `Export Ledger Transactions #${500 + i}`;
        payload = { rowCount: 15000 + i * 2000, format: 'parquet' };
      } else if (chosenType === 'webhook_dispatch') {
        name = `Webhook: Event Stream Dispatch #${800 + i}`;
        payload = { targetUrl: 'https://internal.service/events', event: 'order.placed' };
      } else {
        name = `LLM Batch Synthesis #${300 + i}`;
        payload = { promptTokens: 850, model: 'gemini-3.7-flash' };
      }

      this.enqueueTask({
        name,
        type: chosenType,
        priority: chosenPrio,
        payload,
        maxRetries: 3,
      });
    }

    this.addLog('warn', 'LOAD_GENERATOR', `Injected burst of ${count} tasks across priority queues.`);
  }

  public getSnapshot(): ClusterSnapshot {
    const now = Date.now();
    const sortedLatencies = [...this.latencies].sort((a, b) => a - b);
    const p95Idx = Math.floor(sortedLatencies.length * 0.95);
    const p99Idx = Math.floor(sortedLatencies.length * 0.99);

    const avgLatency = this.latencies.length > 0 ? Math.round(this.latencies.reduce((a, b) => a + b, 0) / this.latencies.length) : 0;
    const p95Latency = sortedLatencies[p95Idx] || avgLatency;
    const p99Latency = sortedLatencies[p99Idx] || avgLatency;

    let totalQueued = 0;
    let totalInFlight = 0;

    for (const p of Object.keys(this.queues) as QueuePriority[]) {
      totalQueued += this.queues[p].length;
      totalInFlight += this.queueStates[p].inFlightCount;
    }

    let activeSlots = 0;
    let totalSlots = 0;
    let activeWorkers = 0;

    for (const [, worker] of this.workers) {
      totalSlots += worker.concurrency;
      activeSlots += worker.activeJobs;
      if (worker.state !== 'crashed' && worker.state !== 'stopped') {
        activeWorkers++;
      }
    }

    const metrics: ClusterMetrics = {
      totalTasksProcessed: this.totalProcessedCount,
      totalTasksFailed: this.totalFailedCount,
      totalTasksInDlq: this.dlqTasks.length,
      currentTasksPerSec: this.throughputHistory.length > 0 ? this.throughputHistory[this.throughputHistory.length - 1].tasksPerSec : 0,
      avgLatencyMs: avgLatency,
      p95LatencyMs: p95Latency,
      p99LatencyMs: p99Latency,
      activeWorkers,
      totalWorkers: this.workers.size,
      activeSlots,
      totalSlots,
      totalQueued,
      totalInFlight,
      totalDelayed: this.delayedTasks.length,
      uptimeSeconds: Math.floor((now - this.startTime) / 1000),
    };

    // Gather active tasks
    const activeTasksList: Task[] = [];
    for (const [, inflight] of this.inFlightTasks) {
      activeTasksList.push(inflight.task);
    }

    // Gather queued tasks
    const queuedTasksList: Task[] = [];
    for (const p of ['critical', 'high', 'default', 'bulk'] as QueuePriority[]) {
      for (const t of this.queues[p]) {
        queuedTasksList.push(t);
        if (queuedTasksList.length >= 25) break;
      }
    }

    const recentTasks = [...activeTasksList, ...queuedTasksList, ...this.completedTasks.slice(0, 35)];

    return {
      metrics,
      queues: { ...this.queueStates },
      workers: Array.from(this.workers.values()),
      recentTasks,
      delayedTasks: this.delayedTasks.slice(0, 20),
      dlqTasks: this.dlqTasks.slice(0, 30),
      recentLogs: this.logs.slice(0, 60),
      throughputHistory: this.throughputHistory,
    };
  }

  public getTaskById(taskId: string): Task | null {
    // Check in-flight
    const inflight = this.inFlightTasks.get(taskId);
    if (inflight) return inflight.task;

    // Check completed
    const completed = this.completedTasks.find((t) => t.id === taskId);
    if (completed) return completed;

    // Check DLQ
    const dlq = this.dlqTasks.find((t) => t.id === taskId);
    if (dlq) return dlq;

    // Check delayed
    const delayed = this.delayedTasks.find((t) => t.id === taskId);
    if (delayed) return delayed;

    // Check queues
    for (const p of Object.keys(this.queues) as QueuePriority[]) {
      const qTask = this.queues[p].find((t) => t.id === taskId);
      if (qTask) return qTask;
    }

    return null;
  }
}

export const queueEngine = new DistributedQueueEngine();
