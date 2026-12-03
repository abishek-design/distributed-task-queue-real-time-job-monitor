import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  ClusterSnapshot,
  JobType,
  QueuePriority,
  Task,
} from '../types';
import type { DistributedQueueEngine } from '../../server/queue-engine';

interface EnqueueParams {
  name: string;
  type: JobType;
  priority?: QueuePriority;
  payload?: Record<string, any>;
  maxRetries?: number;
  delayMs?: number;
  idempotencyKey?: string;
  tags?: string[];
}

interface QueueContextValue {
  snapshot: ClusterSnapshot | null;
  isConnected: boolean;
  selectedTaskId: string | null;
  setSelectedTaskId: (id: string | null) => void;
  selectedTask: Task | null;
  isDispatchModalOpen: boolean;
  setIsDispatchModalOpen: (open: boolean) => void;
  enqueueTask: (params: EnqueueParams) => Promise<Task>;
  cancelTask: (taskId: string) => Promise<boolean>;
  retryDlqTask: (taskId: string) => Promise<boolean>;
  retryAllDlq: () => Promise<number>;
  clearCompleted: () => Promise<void>;
  pauseQueue: (name: QueuePriority, paused: boolean) => Promise<void>;
  purgeQueue: (name: QueuePriority) => Promise<void>;
  scaleUpWorker: () => Promise<void>;
  killWorker: (workerId: string) => Promise<void>;
  restartWorker: (workerId: string) => Promise<void>;
  drainWorker: (workerId: string) => Promise<void>;
  removeWorker: (workerId: string) => Promise<void>;
  burstLoad: (count: number, jobType?: JobType, priority?: QueuePriority) => Promise<void>;
  activeTab: 'overview' | 'workers' | 'queues' | 'tasks' | 'topology' | 'architecture' | 'logs';
  setActiveTab: (tab: 'overview' | 'workers' | 'queues' | 'tasks' | 'topology' | 'architecture' | 'logs') => void;
}

const QueueContext = createContext<QueueContextValue | null>(null);

