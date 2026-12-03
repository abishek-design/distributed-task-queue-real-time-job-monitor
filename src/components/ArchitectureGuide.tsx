import React, { useState } from 'react';
import {
  BookOpen,
  Cpu,
  Layers,
  Activity,
  ShieldCheck,
  Zap,
  RotateCcw,
  Sliders,
  Terminal,
  Code2,
  Lock,
  GitBranch,
} from 'lucide-react';

export const ArchitectureGuide: React.FC = () => {
  const [baseDelay, setBaseDelay] = useState(1500);
  const [maxDelay, setMaxDelay] = useState(30000);
  const [attemptCount, setAttemptCount] = useState(5);

  // Compute jittered backoff attempts for the interactive simulator
  const backoffCalculations = Array.from({ length: attemptCount }, (_, idx) => {
    const attempt = idx + 1;
    const expBase = Math.min(maxDelay, baseDelay * Math.pow(2, attempt - 1));
    const minJitter = expBase * 0.5;
    const maxJitter = expBase * 1.0;
    return {
      attempt,
      rawExponentialMs: expBase,
      jitterRangeMs: `${(minJitter / 1000).toFixed(1)}s - ${(maxJitter / 1000).toFixed(1)}s`,
      sampleSimulatedMs: Math.round(minJitter + Math.random() * (maxJitter - minJitter)),
    };
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-950 border border-indigo-700/60 flex items-center justify-center text-indigo-400">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Computer Science Fundamentals: Distributed Queues & Task Engines
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              An architectural first-principles breakdown of process pooling, thread synchronization, at-least-once delivery, and backoff algorithms.
            </p>
          </div>
        </div>
      </div>

      {/* Grid of First-Principles Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Module 1: Process Pooling & IPC */}
        <div className="bg-slate-900/80 border border-slate-850 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-cyan-300">
            <Cpu className="h-4 w-4 text-cyan-400" />
            1. Process Pooling vs Thread Synchronization (GIL Bypass)
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            In compute-heavy distributed environments (such as image transcoding, machine learning inference, and encryption), threads in interpreted runtimes (like Python's Global Interpreter Lock) contend for a single core.
          </p>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs space-y-1.5 font-mono text-slate-400">
            <div className="text-cyan-400 font-semibold">// IPC Ring Buffer / Redis Atomicity</div>
            <div>• <strong className="text-slate-200">BRPOPLPUSH:</strong> Atomic task pop from pending queue to processing set.</div>
            <div>• <strong className="text-slate-200">Memory Isolation:</strong> Worker crashes do not bring down the supervisor daemon.</div>
            <div>• <strong className="text-slate-200">Slot Concurrency:</strong> Configurable concurrency limits prevent CPU core thrashing.</div>
          </div>
        </div>

        {/* Module 2: At-Least-Once Delivery & Visibility Leases */}
        <div className="bg-slate-900/80 border border-slate-850 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            2. At-Least-Once Delivery & Lease Locks (Orphan Recovery)
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            When a worker process is killed abruptly (OOM killer, hardware failure, network partition), the system ensures no jobs are lost using <strong>Visibility Timeouts & Heartbeat Leases</strong>.
          </p>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs space-y-1.5 font-mono text-slate-400">
            <div className="text-emerald-400 font-semibold">// Supervisor Orphan Reclamation</div>
            <div>• Worker acquires a 15-second execution lease and pulses heartbeats every 1.5s.</div>
            <div>• If heartbeat expires, supervisor releases the mutex lock and re-enqueues the task.</div>
            <div>• Idempotency keys prevent duplicate side effects in upstream systems.</div>
          </div>
        </div>

        {/* Module 3: Exponential Backoff & Full Jitter Simulator */}
        <div className="lg:col-span-2 bg-slate-900/80 border border-slate-850 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
              <RotateCcw className="h-4 w-4 text-amber-400" />
              3. Interactive Simulator: Exponential Backoff with Full Jitter
            </div>
            <span className="text-xs font-mono text-slate-400">RFC 8900 Distributed Retry Standard</span>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            When downstream services fail or return HTTP 429 / 503, standard retry intervals cause "Thundering Herd" synchronization waves that repeatedly crash servers. <strong>Full Jitter</strong> breaks synchronization by randomizing delay across the exponential curve:
          </p>

          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs text-amber-400">
            delay = min(MAX_DELAY, BASE_DELAY * (2 ^ attempt)) * uniform_random(0.5, 1.0)
          </div>

          {/* Interactive Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="text-xs text-slate-400 font-medium">Base Delay (ms): <strong className="text-white">{baseDelay}ms</strong></label>
              <input
                type="range"
                min="500"
                max="5000"
                step="500"
                value={baseDelay}
                onChange={(e) => setBaseDelay(Number(e.target.value))}
                className="w-full accent-amber-400 mt-1 cursor-pointer"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 font-medium">Max Delay Cap: <strong className="text-white">{(maxDelay / 1000).toFixed(0)}s</strong></label>
              <input
                type="range"
                min="10000"
                max="60000"
                step="5000"
                value={maxDelay}
                onChange={(e) => setMaxDelay(Number(e.target.value))}
                className="w-full accent-amber-400 mt-1 cursor-pointer"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 font-medium">Max Retries: <strong className="text-white">{attemptCount} attempts</strong></label>
              <input
                type="range"
                min="3"
                max="8"
                step="1"
                value={attemptCount}
                onChange={(e) => setAttemptCount(Number(e.target.value))}
                className="w-full accent-amber-400 mt-1 cursor-pointer"
              />
            </div>
          </div>

          {/* Table of Simulated Retries */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                  <th className="py-2 px-3">Retry Attempt</th>
                  <th className="py-2 px-3">Deterministic Exponential</th>
                  <th className="py-2 px-3">Jitter Range [0.5 - 1.0]</th>
                  <th className="py-2 px-3 text-right">Sample Delay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {backoffCalculations.map((calc) => (
                  <tr key={calc.attempt} className="text-slate-300">
                    <td className="py-2 px-3 text-amber-400 font-bold">Attempt #{calc.attempt}</td>
                    <td className="py-2 px-3">{(calc.rawExponentialMs / 1000).toFixed(1)}s</td>
                    <td className="py-2 px-3 text-slate-400">{calc.jitterRangeMs}</td>
                    <td className="py-2 px-3 text-right text-cyan-300 font-bold">
                      {(calc.sampleSimulatedMs / 1000).toFixed(2)}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Module 4: Poison Pill Mitigation & DLQ */}
        <div className="bg-slate-900/80 border border-slate-850 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-rose-300">
            <Layers className="h-4 w-4 text-rose-400" />
            4. Dead-Letter Queue (DLQ) & Poison Pill Mitigation
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            A <em>poison pill</em> is a malformed payload (e.g. invalid bytes, fatal syntax, out-of-memory trigger) that will perpetually fail every worker it hits. Without a DLQ threshold, poisoned tasks consume 100% of cluster CPU.
          </p>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs space-y-1.5 font-mono text-slate-400">
            <div>• <strong className="text-rose-400">Max Retry Budget:</strong> Hard upper bound on retry attempts.</div>
            <div>• <strong className="text-rose-400">Quarantine Routing:</strong> Ejection to DLQ preserves cluster throughput.</div>
            <div>• <strong className="text-rose-400">Manual Replay:</strong> Operators fix bugs and replay with zero state loss.</div>
          </div>
        </div>

        {/* Module 5: Idempotency & Exactly-Once Semantics */}
        <div className="bg-slate-900/80 border border-slate-850 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-indigo-300">
            <Lock className="h-4 w-4 text-indigo-400" />
            5. Idempotency Keys & Side-Effect Safety
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Because distributed networks guarantee <em>at-least-once</em> delivery rather than magical <em>exactly-once</em> execution, handlers use deterministic idempotency tokens (`X-Idempotency-Key`) to deduplicate redundant payloads.
          </p>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs space-y-1.5 font-mono text-slate-400">
            <div>• <strong className="text-indigo-400">Token Hash:</strong> `SHA256(user_id + action + timestamp_bucket)`</div>
            <div>• <strong className="text-indigo-400">Deduplication:</strong> In-flight requests with identical keys are merged.</div>
            <div>• <strong className="text-indigo-400">Safe Retries:</strong> Payment charges will not double-bill on retry.</div>
          </div>
        </div>
      </div>
    </div>
  );
};
