import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ResearchProvider, useResearch } from './context/ResearchContext';
import { ResearchTask } from './types/research';
import { AppLayout } from './components/layout/AppLayout';
import { CloudSyncModal } from './components/cloud/CloudSyncModal';
import { TaskFormModal } from './components/tasks/TaskFormModal';
import { TaskDetailModal } from './components/tasks/TaskDetailModal';
import { DashboardPage } from './pages/DashboardPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { TasksPage } from './pages/TasksPage';
import { TimelinePage } from './pages/TimelinePage';
import { LiteraturePage } from './pages/LiteraturePage';
import { ExperimentsPage } from './pages/ExperimentsPage';
import { CatalystsPage } from './pages/CatalystsPage';
import { CharacterizationPage } from './pages/CharacterizationPage';
import { JournalPage } from './pages/JournalPage';
import { DataVaultPage } from './pages/DataVaultPage';
import { InventoryPage } from './pages/InventoryPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppRoutes: React.FC = () => {
  const { loading, cloudSyncState } = useResearch();

  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ResearchTask | null>(null);
  const [defaultParentId, setDefaultParentId] = useState<string | null>(null);
  const [defaultPhaseNumber, setDefaultPhaseNumber] = useState<number>(1);

  useEffect(() => {
    if (cloudSyncState === 'locked' || cloudSyncState === 'conflict') {
      setCloudModalOpen(true);
    }
  }, [cloudSyncState]);

  const openCreateTask = (parentId: string | null = null, phaseNumber = 1) => {
    setEditingTask(null);
    setDefaultParentId(parentId);
    setDefaultPhaseNumber(phaseNumber);
    setFormOpen(true);
  };

  const openEditTask = (task: ResearchTask) => {
    setDetailTaskId(null);
    setEditingTask(task);
    setFormOpen(true);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        Loading research workspace…
      </div>
    );
  }

  return (
    <>
      <Routes>
        <Route
          element={
            <AppLayout
              onQuickAddTask={() => openCreateTask(null, 1)}
              onOpenCloudSync={() => setCloudModalOpen(true)}
            />
          }
        >
          <Route
            index
            element={
              <DashboardPage
                onQuickAddTask={() => openCreateTask(null, 1)}
                onOpenTask={(id) => setDetailTaskId(id)}
              />
            }
          />
          <Route
            path="/roadmap"
            element={
              <RoadmapPage
                onOpenTask={(id) => setDetailTaskId(id)}
                onCreateTask={(parentId, phaseNum) => openCreateTask(parentId, phaseNum)}
              />
            }
          />
          <Route
            path="/tasks"
            element={
              <TasksPage
                onOpenTask={(id) => setDetailTaskId(id)}
                onEditTask={openEditTask}
                onCreateTask={() => openCreateTask(null, 1)}
              />
            }
          />
          <Route
            path="/timeline"
            element={<TimelinePage onOpenTask={(id) => setDetailTaskId(id)} />}
          />
          <Route path="/literature" element={<LiteraturePage />} />
          <Route path="/experiments" element={<ExperimentsPage />} />
          <Route path="/catalysts" element={<CatalystsPage />} />
          <Route path="/characterization" element={<CharacterizationPage />} />
          <Route path="/journal" element={<JournalPage />} />
          <Route path="/vault" element={<DataVaultPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>

      <TaskFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingTask={editingTask}
        defaultParentId={defaultParentId}
        defaultPhaseNumber={defaultPhaseNumber}
      />

      <TaskDetailModal
        taskId={detailTaskId}
        onClose={() => setDetailTaskId(null)}
        onEditTask={openEditTask}
        onOpenSubtask={(id) => setDetailTaskId(id)}
      />

      <CloudSyncModal open={cloudModalOpen} onClose={() => setCloudModalOpen(false)} />
    </>
  );
};

export function App() {
  return (
    <ResearchProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ResearchProvider>
  );
}

export default App;