export const QueueProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<ClusterSnapshot | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'workers' | 'queues' | 'tasks' | 'topology' | 'architecture' | 'logs'>('overview');

  const localEngineRef = useRef<DistributedQueueEngine | null>(null);

  const syncLocalSnapshot = useCallback(() => {
    if (localEngineRef.current) {
      setSnapshot(localEngineRef.current.getSnapshot());
    }
  }, []);

  // Connect to SSE Stream, falling back to an in-browser engine when deployed statically (e.g. Vercel)
  useEffect(() => {
    let isDisposed = false;
    let backendDetected = false;
    let eventSource: EventSource | null = null;
    let fallbackInterval: ReturnType<typeof setInterval> | null = null;
    let localInterval: ReturnType<typeof setInterval> | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

    const enableLocalEngine = async () => {
      if (isDisposed || localEngineRef.current) return;
      const { queueEngine } = await import('../../server/queue-engine');
      if (isDisposed) return;

      localEngineRef.current = queueEngine;
      setSnapshot(queueEngine.getSnapshot());
      setIsConnected(true);
      localInterval = setInterval(() => {
        if (!isDisposed && localEngineRef.current) {
          setSnapshot(localEngineRef.current.getSnapshot());
        }
      }, 800);
    };

    const fetchSnapshot = async (): Promise<boolean> => {
      try {
        const res = await fetch('/api/cluster/snapshot');
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data: ClusterSnapshot = await res.json();
          if (!isDisposed) {
            backendDetected = true;
            setSnapshot(data);
            setIsConnected(true);
          }
          return true;
        }
      } catch {
        // Backend unreachable
      }
      if (!isDisposed) {
        setIsConnected(false);
      }
      return false;
    };

    const connectSSE = () => {
      if (isDisposed) return;
      try {
        eventSource = new EventSource('/api/stream');

        eventSource.onopen = () => {
          if (!isDisposed) {
            setIsConnected(true);
          }
        };

        eventSource.onmessage = (event) => {
          try {
            const data: ClusterSnapshot = JSON.parse(event.data);
            if (!isDisposed) {
              setSnapshot(data);
              setIsConnected(true);
            }
          } catch (err) {
            console.error('Failed to parse SSE event payload:', err);
          }
        };

        eventSource.onerror = () => {
          if (isDisposed) return;
          setIsConnected(false);
          eventSource?.close();
          if (!fallbackInterval) {
            fallbackInterval = setInterval(fetchSnapshot, 1500);
          }
          reconnectTimeout = setTimeout(connectSSE, 3000);
        };
      } catch {
        if (!isDisposed) {
          setIsConnected(false);
          if (!fallbackInterval) {
            fallbackInterval = setInterval(fetchSnapshot, 1500);
          }
        }
      }
    };

    const initConnection = async () => {
      const ok = await fetchSnapshot();
      if (isDisposed) return;
      if (ok && backendDetected) {
        connectSSE();
      } else {
        await enableLocalEngine();
      }
    };

    initConnection();

    return () => {
      isDisposed = true;
      if (eventSource) eventSource.close();
      if (fallbackInterval) clearInterval(fallbackInterval);
      if (localInterval) clearInterval(localInterval);
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, []);

  const selectedTask = React.useMemo(() => {
    if (!selectedTaskId || !snapshot) return null;
    return (
      snapshot.recentTasks.find((t) => t.id === selectedTaskId) ||
      snapshot.delayedTasks.find((t) => t.id === selectedTaskId) ||
      snapshot.dlqTasks.find((t) => t.id === selectedTaskId) ||
      null
    );
  }, [selectedTaskId, snapshot]);

  // API Call Handlers (with automatic in-browser fallback)
  const enqueueTask = useCallback(async (params: EnqueueParams): Promise<Task> => {
    if (localEngineRef.current) {
      const task = localEngineRef.current.enqueueTask(params);
      syncLocalSnapshot();
      return task;
    }
    const res = await fetch('/api/tasks/enqueue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error('Failed to enqueue task');
    return res.json();
  }, [syncLocalSnapshot]);

  const cancelTask = useCallback(async (taskId: string): Promise<boolean> => {
    if (localEngineRef.current) {
      const success = localEngineRef.current.cancelTask(taskId);
      syncLocalSnapshot();
      return success;
    }
    const res = await fetch(`/api/tasks/${taskId}/cancel`, { method: 'POST' });
    const data = await res.json();
    return data.success;
  }, [syncLocalSnapshot]);

  const retryDlqTask = useCallback(async (taskId: string): Promise<boolean> => {
    if (localEngineRef.current) {
      const success = localEngineRef.current.retryDlqTask(taskId);
      syncLocalSnapshot();
      return success;
    }
    const res = await fetch(`/api/tasks/${taskId}/retry`, { method: 'POST' });
    const data = await res.json();
    return data.success;
  }, [syncLocalSnapshot]);

  const retryAllDlq = useCallback(async (): Promise<number> => {
    if (localEngineRef.current) {
      const count = localEngineRef.current.retryAllDlq();
      syncLocalSnapshot();
      return count;
    }
    const res = await fetch('/api/dlq/retry-all', { method: 'POST' });
    const data = await res.json();
    return data.count || 0;
  }, [syncLocalSnapshot]);

  const clearCompleted = useCallback(async (): Promise<void> => {
    if (localEngineRef.current) {
      localEngineRef.current.clearCompleted();
      syncLocalSnapshot();
      return;
    }
    await fetch('/api/tasks/clear-completed', { method: 'POST' });
  }, [syncLocalSnapshot]);

  const pauseQueue = useCallback(async (name: QueuePriority, paused: boolean): Promise<void> => {
    if (localEngineRef.current) {
      localEngineRef.current.pauseQueue(name, paused);
      syncLocalSnapshot();
      return;
    }
    await fetch(`/api/queues/${name}/pause`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paused }),
    });
  }, [syncLocalSnapshot]);

  const purgeQueue = useCallback(async (name: QueuePriority): Promise<void> => {
    if (localEngineRef.current) {
      localEngineRef.current.purgeQueue(name);
      syncLocalSnapshot();
      return;
    }
    await fetch(`/api/queues/${name}/purge`, { method: 'POST' });
  }, [syncLocalSnapshot]);

  const scaleUpWorker = useCallback(async (): Promise<void> => {
    if (localEngineRef.current) {
      localEngineRef.current.addWorker();
      syncLocalSnapshot();
      return;
    }
    await fetch('/api/workers/scale-up', { method: 'POST' });
  }, [syncLocalSnapshot]);

  const killWorker = useCallback(async (workerId: string): Promise<void> => {
    if (localEngineRef.current) {
      localEngineRef.current.killWorker(workerId);
      syncLocalSnapshot();
      return;
    }
    await fetch(`/api/workers/${workerId}/kill`, { method: 'POST' });
  }, [syncLocalSnapshot]);

  const restartWorker = useCallback(async (workerId: string): Promise<void> => {
    if (localEngineRef.current) {
      localEngineRef.current.restartWorker(workerId);
      syncLocalSnapshot();
      return;
    }
    await fetch(`/api/workers/${workerId}/restart`, { method: 'POST' });
  }, [syncLocalSnapshot]);

  const drainWorker = useCallback(async (workerId: string): Promise<void> => {
    if (localEngineRef.current) {
      localEngineRef.current.drainWorker(workerId);
      syncLocalSnapshot();
      return;
    }
    await fetch(`/api/workers/${workerId}/drain`, { method: 'POST' });
  }, [syncLocalSnapshot]);

  const removeWorker = useCallback(async (workerId: string): Promise<void> => {
    if (localEngineRef.current) {
      localEngineRef.current.removeWorker(workerId);
      syncLocalSnapshot();
      return;
    }
    await fetch(`/api/workers/${workerId}`, { method: 'DELETE' });
  }, [syncLocalSnapshot]);

  const burstLoad = useCallback(async (count: number, jobType?: JobType, priority?: QueuePriority): Promise<void> => {
    if (localEngineRef.current) {
      localEngineRef.current.burstLoad(count, jobType, priority);
      syncLocalSnapshot();
      return;
    }
    await fetch('/api/chaos/burst', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count, jobType, priority }),
    });
  }, [syncLocalSnapshot]);

  return (
    <QueueContext.Provider
      value={{
        snapshot,
        isConnected,
        selectedTaskId,
        setSelectedTaskId,
        selectedTask,
        isDispatchModalOpen,
        setIsDispatchModalOpen,
        enqueueTask,
        cancelTask,
        retryDlqTask,
        retryAllDlq,
        clearCompleted,
        pauseQueue,
        purgeQueue,
        scaleUpWorker,
        killWorker,
        restartWorker,
        drainWorker,
        removeWorker,
        burstLoad,
        activeTab,
        setActiveTab,
      }}
    >
      {children}
    </QueueContext.Provider>
  );
};

export const useQueue = () => {
  const context = useContext(QueueContext);
  if (!context) {
    throw new Error('useQueue must be used within a QueueProvider');
  }
  return context;
};
