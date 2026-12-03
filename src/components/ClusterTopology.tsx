import React from 'react';
import { useQueue } from '../context/QueueContext';
import {
  Network,
  Globe,
  Layers,
  Cpu,
  Database,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Zap,
  Activity,
  Lock,
} from 'lucide-react';

export const ClusterTopology: React.FC = () => {
  const { snapshot, setSelectedTaskId, setActiveTab } = useQueue();

  if (!snapshot) return null;

  const { queues, workers, metrics, dlqTasks } = snapshot;

  return (
    <div className="space-y-6">
      {/* Overview Header */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Network className="h-5 w-5 text-cyan-400" />
              Distributed Cluster Topology & Dataflow Graph
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl">
              Live visualization of the asynchronous task lifecycle: Ingestion Gateway → Priority Redis Broker → Lease Lock IPC → Worker Process Pool → Persistent Storage / Dead-Letter Sink.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-slate-300">
            <Activity className="h-4 w-4 text-emerald-400 animate-pulse" />
            <span>Cluster Healthy ({metrics.activeWorkers} Nodes Online)</span>
          </div>
        </div>
      </div>

      {/* Interactive Topology Graph Canvas */}
      <div className="bg-slate-950 border border-slate-800/90 rounded-2xl p-6 lg:p-8 shadow-xl overflow-x-auto">
        <div className="min-w-[850px] flex items-center justify-between gap-4 relative">
          {/* 1. INGESTION PRODUCERS */}
          <div className="flex-1 flex flex-col gap-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-blue-400" />
              1. Producers
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5 shadow-md">
              <div className="p-2 bg-slate-950 rounded-lg border border-slate-850 text-xs">
                <div className="font-semibold text-slate-200">HTTP REST Endpoints</div>
                <div className="text-[10px] text-slate-500 font-mono">POST /api/tasks/enqueue</div>
              </div>
              <div className="p-2 bg-slate-950 rounded-lg border border-slate-850 text-xs">
                <div className="font-semibold text-slate-200">Webhook Listeners</div>
                <div className="text-[10px] text-slate-500 font-mono">Stripe / GitHub Ingress</div>
              </div>
              <div className="p-2 bg-slate-950 rounded-lg border border-slate-850 text-xs">
                <div className="font-semibold text-slate-200">Cron Schedulers</div>
                <div className="text-[10px] text-slate-500 font-mono">Periodic Batch Triggers</div>
              </div>
            </div>
          </div>

          {/* Flow Arrow 1 */}
          <div className="flex flex-col items-center justify-center text-slate-600">
            <div className="h-0.5 w-6 bg-cyan-500/50 relative overflow-hidden">
              <div className="absolute inset-0 bg-cyan-300 w-2 h-full animate-[move_1.5s_infinite_linear]" />
            </div>
            <ArrowRight className="h-4 w-4 text-cyan-400" />
          </div>

          {/* 2. REDIS / BROKER QUEUE ENGINE */}
          <div className="flex-1 flex flex-col gap-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-indigo-400" />
              2. Shared Message Broker
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2 shadow-md">
              {/* Critical */}
              <div className="p-2 bg-slate-950 rounded-lg border border-rose-900/50 flex items-center justify-between text-xs">
                <span className="font-semibold text-rose-400">Critical (P0)</span>
                <span className="font-mono text-[11px] text-slate-300 font-bold">{queues.critical.depth}</span>
              </div>
              {/* High */}
              <div className="p-2 bg-slate-950 rounded-lg border border-amber-900/50 flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-400">High (P1)</span>
                <span className="font-mono text-[11px] text-slate-300 font-bold">{queues.high.depth}</span>
              </div>
              {/* Default */}
              <div className="p-2 bg-slate-950 rounded-lg border border-blue-900/50 flex items-center justify-between text-xs">
                <span className="font-semibold text-blue-400">Default (P2)</span>
                <span className="font-mono text-[11px] text-slate-300 font-bold">{queues.default.depth}</span>
              </div>
              {/* Bulk */}
              <div className="p-2 bg-slate-950 rounded-lg border border-purple-900/50 flex items-center justify-between text-xs">
                <span className="font-semibold text-purple-400">Bulk (P3)</span>
                <span className="font-mono text-[11px] text-slate-300 font-bold">{queues.bulk.depth}</span>
              </div>
            </div>
          </div>

          {/* Flow Arrow 2 */}
          <div className="flex flex-col items-center justify-center text-slate-600">
            <div className="h-0.5 w-6 bg-indigo-500/50" />
            <ArrowRight className="h-4 w-4 text-indigo-400" />
          </div>

          {/* 3. WORKER PROCESS POOL */}
          <div className="flex-[1.2] flex flex-col gap-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-emerald-400" />
              3. Worker Process Pool ({workers.length} Nodes)
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-2 shadow-md max-h-[260px] overflow-y-auto pr-1">
              {workers.map((w) => (
                <div
                  key={w.id}
                  className={`p-2 rounded-lg border text-xs flex items-center justify-between ${
                    w.state === 'crashed'
                      ? 'bg-rose-950/30 border-rose-800 text-rose-300'
                      : w.state === 'executing'
                      ? 'bg-slate-950 border-emerald-800 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="truncate">
                    <div className="font-semibold text-slate-200 truncate">{w.name}</div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {w.activeJobs}/{w.concurrency} slots active • CPU: {w.cpuUsage}%
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded font-bold ${
                      w.state === 'executing'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : w.state === 'crashed'
                        ? 'bg-rose-950 text-rose-400 border border-rose-800'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {w.state}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Flow Arrow 3 */}
          <div className="flex flex-col items-center justify-center text-slate-600">
            <div className="h-0.5 w-6 bg-emerald-500/50" />
            <ArrowRight className="h-4 w-4 text-emerald-400" />
          </div>

          {/* 4. SINKS & DLQ */}
          <div className="flex-1 flex flex-col gap-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-cyan-400" />
              4. Storage & Dead-Letter
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 shadow-md">
              {/* Output Sink */}
              <div className="p-2.5 bg-slate-950 rounded-lg border border-emerald-900/50 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-400">Result Artifact Store</span>
                  <span className="font-mono text-slate-300 font-bold">{metrics.totalTasksProcessed}</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-1">S3 Bucket / Parquet / Hash Verify</div>
              </div>

              {/* DLQ */}
              <div
                onClick={() => setActiveTab('queues')}
                className={`p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                  dlqTasks.length > 0
                    ? 'bg-rose-950/40 border-rose-700 hover:border-rose-500'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-rose-400 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Dead-Letter Queue
                  </span>
                  <span className="font-mono text-rose-300 font-bold">{dlqTasks.length}</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-1">Poison Pill Quarantine</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
