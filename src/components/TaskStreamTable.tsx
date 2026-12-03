import React, { useState } from 'react';
import { useQueue } from '../context/QueueContext';
import {
  Search,
  Filter,
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Play,
  RotateCcw,
  StopCircle,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Layers,
} from 'lucide-react';
import { JobType, QueuePriority, Task, TaskStatus } from '../types';

export const TaskStreamTable: React.FC = () => {
  const {
    snapshot,
    setSelectedTaskId,
    cancelTask,
    retryDlqTask,
    setIsDispatchModalOpen,
  } = useQueue();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');

  if (!snapshot) return null;

  const { recentTasks, delayedTasks, dlqTasks } = snapshot;

  // Combine and deduplicate tasks
  const allTasksMap = new Map<string, Task>();
  recentTasks.forEach((t) => allTasksMap.set(t.id, t));
  delayedTasks.forEach((t) => allTasksMap.set(t.id, t));
  dlqTasks.forEach((t) => allTasksMap.set(t.id, t));

  const allTasks = Array.from(allTasksMap.values()).sort((a, b) => {
    // Running first, then queued, then newest
    if (a.status === 'running' && b.status !== 'running') return -1;
    if (b.status === 'running' && a.status !== 'running') return 1;
    return b.createdAt - a.createdAt;
  });

  const filteredTasks = allTasks.filter((task) => {
    const matchesSearch =
      task.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (task.workerName && task.workerName.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
    const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  const getStatusBadge = (status: TaskStatus) => {
    switch (status) {
      case 'running':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-cyan-950 text-cyan-300 border border-cyan-700/80 flex items-center gap-1.5 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            RUNNING
          </span>
        );
      case 'queued':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1.5">
            <Clock className="h-3 w-3 text-slate-400" />
            QUEUED
          </span>
        );
      case 'delayed':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-indigo-950 text-indigo-300 border border-indigo-700 flex items-center gap-1.5">
            <Clock className="h-3 w-3 text-indigo-400" />
            DELAYED
          </span>
        );
      case 'completed':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-emerald-950 text-emerald-300 border border-emerald-800/80 flex items-center gap-1.5">
            <CheckCircle2 className="h-3 w-3 text-emerald-400" />
            SUCCESS
          </span>
        );
      case 'failed':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-rose-950 text-rose-300 border border-rose-800 flex items-center gap-1.5">
            <XCircle className="h-3 w-3 text-rose-400" />
            FAILED
          </span>
        );
      case 'dlq':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-rose-900/90 text-rose-200 border border-rose-500 flex items-center gap-1.5 animate-pulse">
            <AlertTriangle className="h-3 w-3 text-rose-300" />
            DLQ
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-slate-800 text-slate-400 border border-slate-700">
            CANCELLED
          </span>
        );
      default:
        return null;
    }
  };

  const getPriorityBadge = (priority: QueuePriority) => {
    switch (priority) {
      case 'critical':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-950/80 text-rose-300 border border-rose-800">CRITICAL</span>;
      case 'high':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950/80 text-amber-300 border border-amber-800">HIGH</span>;
      case 'default':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-blue-950/80 text-blue-300 border border-blue-800">DEFAULT</span>;
      case 'bulk':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-purple-950/80 text-purple-300 border border-purple-800">BULK</span>;
    }
  };

  const getJobTypeLabel = (type: JobType) => {
    switch (type) {
      case 'image_processing':
        return '🖼️ Image Transcode';
      case 'bulk_data_export':
        return '📊 Bulk Data Export';
      case 'webhook_dispatch':
        return '🌐 Webhook Dispatch';
      case 'llm_batch_inference':
        return '🧠 LLM Inference';
      case 'custom_payload':
      default:
        return '⚡ Custom Job';
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls & Filter Bar */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-sm">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id="task-search-input"
            type="text"
            placeholder="Search task by name, ID, worker..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2.5 w-full md:w-auto overflow-x-auto">
          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
            <span className="text-slate-500 px-2 text-[11px] font-semibold">Status:</span>
            {['all', 'running', 'queued', 'completed', 'dlq'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded text-[11px] font-mono transition cursor-pointer capitalize ${
                  statusFilter === st
                    ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Priority Filter */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-cyan-500 font-mono cursor-pointer"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical (P0)</option>
            <option value="high">High (P1)</option>
            <option value="default">Default (P2)</option>
            <option value="bulk">Bulk (P3)</option>
          </select>
        </div>
      </div>

      {/* Task Stream Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] font-mono uppercase text-slate-400 tracking-wider">
                <th className="py-3 px-4">Task / ID</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Worker Node</th>
                <th className="py-3 px-3">Progress / Step</th>
                <th className="py-3 px-3">Latency</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 font-mono">
                    No matching tasks found in stream.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => {
                  const isRunning = task.status === 'running';
                  return (
                    <tr
                      key={task.id}
                      onClick={() => setSelectedTaskId(task.id)}
                      className={`hover:bg-slate-850/60 transition-colors cursor-pointer ${
                        isRunning ? 'bg-cyan-950/15' : ''
                      }`}
                    >
                      {/* Task Name & ID */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-100 flex items-center gap-2">
                          <span className="truncate max-w-[220px]">{task.name}</span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 mt-0.5 flex items-center gap-2">
                          <span>{task.id}</span>
                          {task.retryCount > 0 && (
                            <span className="text-amber-400 bg-amber-950/60 px-1 rounded">
                              Retry #{task.retryCount}/{task.maxRetries}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Type */}
                      <td className="py-3 px-3 whitespace-nowrap text-slate-300">
                        <span className="text-[11px] font-medium">{getJobTypeLabel(task.type)}</span>
                      </td>

                      {/* Priority */}
                      <td className="py-3 px-3 whitespace-nowrap">{getPriorityBadge(task.priority)}</td>

                      {/* Status */}
                      <td className="py-3 px-3 whitespace-nowrap">{getStatusBadge(task.status)}</td>

                      {/* Worker Node */}
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-slate-300">
                        {task.workerName ? (
                          <span className="text-cyan-300 font-medium">{task.workerName}</span>
                        ) : (
                          <span className="text-slate-500 italic">—</span>
                        )}
                      </td>

                      {/* Progress / Step */}
                      <td className="py-3 px-3 min-w-[180px]">
                        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                          <span className="truncate max-w-[140px]">{task.currentStep || (isRunning ? 'Processing...' : task.status)}</span>
                          <span className="font-mono text-slate-300">{task.progress}%</span>
                        </div>
                        <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              task.status === 'completed'
                                ? 'bg-emerald-500'
                                : task.status === 'failed' || task.status === 'dlq'
                                ? 'bg-rose-500'
                                : 'bg-gradient-to-r from-cyan-500 to-indigo-500'
                            }`}
                            style={{ width: `${task.progress}%` }}
                          />
                        </div>
                      </td>

                      {/* Latency */}
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-slate-400">
                        {task.executionDurationMs ? (
                          <span className="text-slate-200 font-semibold">{task.executionDurationMs}ms</span>
                        ) : task.startedAt ? (
                          <span className="text-cyan-400 animate-pulse">{Date.now() - task.startedAt}ms</span>
                        ) : (
                          <span>—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {isRunning && (
                            <button
                              onClick={() => cancelTask(task.id)}
                              className="px-2 py-1 bg-rose-950/80 hover:bg-rose-900 text-rose-300 rounded text-[10px] font-mono flex items-center gap-1 border border-rose-800"
                              title="Cancel running task"
                            >
                              <StopCircle className="h-3 w-3" />
                              Cancel
                            </button>
                          )}

                          {task.status === 'dlq' && (
                            <button
                              onClick={() => retryDlqTask(task.id)}
                              className="px-2 py-1 bg-indigo-950 hover:bg-indigo-900 text-indigo-300 rounded text-[10px] font-mono flex items-center gap-1 border border-indigo-800"
                              title="Replay from DLQ"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Replay
                            </button>
                          )}

                          <button
                            onClick={() => setSelectedTaskId(task.id)}
                            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
                            title="Inspect Task"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
