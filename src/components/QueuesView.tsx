import React from 'react';
import { useQueue } from '../context/QueueContext';
import {
  Layers,
  Pause,
  Play,
  Trash2,
  RotateCcw,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  Zap,
  ArrowRight,
} from 'lucide-react';
import { QueuePriority } from '../types';

export const QueuesView: React.FC = () => {
  const {
    snapshot,
    pauseQueue,
    purgeQueue,
    retryDlqTask,
    retryAllDlq,
    setSelectedTaskId,
  } = useQueue();

  if (!snapshot) return null;

  const { queues, delayedTasks, dlqTasks } = snapshot;

  const queueList: Array<{
    name: QueuePriority;
    label: string;
    description: string;
    color: string;
    sla: string;
  }> = [
    {
      name: 'critical',
      label: 'Critical Queue (P0)',
      description: 'Payment authorizations, user auth events, real-time webhooks',
      color: 'border-rose-500/80 text-rose-400 bg-rose-950/20',
      sla: '< 100ms SLA',
    },
    {
      name: 'high',
      label: 'High Priority (P1)',
      description: 'User-facing transcode jobs, notifications, high-tier API sync',
      color: 'border-amber-500/80 text-amber-400 bg-amber-950/20',
      sla: '< 1s SLA',
    },
    {
      name: 'default',
      label: 'Default Queue (P2)',
      description: 'Standard background jobs, periodic reports, batch synchronization',
      color: 'border-blue-500/80 text-blue-400 bg-blue-950/20',
      sla: '< 10s SLA',
    },
    {
      name: 'bulk',
      label: 'Bulk / Low Queue (P3)',
      description: 'Large datasets, machine learning training prep, archival compression',
      color: 'border-purple-500/80 text-purple-400 bg-purple-950/20',
      sla: 'Best Effort',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Priority Queues Breakdown */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Layers className="h-5 w-5 text-indigo-400" />
              Priority Queues & Rate Limiting Controls
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Priority-weighted FIFO queues with token-bucket throughput rate limiting and concurrency backpressure.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {queueList.map((qConfig) => {
            const qState = queues[qConfig.name];
            return (
              <div
                key={qConfig.name}
                className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold border ${qConfig.color}`}>
                          {qConfig.label}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">{qConfig.sla}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-2">{qConfig.description}</p>
                    </div>

                    {/* Pause/Resume switch */}
                    <button
                      onClick={() => pauseQueue(qConfig.name, !qState.paused)}
                      className={`p-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition cursor-pointer ${
                        qState.paused
                          ? 'bg-amber-950/80 text-amber-300 border-amber-700 hover:bg-amber-900'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                      title={qState.paused ? 'Resume queue dispatching' : 'Pause queue'}
                    >
                      {qState.paused ? (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current text-amber-400" />
                          <span className="text-[11px]">Paused</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span className="text-[11px]">Active</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Metrics Row */}
                  <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-800/80">
                    <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-850">
                      <span className="text-[10px] uppercase font-semibold text-slate-400">Queue Depth</span>
                      <div className="mt-1 text-lg font-bold font-mono text-white">{qState.depth}</div>
                    </div>
                    <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-850">
                      <span className="text-[10px] uppercase font-semibold text-slate-400">In-Flight</span>
                      <div className="mt-1 text-lg font-bold font-mono text-indigo-400">{qState.inFlightCount}</div>
                    </div>
                    <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-850">
                      <span className="text-[10px] uppercase font-semibold text-slate-400">Rate Limit</span>
                      <div className="mt-1 text-lg font-bold font-mono text-cyan-400">{qState.rateLimitPerSec} <span className="text-[10px] text-slate-400">t/s</span></div>
                    </div>
                  </div>
                </div>

                {/* Footer stats & purge */}
                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Processed: <strong className="text-emerald-400 font-mono">{qState.totalProcessed}</strong> | Failed:{' '}
                    <strong className="text-rose-400 font-mono">{qState.totalFailed}</strong>
                  </span>
                  {qState.depth > 0 && (
                    <button
                      onClick={() => purgeQueue(qConfig.name)}
                      className="text-slate-400 hover:text-rose-400 text-xs flex items-center gap-1 transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Purge ({qState.depth})
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dead-Letter Queue (DLQ) & Delayed Retries Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Dead-Letter Queue Card */}
        <div className="bg-slate-900/80 border border-rose-900/60 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-rose-950 border border-rose-800 flex items-center justify-center text-rose-400">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-rose-300">Dead-Letter Queue (DLQ)</h3>
                <p className="text-xs text-slate-400">Tasks exceeding max retry threshold</p>
              </div>
            </div>

            {dlqTasks.length > 0 && (
              <button
                onClick={() => retryAllDlq()}
                className="px-3 py-1.5 bg-rose-900/60 hover:bg-rose-800 text-rose-100 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Replay All ({dlqTasks.length})
              </button>
            )}
          </div>

          {dlqTasks.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs font-mono bg-slate-950/40 rounded-lg border border-slate-800">
              <CheckCircle2 className="h-6 w-6 text-emerald-400 mx-auto mb-2 opacity-80" />
              DLQ is clean. No poisoned tasks detected.
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {dlqTasks.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTaskId(t.id)}
                  className="p-3 bg-slate-950 border border-rose-900/40 hover:border-rose-500 rounded-lg transition-all cursor-pointer flex items-center justify-between gap-3 text-xs"
                >
                  <div className="truncate">
                    <div className="font-semibold text-slate-200 truncate">{t.name}</div>
                    <div className="text-[11px] font-mono text-rose-400 mt-0.5 truncate">
                      {t.error || 'Execution failure'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[10px] bg-rose-950 text-rose-300 px-2 py-0.5 rounded border border-rose-800">
                      {t.retryCount}/{t.maxRetries} Retries
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        retryDlqTask(t.id);
                      }}
                      className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded hover:text-white"
                      title="Replay this task"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Delayed & Exponential Backoff Retries Card */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-indigo-950 border border-indigo-800 flex items-center justify-center text-indigo-400">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Delayed & Backoff Retries Queue</h3>
                <p className="text-xs text-slate-400">Tasks in jittered exponential backoff cooldown</p>
              </div>
            </div>
            <span className="text-xs font-mono text-indigo-400 font-semibold">{delayedTasks.length} waiting</span>
          </div>

          {delayedTasks.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs font-mono bg-slate-950/40 rounded-lg border border-slate-800">
              <Clock className="h-6 w-6 text-indigo-400 mx-auto mb-2 opacity-60" />
              No delayed tasks in backoff schedule.
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {delayedTasks.map((t) => {
                const remainingSec = t.nextRetryAt ? Math.max(0, Math.round((t.nextRetryAt - Date.now()) / 1000)) : 0;
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTaskId(t.id)}
                    className="p-3 bg-slate-950 border border-slate-800 hover:border-indigo-500 rounded-lg transition-all cursor-pointer flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="truncate">
                      <div className="font-semibold text-slate-200 truncate">{t.name}</div>
                      <div className="text-[11px] text-amber-400 mt-0.5 flex items-center gap-1.5">
                        <span>Retry #{t.retryCount} of {t.maxRetries}</span>
                        <span>•</span>
                        <span className="font-mono">Backoff: {((t.backoffDelayMs || 0) / 1000).toFixed(1)}s</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 font-mono text-cyan-400 bg-cyan-950/60 px-2 py-1 rounded border border-cyan-800/60">
                      <Clock className="h-3 w-3 animate-spin" />
                      <span>{remainingSec}s left</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
