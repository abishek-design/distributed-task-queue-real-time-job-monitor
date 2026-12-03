import React from 'react';
import { useQueue } from '../context/QueueContext';
import {
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  Zap,
  AlertTriangle,
  Cpu,
  Layers,
  TrendingUp,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from 'recharts';

export const MetricsOverview: React.FC = () => {
  const { snapshot, retryAllDlq, clearCompleted, setActiveTab, setIsDispatchModalOpen } = useQueue();

  if (!snapshot) {
    return (
      <div className="flex items-center justify-center min-h-[350px] text-slate-400 font-mono text-sm">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 animate-spin text-cyan-400" />
          Awaiting cluster telemetry stream...
        </div>
      </div>
    );
  }

  const { metrics, queues, throughputHistory, dlqTasks } = snapshot;

  const chartData = throughputHistory.map((pt, idx) => ({
    time: new Date(pt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    tasksPerSec: pt.tasksPerSec,
    activeTasks: pt.activeTasks,
    cpuAvg: pt.cpuAvg,
    latencyMs: pt.latencyMs,
  }));

  const queueData = [
    { name: 'Critical', depth: queues.critical.depth, inFlight: queues.critical.inFlightCount, color: '#ef4444' },
    { name: 'High', depth: queues.high.depth, inFlight: queues.high.inFlightCount, color: '#f59e0b' },
    { name: 'Default', depth: queues.default.depth, inFlight: queues.default.inFlightCount, color: '#3b82f6' },
    { name: 'Bulk', depth: queues.bulk.depth, inFlight: queues.bulk.inFlightCount, color: '#8b5cf6' },
  ];

  const totalSlots = metrics.totalSlots || 1;
  const slotUtilization = Math.round((metrics.activeSlots / totalSlots) * 100);

  return (
    <div className="space-y-6">
      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Throughput */}
        <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-4 shadow-sm hover:border-cyan-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>Throughput</span>
            <Zap className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-white">{metrics.currentTasksPerSec}</span>
            <span className="text-xs font-mono text-cyan-400">tasks/s</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 truncate">Real-time processing rate</p>
        </div>

        {/* Active In-Flight */}
        <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-4 shadow-sm hover:border-indigo-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>In-Flight Tasks</span>
            <Activity className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-indigo-300">{metrics.totalInFlight}</span>
            <span className="text-xs font-mono text-slate-400">/ {metrics.totalQueued} queued</span>
          </div>
          <div className="mt-2 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-indigo-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, (metrics.totalInFlight / Math.max(1, metrics.totalSlots)) * 100)}%` }}
            />
          </div>
        </div>

        {/* Cluster Utilization */}
        <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-4 shadow-sm hover:border-emerald-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>Worker Capacity</span>
            <Cpu className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-emerald-400">{slotUtilization}%</span>
            <span className="text-xs font-mono text-slate-400">
              ({metrics.activeSlots}/{metrics.totalSlots} slots)
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">{metrics.activeWorkers} active nodes</p>
        </div>

        {/* Latency (p95) */}
        <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-4 shadow-sm hover:border-amber-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>Latency (p95)</span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-amber-300">{metrics.p95LatencyMs}</span>
            <span className="text-xs font-mono text-slate-400">ms</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-2">
            <span>avg: {metrics.avgLatencyMs}ms</span>
            <span>p99: {metrics.p99LatencyMs}ms</span>
          </div>
        </div>

        {/* Completed Total */}
        <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-4 shadow-sm hover:border-emerald-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-emerald-300">{metrics.totalTasksProcessed.toLocaleString()}</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Total jobs finished</span>
            {metrics.totalTasksProcessed > 0 && (
              <button
                onClick={() => clearCompleted()}
                className="text-[10px] text-slate-500 hover:text-slate-300 flex items-center gap-0.5 cursor-pointer"
                title="Clear completed list"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Dead Letter Queue (DLQ) */}
        <div
          className={`border rounded-xl p-4 shadow-sm transition-colors cursor-pointer ${
            metrics.totalTasksInDlq > 0
              ? 'bg-rose-950/20 border-rose-800/60 hover:border-rose-500'
              : 'bg-slate-900/80 border-slate-800/80 hover:border-slate-700'
          }`}
          onClick={() => setActiveTab('queues')}
        >
          <div className="flex items-center justify-between text-xs font-medium">
            <span className={metrics.totalTasksInDlq > 0 ? 'text-rose-400' : 'text-slate-400'}>Dead Letter (DLQ)</span>
            <AlertTriangle className={`h-4 w-4 ${metrics.totalTasksInDlq > 0 ? 'text-rose-400 animate-pulse' : 'text-slate-500'}`} />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className={`text-2xl font-bold font-mono ${metrics.totalTasksInDlq > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
              {metrics.totalTasksInDlq}
            </span>
            <span className="text-xs font-mono text-slate-400">poisoned</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">{metrics.totalDelayed} delayed/retrying</span>
            {metrics.totalTasksInDlq > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  retryAllDlq();
                }}
                className="text-xs font-semibold text-rose-300 hover:text-rose-100 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Replay All
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main Throughput & Active In-Flight Chart */}
        <div className="lg:col-span-2 bg-slate-900/70 border border-slate-800/80 rounded-xl p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-cyan-400" />
                Real-Time Execution Velocity & Load
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Live 30-second rolling telemetry window</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="flex items-center gap-1.5 text-cyan-400">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                Tasks/sec ({metrics.currentTasksPerSec})
              </span>
              <span className="flex items-center gap-1.5 text-indigo-400">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                Active In-Flight ({metrics.totalInFlight})
              </span>
            </div>
          </div>

          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorThroughput" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorActive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="time" stroke="#475569" fontSize={10} tickLine={false} />
                <YAxis stroke="#475569" fontSize={10} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                  }}
                  itemStyle={{ color: '#e2e8f0' }}
                />
                <Area
                  type="monotone"
                  dataKey="tasksPerSec"
                  name="Tasks / Sec"
                  stroke="#06b6d4"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorThroughput)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="activeTasks"
                  name="Active In-Flight"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorActive)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Priority Queues Depth Distribution */}
        <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Layers className="h-4 w-4 text-indigo-400" />
                Priority Queue Depths
              </h3>
              <span className="text-xs font-mono text-slate-400">Total: {metrics.totalQueued}</span>
            </div>

            <div className="space-y-3.5">
              {queueData.map((q) => {
                const total = q.depth + q.inFlight;
                const maxExpected = Math.max(15, metrics.totalQueued + metrics.totalInFlight);
                const percent = Math.min(100, Math.round((total / maxExpected) * 100));

                return (
                  <div key={q.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-300 flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: q.color }} />
                        {q.name}
                      </span>
                      <div className="font-mono text-slate-400 flex items-center gap-2">
                        <span>{q.depth} queued</span>
                        <span className="text-slate-600">|</span>
                        <span className="text-indigo-400">{q.inFlight} in-flight</span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-800/80 rounded-full h-2 overflow-hidden flex">
                      <div
                        className="h-2 rounded-full transition-all duration-300"
                        style={{ width: `${percent}%`, backgroundColor: q.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between gap-2">
            <button
              onClick={() => setActiveTab('queues')}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
            >
              Manage Rate Limits & Queues →
            </button>
            <button
              onClick={() => setIsDispatchModalOpen(true)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs text-white rounded-lg font-medium cursor-pointer"
            >
              + Enqueue Task
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
