import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  ClusterSnapshot,
  JobType,
  QueuePriority,
  Task,
} from '../types';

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

  // Connect to SSE Stream
  useEffect(() => {
    let eventSource: EventSource | null = null;
    let fallbackInterval: NodeJS.Timeout | null = null;

    const connectSSE = () => {
      try {
        eventSource = new EventSource('/api/stream');

        eventSource.onopen = () => {
          setIsConnected(true);
        };

        eventSource.onmessage = (event) => {
          try {
            const data: ClusterSnapshot = JSON.parse(event.data);
            setSnapshot(data);
            setIsConnected(true);
          } catch (err) {
            console.error('Failed to parse SSE event payload:', err);
          }
        };

        eventSource.onerror = () => {
          setIsConnected(false);
          eventSource?.close();
          // Fallback to polling if SSE disconnected
          if (!fallbackInterval) {
            fallbackInterval = setInterval(fetchSnapshot, 1500);
          }
          setTimeout(connectSSE, 3000);
        };
      } catch (e) {
        setIsConnected(false);
        if (!fallbackInterval) {
          fallbackInterval = setInterval(fetchSnapshot, 1500);
        }
      }
    };

    const fetchSnapshot = async () => {
      try {
        const res = await fetch('/api/cluster/snapshot');
        if (res.ok) {
          const data = await res.json();
          setSnapshot(data);
          setIsConnected(true);
        }
      } catch (err) {
        setIsConnected(false);
      }
    };

    // Initial fetch
    fetchSnapshot();
    connectSSE();

    return () => {
      if (eventSource) eventSource.close();
      if (fallbackInterval) clearInterval(fallbackInterval);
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

  // API Call Handlers
  const enqueueTask = useCallback(async (params: EnqueueParams): Promise<Task> => {
    const res = await fetch('/api/tasks/enqueue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error('Failed to enqueue task');
    return res.json();
  }, []);

  const cancelTask = useCallback(async (taskId: string): Promise<boolean> => {
    const res = await fetch(`/api/tasks/${taskId}/cancel`, { method: 'POST' });
    const data = await res.json();
    return data.success;
  }, []);

  const retryDlqTask = useCallback(async (taskId: string): Promise<boolean> => {
    const res = await fetch(`/api/tasks/${taskId}/retry`, { method: 'POST' });
    const data = await res.json();
    return data.success;
  }, []);

  const retryAllDlq = useCallback(async (): Promise<number> => {
    const res = await fetch('/api/dlq/retry-all', { method: 'POST' });
    const data = await res.json();
    return data.count || 0;
  }, []);

  const clearCompleted = useCallback(async (): Promise<void> => {
    await fetch('/api/tasks/clear-completed', { method: 'POST' });
  }, []);

  const pauseQueue = useCallback(async (name: QueuePriority, paused: boolean): Promise<void> => {
    await fetch(`/api/queues/${name}/pause`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paused }),
    });
  }, []);

  const purgeQueue = useCallback(async (name: QueuePriority): Promise<void> => {
    await fetch(`/api/queues/${name}/purge`, { method: 'POST' });
  }, []);

  const scaleUpWorker = useCallback(async (): Promise<void> => {
    await fetch('/api/workers/scale-up', { method: 'POST' });
  }, []);

  const killWorker = useCallback(async (workerId: string): Promise<void> => {
    await fetch(`/api/workers/${workerId}/kill`, { method: 'POST' });
  }, []);

  const restartWorker = useCallback(async (workerId: string): Promise<void> => {
    await fetch(`/api/workers/${workerId}/restart`, { method: 'POST' });
  }, []);

  const drainWorker = useCallback(async (workerId: string): Promise<void> => {
    await fetch(`/api/workers/${workerId}/drain`, { method: 'POST' });
  }, []);

  const removeWorker = useCallback(async (workerId: string): Promise<void> => {
    await fetch(`/api/workers/${workerId}`, { method: 'DELETE' });
  }, []);

  const burstLoad = useCallback(async (count: number, jobType?: JobType, priority?: QueuePriority): Promise<void> => {
    await fetch('/api/chaos/burst', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count, jobType, priority }),
    });
  }, []);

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
