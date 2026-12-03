import React from 'react';
import { useQueue } from '../context/QueueContext';
import {
  Cpu,
  HardDrive,
  Activity,
  Plus,
  AlertTriangle,
  RotateCw,
  Power,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  Layers,
  Zap,
} from 'lucide-react';
import { WorkerNode, WorkerState } from '../types';

export const WorkerPoolView: React.FC = () => {
  const {
    snapshot,
    scaleUpWorker,
    killWorker,
    restartWorker,
    drainWorker,
    removeWorker,
    setSelectedTaskId,
  } = useQueue();

  if (!snapshot) return null;

  const { workers, metrics } = snapshot;

  const getStateBadge = (state: WorkerState) => {
    switch (state) {
      case 'executing':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-emerald-950/80 text-emerald-300 border border-emerald-800 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            EXECUTING
          </span>
        );
      case 'idle':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-cyan-950/60 text-cyan-300 border border-cyan-800/60 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
            IDLE
          </span>
        );
      case 'draining':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-amber-950/80 text-amber-300 border border-amber-800 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-spin" />
            DRAINING
          </span>
        );
      case 'crashed':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-rose-950/90 text-rose-300 border border-rose-800 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            CRASHED
          </span>
        );
      case 'stopped':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-slate-800 text-slate-400 border border-slate-700">
            STOPPED
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Worker Pool Summary & Scaling Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 rounded-xl p-4 lg:p-5">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Cpu className="h-5 w-5 text-cyan-400" />
            Worker Process Pool & Concurrency Slots
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Each worker is an independent asynchronous processing node with a dedicated slot pool, heartbeat monitor, and IPC lease manager.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="hidden md:flex items-center gap-4 text-xs font-mono bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
            <span className="text-slate-400">
              Active Slots: <strong className="text-emerald-400">{metrics.activeSlots}/{metrics.totalSlots}</strong>
            </span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400">
              Nodes: <strong className="text-cyan-400">{metrics.activeWorkers}/{metrics.totalWorkers}</strong>
            </span>
          </div>

          <button
            id="scale-up-worker-btn"
            onClick={() => scaleUpWorker()}
            className="w-full sm:w-auto px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-950 flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Scale Up (+1 Node)
          </button>
        </div>
      </div>

      {/* Worker Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2 gap-4">
        {workers.map((worker) => {
          const isDead = worker.state === 'crashed' || worker.state === 'stopped';
          const isDraining = worker.state === 'draining';

          return (
            <div
              key={worker.id}
              className={`bg-slate-900/85 border rounded-xl p-5 shadow-sm transition-all flex flex-col justify-between ${
                worker.state === 'crashed'
                  ? 'border-rose-900/80 bg-rose-950/10'
                  : worker.state === 'executing'
                  ? 'border-emerald-700/40 hover:border-emerald-500/60'
                  : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              <div>
                {/* Card Header */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`h-9 w-9 rounded-lg flex items-center justify-center ${
                        worker.state === 'crashed'
                          ? 'bg-rose-950 text-rose-400 border border-rose-800'
                          : worker.state === 'executing'
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                          : 'bg-slate-800 text-cyan-400 border border-slate-700'
                      }`}
                    >
                      <Cpu className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-white tracking-tight">{worker.name}</h3>
                        <span className="text-[10px] font-mono text-slate-500">[{worker.id}]</span>
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                        <span>Uptime: {worker.uptimeSeconds}s</span>
                        <span>•</span>
                        <span className="flex items-center gap-1 font-mono">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isDead ? 'bg-rose-500' : 'bg-emerald-400 animate-ping'
                            }`}
                          />
                          Heartbeat OK
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>{getStateBadge(worker.state)}</div>
                </div>

                {/* Resource Gauges (CPU & Memory) */}
                <div className="grid grid-cols-2 gap-3 mt-4">
                  {/* CPU Meter */}
                  <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                      <span className="flex items-center gap-1">
                        <Activity className="h-3 w-3 text-cyan-400" />
                        CPU Load
                      </span>
                      <span className="font-mono text-cyan-300 font-semibold">{worker.cpuUsage}%</span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-1.5 rounded-full transition-all duration-500 ${
                          worker.cpuUsage > 80 ? 'bg-rose-500' : worker.cpuUsage > 50 ? 'bg-amber-500' : 'bg-cyan-500'
                        }`}
                        style={{ width: `${worker.cpuUsage}%` }}
                      />
                    </div>
                  </div>

                  {/* Memory Meter */}
                  <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                      <span className="flex items-center gap-1">
                        <HardDrive className="h-3 w-3 text-indigo-400" />
                        Memory RSS
                      </span>
                      <span className="font-mono text-indigo-300 font-semibold">{worker.memoryRssMb} MB</span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, (worker.memoryRssMb / 300) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Concurrency Slots Display */}
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold text-slate-300">Execution Slots ({worker.slots.length})</span>
                    <span className="text-[11px] font-mono">
                      Completed: <strong className="text-emerald-400">{worker.processedCount}</strong> | Failed:{' '}
                      <strong className="text-rose-400">{worker.failedCount}</strong>
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {worker.slots.map((slot) => {
                      const isSlotActive = Boolean(slot.currentTaskId);
                      return (
                        <div
                          key={slot.slotId}
                          onClick={() => slot.currentTaskId && setSelectedTaskId(slot.currentTaskId)}
                          className={`p-2 rounded-lg border text-xs transition-all ${
                            isSlotActive
                              ? 'bg-slate-950/90 border-slate-700/90 hover:border-cyan-500 cursor-pointer shadow-sm'
                              : 'bg-slate-950/40 border-slate-850 text-slate-500'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 truncate">
                              <span className="font-mono text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                                Slot #{slot.slotId}
                              </span>
                              {isSlotActive ? (
                                <span className="font-medium text-slate-200 truncate">{slot.taskName}</span>
                              ) : (
                                <span className="text-slate-400 italic">Available (Waiting for task)</span>
                              )}
                            </div>

                            {isSlotActive && (
                              <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] text-cyan-400">
                                <span>{slot.progress}%</span>
                              </div>
                            )}
                          </div>

                          {isSlotActive && (
                            <div className="mt-1.5 w-full bg-slate-800 rounded-full h-1 overflow-hidden">
                              <div
                                className="bg-gradient-to-r from-cyan-500 to-indigo-500 h-1 rounded-full transition-all duration-300"
                                style={{ width: `${slot.progress || 0}%` }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Assigned Priority Queues */}
                <div className="mt-3.5 flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mr-1">Listening:</span>
                  {worker.assignedQueues.map((q) => (
                    <span
                      key={q}
                      className="px-2 py-0.5 bg-slate-800/90 text-slate-300 rounded text-[10px] font-mono border border-slate-700/60"
                    >
                      {q}
                    </span>
                  ))}
                </div>
              </div>

              {/* Node Operation Controls */}
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                {worker.state === 'crashed' ? (
                  <button
                    onClick={() => restartWorker(worker.id)}
                    className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Reboot Worker Process
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => killWorker(worker.id)}
                      className="px-2.5 py-1 text-[11px] font-medium text-rose-400 hover:bg-rose-950/60 hover:text-rose-200 rounded border border-rose-900/60 transition flex items-center gap-1 cursor-pointer"
                      title="Simulate crash to test orphan lock reclamation and at-least-once delivery"
                    >
                      <Zap className="h-3 w-3 text-rose-400" />
                      Kill (Chaos)
                    </button>

                    <button
                      onClick={() => drainWorker(worker.id)}
                      disabled={isDraining}
                      className="px-2.5 py-1 text-[11px] font-medium text-amber-400 hover:bg-amber-950/60 hover:text-amber-200 rounded border border-amber-900/60 transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      title="Graceful drain: finish current jobs then stop"
                    >
                      <Power className="h-3 w-3 text-amber-400" />
                      {isDraining ? 'Draining...' : 'Drain'}
                    </button>

                    {workers.length > 1 && (
                      <button
                        onClick={() => removeWorker(worker.id)}
                        className="px-2 py-1 text-[11px] text-slate-400 hover:text-rose-400 rounded transition flex items-center cursor-pointer"
                        title="Remove node from cluster"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
