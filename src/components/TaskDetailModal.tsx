import React from 'react';
import { useQueue } from '../context/QueueContext';
import {
  X,
  Clock,
  Cpu,
  Layers,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  StopCircle,
  FileCode,
  Check,
  Zap,
  ArrowRight,
  Database,
  Globe,
  Image as ImageIcon,
} from 'lucide-react';
import { Task } from '../types';

export const TaskDetailModal: React.FC = () => {
  const {
    selectedTaskId,
    setSelectedTaskId,
    selectedTask,
    cancelTask,
    retryDlqTask,
  } = useQueue();

  if (!selectedTaskId || !selectedTask) return null;

  const task = selectedTask;
  const isRunning = task.status === 'running';
  const isDlq = task.status === 'dlq';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800 flex items-start justify-between gap-4 bg-slate-950/70">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base font-bold text-white tracking-tight">{task.name}</h2>
              <span className="font-mono text-xs text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                {task.id}
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400 font-mono">
              <span>Type: <strong className="text-slate-200">{task.type}</strong></span>
              <span>•</span>
              <span>Priority: <strong className="text-cyan-400 uppercase">{task.priority}</strong></span>
              <span>•</span>
              <span>Created: {new Date(task.createdAt).toLocaleTimeString()}</span>
            </div>
          </div>

          <button
            onClick={() => setSelectedTaskId(null)}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs">
          {/* Status & Execution Overview Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Current Status</span>
              <div className="mt-1 font-mono font-bold text-sm capitalize text-white flex items-center gap-1.5">
                {task.status === 'completed' && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                {task.status === 'running' && <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 animate-pulse" />}
                {task.status === 'failed' && <XCircle className="h-4 w-4 text-rose-400" />}
                {task.status === 'dlq' && <AlertTriangle className="h-4 w-4 text-rose-400" />}
                {task.status}
              </div>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Worker Node</span>
              <div className="mt-1 font-mono font-bold text-sm text-cyan-300 truncate">
                {task.workerName || 'Unassigned'}
              </div>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Execution Time</span>
              <div className="mt-1 font-mono font-bold text-sm text-white">
                {task.executionDurationMs ? `${task.executionDurationMs} ms` : isRunning && task.startedAt ? `${Date.now() - task.startedAt} ms` : '—'}
              </div>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Retries Used</span>
              <div className="mt-1 font-mono font-bold text-sm text-amber-300">
                {task.retryCount} / {task.maxRetries}
              </div>
            </div>
          </div>

          {/* Execution Timeline & Steps */}
          <div>
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-400" />
              Step-by-Step Execution Trace & Lifecycle
            </h3>

            <div className="space-y-2 bg-slate-950/70 p-4 rounded-xl border border-slate-800">
              {task.steps.map((step, idx) => {
                const isStepActive = step.status === 'active';
                const isStepFailed = step.status === 'failed';
                const isStepCompleted = step.status === 'completed';

                return (
                  <div key={idx} className="flex items-start gap-3 relative pb-2 last:pb-0">
                    <div className="flex flex-col items-center">
                      <div
                        className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold shrink-0 ${
                          isStepCompleted
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                            : isStepFailed
                            ? 'bg-rose-950 text-rose-300 border border-rose-700'
                            : isStepActive
                            ? 'bg-cyan-950 text-cyan-300 border border-cyan-500 animate-pulse'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {isStepCompleted ? <Check className="h-3 w-3" /> : idx + 1}
                      </div>
                      {idx < task.steps.length - 1 && <div className="w-0.5 h-6 bg-slate-800 my-1" />}
                    </div>

                    <div className="flex-1 pt-0.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-200">{step.name}</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {new Date(step.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          {step.durationMs ? ` (+${step.durationMs}ms)` : ''}
                        </span>
                      </div>
                      {step.details && <p className="text-[11px] text-slate-400 mt-0.5">{step.details}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Payload Inspection */}
          <div>
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-2">
              <FileCode className="h-4 w-4 text-cyan-400" />
              Task Payload Parameters
            </h3>
            <pre className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl font-mono text-[11px] text-cyan-300 overflow-x-auto">
              {JSON.stringify(task.payload, null, 2)}
            </pre>
          </div>

          {/* Result Output (if completed) */}
          {task.result && (
            <div>
              <h3 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Execution Result & Generated Artifacts
              </h3>
              <div className="bg-slate-950 border border-emerald-900/50 rounded-xl p-4 space-y-3">
                <pre className="font-mono text-[11px] text-emerald-300 overflow-x-auto">
                  {JSON.stringify(task.result, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* Error & Stacktrace (if failed/dlq) */}
          {task.error && (
            <div>
              <h3 className="text-xs font-semibold text-rose-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-400" />
                Failure Diagnosis & Stacktrace
              </h3>
              <div className="bg-rose-950/30 border border-rose-900/80 rounded-xl p-4 space-y-2">
                <div className="font-semibold text-rose-300">{task.error}</div>
                {task.stackTrace && (
                  <pre className="font-mono text-[10px] text-rose-400/90 whitespace-pre-wrap overflow-x-auto bg-slate-950/80 p-2.5 rounded-lg border border-rose-950">
                    {task.stackTrace}
                  </pre>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between">
          <div className="text-xs text-slate-400 font-mono">
            {task.idempotencyKey && <span>Idempotency Key: {task.idempotencyKey}</span>}
          </div>

          <div className="flex items-center gap-2">
            {isRunning && (
              <button
                onClick={() => {
                  cancelTask(task.id);
                  setSelectedTaskId(null);
                }}
                className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <StopCircle className="h-3.5 w-3.5" />
                Cancel Task
              </button>
            )}

            {isDlq && (
              <button
                onClick={() => {
                  retryDlqTask(task.id);
                  setSelectedTaskId(null);
                }}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry from DLQ
              </button>
            )}

            <button
              onClick={() => setSelectedTaskId(null)}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
