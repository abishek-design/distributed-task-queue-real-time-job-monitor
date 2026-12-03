import React, { useState } from 'react';
import { useQueue } from '../context/QueueContext';
import {
  X,
  Play,
  Zap,
  Image as ImageIcon,
  Database,
  Globe,
  Cpu,
  Flame,
  Clock,
  Sparkles,
  Sliders,
  Check,
} from 'lucide-react';
import { JobType, QueuePriority } from '../types';

export const JobDispatchModal: React.FC = () => {
  const {
    isDispatchModalOpen,
    setIsDispatchModalOpen,
    enqueueTask,
    setSelectedTaskId,
  } = useQueue();

  const [activePreset, setActivePreset] = useState<string>('image');
  const [taskName, setTaskName] = useState('Process User Avatar Banner HD');
  const [jobType, setJobType] = useState<JobType>('image_processing');
  const [priority, setPriority] = useState<QueuePriority>('high');
  const [maxRetries, setMaxRetries] = useState(3);
  const [delaySeconds, setDelaySeconds] = useState(0);
  const [failureRate, setFailureRate] = useState(0.05);
  const [customPayloadJson, setCustomPayloadJson] = useState(
    JSON.stringify(
      {
        dimensions: '3840x2160',
        filters: ['sharpen', 'color_grade', 'watermark'],
        targetFormat: 'webp',
      },
      null,
      2
    )
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isDispatchModalOpen) return null;

  const presets = [
    {
      id: 'image',
      name: 'Image Processing',
      icon: ImageIcon,
      type: 'image_processing' as JobType,
      defaultPriority: 'high' as QueuePriority,
      defaultName: 'Transcode High-Res Asset Pack',
      payload: { dimensions: '3840x2160', filters: ['sharpen', 'color_grade', 'watermark'], targetFormat: 'webp' },
      failureRate: 0.05,
    },
    {
      id: 'export',
      name: 'Bulk Data Export',
      icon: Database,
      type: 'bulk_data_export' as JobType,
      defaultPriority: 'default' as QueuePriority,
      defaultName: 'Export Financial Ledger Q4',
      payload: { rowCount: 75000, format: 'csv.gz', includeAuditTrail: true },
      failureRate: 0.1,
    },
    {
      id: 'webhook',
      name: 'Webhook Dispatch',
      icon: Globe,
      type: 'webhook_dispatch' as JobType,
      defaultPriority: 'critical' as QueuePriority,
      defaultName: 'Sync Stripe Payment #4081',
      payload: { targetUrl: 'https://api.internal/webhooks/payment', event: 'charge.successful', amount: 8900 },
      failureRate: 0.15,
    },
    {
      id: 'llm',
      name: 'LLM Inference',
      icon: Cpu,
      type: 'llm_batch_inference' as JobType,
      defaultPriority: 'default' as QueuePriority,
      defaultName: 'Batch Document Synthesis #204',
      payload: { promptTokens: 1400, model: 'gemini-3.7-flash', temperature: 0.7 },
      failureRate: 0.05,
    },
    {
      id: 'flaky',
      name: 'Flaky Service (Chaos Test)',
      icon: Flame,
      type: 'webhook_dispatch' as JobType,
      defaultPriority: 'high' as QueuePriority,
      defaultName: 'Flaky Third-Party Sync (High Retries)',
      payload: { targetUrl: 'https://flaky-endpoint.internal/sync', simulateFailureRate: 0.75 },
      failureRate: 0.75,
    },
  ];

  const handleSelectPreset = (preset: typeof presets[0]) => {
    setActivePreset(preset.id);
    setTaskName(preset.defaultName);
    setJobType(preset.type);
    setPriority(preset.defaultPriority);
    setFailureRate(preset.failureRate);
    setCustomPayloadJson(JSON.stringify(preset.payload, null, 2));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      let parsedPayload = {};
      try {
        parsedPayload = JSON.parse(customPayloadJson);
      } catch (err) {
        parsedPayload = { raw: customPayloadJson };
      }

      parsedPayload = {
        ...parsedPayload,
        simulateFailureRate: failureRate,
      };

      const task = await enqueueTask({
        name: taskName,
        type: jobType,
        priority,
        payload: parsedPayload,
        maxRetries,
        delayMs: delaySeconds > 0 ? delaySeconds * 1000 : undefined,
      });

      setSelectedTaskId(task.id);
      setIsDispatchModalOpen(false);
    } catch (err) {
      console.error('Failed to dispatch task:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white">
              <Play className="h-4 w-4 fill-current" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Dispatch New Asynchronous Job</h2>
              <p className="text-xs text-slate-400">Enqueue payload into distributed worker cluster</p>
            </div>
          </div>

          <button
            onClick={() => setIsDispatchModalOpen(false)}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Preset Buttons */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">Select Job Archetype Preset</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {presets.map((preset) => {
                const Icon = preset.icon;
                const isSelected = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-950/60 border-cyan-500 text-cyan-200 shadow-sm'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${isSelected ? 'text-cyan-400' : 'text-slate-500'}`} />
                    <span className="font-medium text-xs truncate">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Job Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Task Name / Description</label>
            <input
              type="text"
              required
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-medium"
              placeholder="e.g. Transcode Media Asset"
            />
          </div>

          {/* Priority & Retries & Delay Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Priority */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Priority Queue</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as QueuePriority)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500 font-mono cursor-pointer"
              >
                <option value="critical">Critical (P0 - Immediate)</option>
                <option value="high">High (P1)</option>
                <option value="default">Default (P2)</option>
                <option value="bulk">Bulk (P3 - Low)</option>
              </select>
            </div>

            {/* Max Retries */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Max Retries</label>
              <input
                type="number"
                min="0"
                max="10"
                value={maxRetries}
                onChange={(e) => setMaxRetries(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
              />
            </div>

            {/* Delay (seconds) */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Scheduled Delay (sec)</label>
              <input
                type="number"
                min="0"
                max="300"
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
                placeholder="0 = Immediate"
              />
            </div>
          </div>

          {/* Simulated Failure Rate Slider */}
          <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
              <span className="font-semibold flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-amber-400" />
                Simulated Failure Probability (Chaos Testing)
              </span>
              <span className="font-mono text-amber-400 font-bold">{Math.round(failureRate * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={failureRate}
              onChange={(e) => setFailureRate(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Higher failure rates will trigger exponential backoff retries and route poisoned tasks to the DLQ.
            </p>
          </div>

          {/* Payload JSON Editor */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Payload Data (JSON)</label>
            <textarea
              rows={4}
              value={customPayloadJson}
              onChange={(e) => setCustomPayloadJson(e.target.value)}
              className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl font-mono text-[11px] text-cyan-300 focus:outline-none focus:border-cyan-500 resize-none"
            />
          </div>

          {/* Footer Submit */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setIsDispatchModalOpen(false)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-cyan-500/25 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {isSubmitting ? 'Enqueueing...' : 'Dispatch Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
