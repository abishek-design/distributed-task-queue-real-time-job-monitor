import React from 'react';
import { QueueProvider, useQueue } from './context/QueueContext';
import { Header } from './components/Header';
import { MetricsOverview } from './components/MetricsOverview';
import { WorkerPoolView } from './components/WorkerPoolView';
import { QueuesView } from './components/QueuesView';
import { TaskStreamTable } from './components/TaskStreamTable';
import { ClusterTopology } from './components/ClusterTopology';
import { ArchitectureGuide } from './components/ArchitectureGuide';
import { LiveLogsConsole } from './components/LiveLogsConsole';
import { TaskDetailModal } from './components/TaskDetailModal';
import { JobDispatchModal } from './components/JobDispatchModal';

const DashboardContent: React.FC = () => {
  const { activeTab } = useQueue();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-8 space-y-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <MetricsOverview />
            <WorkerPoolView />
            <TaskStreamTable />
          </div>
        )}

        {activeTab === 'workers' && <WorkerPoolView />}
        {activeTab === 'queues' && <QueuesView />}
        {activeTab === 'tasks' && <TaskStreamTable />}
        {activeTab === 'topology' && <ClusterTopology />}
        {activeTab === 'architecture' && <ArchitectureGuide />}
        {activeTab === 'logs' && <LiveLogsConsole />}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/80 px-4 lg:px-8 py-4 mt-12 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            Distributed Task Queue Engine • Asynchronous IPC Worker Daemon
          </div>
          <div className="font-mono text-slate-400">
            Node / Express Backend • Redis Broker Emulator • React Telemetry Stream
          </div>
        </div>
      </footer>

      {/* Modals */}
      <TaskDetailModal />
      <JobDispatchModal />
    </div>
  );
};

export default function App() {
  return (
    <QueueProvider>
      <DashboardContent />
    </QueueProvider>
  );
}
