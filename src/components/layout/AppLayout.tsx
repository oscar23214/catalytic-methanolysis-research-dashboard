import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarRange,
  CheckSquare,
  Cloud,
  CloudOff,
  FlaskConical,
  FolderOpen,
  LayoutDashboard,
  Lock,
  Map,
  Menu,
  Microscope,
  Moon,
  NotebookPen,
  Package,
  Plus,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useResearch } from '../../context/ResearchContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/roadmap', label: 'Research Roadmap', icon: Map },
  { to: '/tasks', label: 'Task Manager', icon: CheckSquare },
  { to: '/timeline', label: 'Weekly Timeline', icon: CalendarRange },
  { to: '/literature', label: 'Literature Review', icon: BookOpen },
  { to: '/experiments', label: 'Experimental Data', icon: FlaskConical },
  { to: '/catalysts', label: 'Catalyst Development', icon: Activity },
  { to: '/characterization', label: 'Characterization', icon: Microscope },
  { to: '/journal', label: 'Research Journal', icon: NotebookPen },
  { to: '/vault', label: 'Data Vault (Any Data)', icon: FolderOpen },
  { to: '/inventory', label: 'Chemical Inventory', icon: Package },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings & Backup', icon: Settings },
];

interface AppLayoutProps {
  onQuickAddTask: () => void;
  onOpenCloudSync: () => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  onQuickAddTask,
  onOpenCloudSync,
}) => {
  const { db, storageEngine, cloudSyncState, workspaceId, updateSettings } =
    useResearch();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isDark = db?.settings.theme === 'dark';

  const cloudLabel =
    cloudSyncState === 'synced'
      ? 'Cloud Synced'
      : cloudSyncState === 'syncing'
      ? 'Syncing…'
      : cloudSyncState === 'locked'
      ? 'Locked'
      : cloudSyncState === 'conflict'
      ? 'Sync Conflict'
      : cloudSyncState === 'offline'
      ? 'Offline Cache'
      : 'Sync Error';

  const cloudBadgeStyle =
    cloudSyncState === 'synced'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
      : cloudSyncState === 'syncing'
      ? 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
      : cloudSyncState === 'locked' || cloudSyncState === 'conflict'
      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
      : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300';

  const toggleTheme = () => {
    updateSettings(
      (prev) => ({
        ...prev,
        theme: prev.theme === 'dark' ? 'light' : 'dark',
      }),
      undefined
    );
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="border-b border-slate-200 px-4 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white shadow-sm">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                H₂ Research Hub
              </div>
              <div className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Catalytic Methanolysis
              </div>
            </div>
          </div>
        </div>

        <nav className="space-y-0.5 px-2.5 py-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <button
          type="button"
          onClick={onOpenCloudSync}
          className="w-full rounded-lg bg-slate-100/80 p-2.5 text-left text-xs transition hover:bg-slate-200/70 dark:bg-slate-800/70 dark:hover:bg-slate-800"
        >
          <div className="flex items-center justify-between font-medium text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              {cloudSyncState === 'offline' ? (
                <CloudOff className="h-3.5 w-3.5 text-slate-500" />
              ) : cloudSyncState === 'locked' ? (
                <Lock className="h-3.5 w-3.5 text-amber-500" />
              ) : (
                <Cloud className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              )}
              Netlify Cloud
            </span>
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${cloudBadgeStyle}`}>
              {cloudLabel}
            </span>
          </div>
          <p className="mt-1 truncate text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            Workspace: {workspaceId} • {storageEngine} cache
          </p>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{SidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white shadow-xl dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="h-full overflow-y-auto">{SidebarContent}</div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
                {db?.settings.title ?? 'Catalytic Methanolysis Research Dashboard'}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 dark:text-slate-400 sm:block">
                Project Start: {db?.settings.startDate} • PI: {db?.settings.piName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenCloudSync}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              title="Cloud Sync & Multi-Device Access"
            >
              <Cloud className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span className="hidden md:inline">{cloudLabel}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              title="Toggle light/dark mode"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={onQuickAddTask}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-sky-700 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Quick Add Task</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
