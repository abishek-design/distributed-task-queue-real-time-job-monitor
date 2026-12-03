import React, { useState } from 'react';
import { useQueue } from '../context/QueueContext';
import {
  Activity,
  Layers,
  Cpu,
  ListOrdered,
  Network,
  BookOpen,
  Terminal,
  Play,
  Zap,
  Flame,
  CheckCircle2,
  AlertTriangle,
  RotateCw,
} from 'lucide-react';

export const Header: React.FC = () => {
  const {
    snapshot,
    isConnected,
    activeTab,
    setActiveTab,
    setIsDispatchModalOpen,
    burstLoad,
  } = useQueue();

  const [isBursting, setIsBursting] = useState(false);

  const handleQuickBurst = async (count: number) => {
    setIsBursting(true);
    try {
      await burstLoad(count);
    } catch (e) {
      console.error(e);
    } finally {
      setTimeout(() => setIsBursting(false), 500);
    }
  };

  const navItems = [
    { id: 'overview' as const, label: 'Cluster Overview', icon: Activity },
    { id: 'workers' as const, label: 'Worker Pool', icon: Cpu, badge: snapshot ? `${snapshot.metrics.activeWorkers}/${snapshot.metrics.totalWorkers}` : undefined },
    { id: 'queues' as const, label: 'Queues & DLQ', icon: Layers, badge: snapshot ? `${snapshot.metrics.totalQueued + snapshot.metrics.totalTasksInDlq}` : undefined },
    { id: 'tasks' as const, label: 'Task Stream', icon: ListOrdered, badge: snapshot ? `${snapshot.metrics.totalInFlight}` : undefined },
    { id: 'topology' as const, label: 'Topology Map', icon: Network },
    { id: 'architecture' as const, label: 'CS Fundamentals', icon: BookOpen },
    { id: 'logs' as const, label: 'Live Logs', icon: Terminal },
  ];

  return (
    <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-8 py-3.5 shadow-xl">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        {/* Brand & Connection Status */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-indigo-600 p-0.5 shadow-lg shadow-cyan-500/20 flex items-center justify-center">
            <div className="h-full w-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Zap className="h-5 w-5 text-cyan-400 animate-pulse" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
                Distributed Task Queue
                <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-400 border border-cyan-800/60">
                  v2.4 Core
                </span>
              </h1>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-mono">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isConnected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-rose-500 animate-ping'
                  }`}
                />
                {isConnected ? 'Real-Time SSE Stream Active' : 'Connecting to Broker...'}
              </span>
              <span className="text-slate-600">•</span>
              <span className="font-mono text-slate-400">
                Throughput: <strong className="text-cyan-300 font-semibold">{snapshot?.metrics.currentTasksPerSec || 0}</strong> tasks/sec
              </span>
            </div>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap">
          {/* Quick Chaos Load Generator */}
          <div className="flex items-center rounded-lg bg-slate-900/90 border border-slate-800 p-1">
            <button
              id="burst-10-btn"
              onClick={() => handleQuickBurst(10)}
              disabled={isBursting}
              title="Inject burst of 10 tasks across priority queues"
              className="px-2.5 py-1.5 text-xs font-mono font-medium text-amber-300 hover:bg-amber-950/40 hover:text-amber-200 rounded transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Flame className={`h-3.5 w-3.5 text-amber-400 ${isBursting ? 'animate-bounce' : ''}`} />
              +10 Burst
            </button>
            <div className="h-4 w-px bg-slate-800 mx-0.5" />
            <button
              id="burst-50-btn"
              onClick={() => handleQuickBurst(50)}
              disabled={isBursting}
              title="Inject stress test burst of 50 tasks"
              className="px-2.5 py-1.5 text-xs font-mono font-medium text-rose-300 hover:bg-rose-950/40 hover:text-rose-200 rounded transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5 text-rose-400" />
              +50 Stress
            </button>
          </div>

          {/* Dispatch Job Modal Trigger */}
          <button
            id="dispatch-job-btn"
            onClick={() => setIsDispatchModalOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 rounded-lg shadow-md shadow-cyan-500/25 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Dispatch Job
          </button>
        </div>
      </div>

      {/* Navigation Tabs Bar */}
      <div className="max-w-7xl mx-auto mt-3 pt-2 border-t border-slate-900 flex items-center gap-1 overflow-x-auto scrollbar-none">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              id={`nav-tab-${item.id}`}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/80 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? 'text-cyan-400' : 'text-slate-500'}`} />
              {item.label}
              {item.badge !== undefined && (
                <span
                  className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    isActive ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
};
