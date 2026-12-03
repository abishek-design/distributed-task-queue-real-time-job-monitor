import React, { useState, useRef, useEffect } from 'react';
import { useQueue } from '../context/QueueContext';
import {
  Terminal,
  Search,
  Filter,
  Copy,
  Check,
  Trash2,
  Pause,
  Play,
  ArrowDown,
} from 'lucide-react';
import { LogEntry } from '../types';

export const LiveLogsConsole: React.FC = () => {
  const { snapshot, setSelectedTaskId } = useQueue();
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [isCopied, setIsCopied] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const logs = snapshot?.recentLogs || [];

  const filteredLogs = logs.filter((log) => {
    const matchesLevel = levelFilter === 'all' || log.level === levelFilter;
    const matchesSearch =
      log.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.source.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.taskId && log.taskId.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (log.workerId && log.workerId.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesLevel && matchesSearch;
  });

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [logs, autoScroll]);

  const handleCopyLogs = () => {
    const text = filteredLogs
      .map((l) => `[${new Date(l.timestamp).toISOString()}] [${l.level.toUpperCase()}] [${l.source}] ${l.message}`)
      .join('\n');
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const getLevelBadge = (level: LogEntry['level']) => {
    switch (level) {
      case 'error':
        return <span className="text-rose-400 font-bold">[ERROR]</span>;
      case 'warn':
        return <span className="text-amber-400 font-bold">[WARN]</span>;
      case 'info':
        return <span className="text-cyan-400 font-medium">[INFO]</span>;
      case 'debug':
      default:
        return <span className="text-slate-500 font-medium">[DEBUG]</span>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Console Controls */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Terminal className="h-4 w-4 text-cyan-400" />
            Live Cluster Event Stream
          </div>

          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
            {['all', 'info', 'warn', 'error'].map((lvl) => (
              <button
                key={lvl}
                onClick={() => setLevelFilter(lvl)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono uppercase transition cursor-pointer ${
                  levelFilter === lvl
                    ? 'bg-slate-800 text-cyan-300 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Search */}
          <div className="relative flex-1 md:w-64">
            <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Filter logs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
            />
          </div>

          {/* Auto-scroll toggle */}
          <button
            onClick={() => setAutoScroll(!autoScroll)}
            className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 transition cursor-pointer ${
              autoScroll
                ? 'bg-slate-800 text-cyan-400 border-slate-700'
                : 'bg-slate-950 text-slate-400 border-slate-800'
            }`}
            title={autoScroll ? 'Auto-scroll is ON' : 'Auto-scroll is OFF'}
          >
            <ArrowDown className={`h-4 w-4 ${autoScroll ? 'text-cyan-400' : 'text-slate-500'}`} />
          </button>

          {/* Copy logs */}
          <button
            onClick={handleCopyLogs}
            className="p-1.5 bg-slate-950 border border-slate-800 hover:bg-slate-800 text-slate-300 rounded-lg transition cursor-pointer"
            title="Copy logs to clipboard"
          >
            {isCopied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Terminal Output Window */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 shadow-2xl font-mono text-xs max-h-[550px] overflow-y-auto" ref={scrollRef}>
        {filteredLogs.length === 0 ? (
          <div className="py-12 text-center text-slate-600">No logs matching filter.</div>
        ) : (
          <div className="space-y-1.5">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start gap-2.5 py-1 px-2 rounded hover:bg-slate-900/80 transition-colors group"
              >
                <span className="text-slate-400 text-[11px] shrink-0 select-none">
                  {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
                <span className="shrink-0">{getLevelBadge(log.level)}</span>
                <span className="text-slate-400 font-semibold shrink-0">[{log.source}]</span>
                <span
                  className={`flex-1 break-all ${
                    log.level === 'error'
                      ? 'text-rose-300 font-semibold'
                      : log.level === 'warn'
                      ? 'text-amber-200'
                      : 'text-slate-300'
                  }`}
                >
                  {log.message}
                </span>

                {log.taskId && (
                  <button
                    onClick={() => setSelectedTaskId(log.taskId!)}
                    className="text-[10px] text-cyan-400 hover:underline shrink-0 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                  >
                    View Task →
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
