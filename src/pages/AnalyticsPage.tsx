import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Info } from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import {
  computeOverallProjectCompletion,
  getEffectiveCompletion,
} from '../utils/calculations';
import { dateToWeekNumber, isTaskOverdue } from '../utils/dateUtils';
import { ProgressBar } from '../components/ui/Badges';

export const AnalyticsPage: React.FC = () => {
  const { db } = useResearch();
  const [selectedExpForTimePlot, setSelectedExpForTimePlot] = useState<string>('');

  const metrics = useMemo(() => {
    if (!db) return null;

    const leafTasks = db.tasks.filter((t) => !db.tasks.some((o) => o.parentId === t.id));
    const overallPct = computeOverallProjectCompletion(db.tasks);

    const phases = db.tasks
      .filter((t) => t.parentId === null)
      .sort((a, b) => a.phaseNumber - b.phaseNumber)
      .map((p) => ({
        phase: `P${p.phaseNumber}`,
        title: p.title,
        completion: getEffectiveCompletion(p, db.tasks),
      }));

    // Tasks completed per week
    const completedByWeekMap = new Map<number, number>();
    leafTasks.forEach((t) => {
      if (t.status === 'Completed') {
        const wk = t.actualCompletionDate
          ? dateToWeekNumber(db.settings.startDate, t.actualCompletionDate)
          : t.assignedWeek;
        completedByWeekMap.set(wk, (completedByWeekMap.get(wk) ?? 0) + 1);
      }
    });
    const maxWeek = Math.max(16, ...leafTasks.map((t) => t.endWeek));
    const tasksCompletedPerWeek = Array.from({ length: maxWeek }, (_, i) => ({
      week: `W${i + 1}`,
      completed: completedByWeekMap.get(i + 1) ?? 0,
    }));

    // Delayed vs On-Time
    const overdueCount = leafTasks.filter((t) => isTaskOverdue(t.dueDate, t.status)).length;
    const delayedCompletedCount = leafTasks.filter(
      (t) =>
        t.status === 'Completed' &&
        t.actualCompletionDate &&
        t.dueDate &&
        t.actualCompletionDate > t.dueDate
    ).length;
    const onTimeCompletedCount = leafTasks.filter(
      (t) =>
        t.status === 'Completed' &&
        (!t.actualCompletionDate || !t.dueDate || t.actualCompletionDate <= t.dueDate)
    ).length;
    const onTrackCount = Math.max(
      0,
      leafTasks.length - overdueCount - delayedCompletedCount - onTimeCompletedCount
    );

    const timelinessData = [
      { name: 'On-Time Completed', value: onTimeCompletedCount, color: '#10b981' },
      { name: 'On-Track Pending', value: onTrackCount, color: '#0284c7' },
      { name: 'Delayed Completed', value: delayedCompletedCount, color: '#f59e0b' },
      { name: 'Overdue Active', value: overdueCount, color: '#ef4444' },
    ].filter((d) => d.value > 0);

    // Literature papers read per week
    const litWeekMap = new Map<number, number>();
    db.literature.forEach((paper) => {
      if (paper.readingStatus === 'Read' || paper.readingStatus === 'Important') {
        const refDate = paper.dateRead || paper.dateAdded;
        if (refDate) {
          const wk = dateToWeekNumber(db.settings.startDate, refDate);
          litWeekMap.set(wk, (litWeekMap.get(wk) ?? 0) + 1);
        }
      }
    });
    const papersReadPerWeek = Array.from({ length: maxWeek }, (_, i) => ({
      week: `W${i + 1}`,
      papers: litWeekMap.get(i + 1) ?? 0,
    }));

    // Real experimental plots (zero fabricated data)
    const completedExperiments = db.experiments.filter((e) => e.status === 'Completed');

    const rateVsTemp = db.experiments
      .filter((e) => e.temperatureC !== null && e.hydrogenGenerationRate !== null)
      .map((e) => ({
        experimentId: e.experimentId,
        temperatureC: e.temperatureC as number,
        rate: e.hydrogenGenerationRate as number,
      }))
      .sort((a, b) => a.temperatureC - b.temperatureC);

    const rateVsLoading = db.experiments
      .filter((e) => e.catalystMassG !== null && e.hydrogenGenerationRate !== null)
      .map((e) => ({
        experimentId: e.experimentId,
        loadingG: e.catalystMassG as number,
        rate: e.hydrogenGenerationRate as number,
      }))
      .sort((a, b) => a.loadingG - b.loadingG);

    const cyclePerformance = db.experiments
      .filter((e) => e.cycleNumber !== null && e.hydrogenGenerationRate !== null)
      .map((e) => ({
        cycle: `Cycle ${e.cycleNumber}`,
        cycleNum: e.cycleNumber as number,
        rate: e.hydrogenGenerationRate as number,
        yieldPct: e.hydrogenYieldPct ?? 0,
        experimentId: e.experimentId,
      }))
      .sort((a, b) => a.cycleNum - b.cycleNum);

    const milestoneDone = db.milestones.filter((m) => m.completed).length;

    return {
      overallPct,
      phases,
      tasksCompletedPerWeek,
      timelinessData,
      papersReadPerWeek,
      completedExperimentsCount: completedExperiments.length,
      totalExperimentsCount: db.experiments.length,
      rateVsTemp,
      rateVsLoading,
      cyclePerformance,
      milestoneDone,
      milestoneTotal: db.milestones.length,
    };
  }, [db]);

  if (!db || !metrics) return null;

  const expsWithTimeSeries = db.experiments.filter((e) => e.timeSeries.length > 0);
  const activeTimeExp =
    expsWithTimeSeries.find((e) => e.id === selectedExpForTimePlot) ??
    expsWithTimeSeries[0] ??
    null;

  const timeSeriesPlotData = activeTimeExp
    ? [...activeTimeExp.timeSeries]
        .sort((a, b) => a.timeMin - b.timeMin)
        .map((pt, idx, arr) => {
          const dt = idx === 0 ? pt.timeMin : pt.timeMin - arr[idx - 1].timeMin;
          const dv =
            idx === 0
              ? pt.hydrogenVolumeMl
              : pt.hydrogenVolumeMl - arr[idx - 1].hydrogenVolumeMl;
          return {
            timeMin: pt.timeMin,
            volumeMl: pt.hydrogenVolumeMl,
            rateMlPerMin: dt > 0 ? Number((dv / dt).toFixed(3)) : 0,
          };
        })
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Research Analytics & Visualization</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          All project progress, literature throughput, and experimental parameter charts update automatically from entered data.
        </p>
      </div>

      {/* Top KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500">Overall Project Completion</div>
          <div className="mt-1 text-2xl font-bold tabular-nums">{metrics.overallPct}%</div>
          <div className="mt-2">
            <ProgressBar value={metrics.overallPct} size="sm" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500">Experiments Completed</div>
          <div className="mt-1 text-2xl font-bold tabular-nums">
            {metrics.completedExperimentsCount}{' '}
            <span className="text-sm font-normal text-slate-400">
              / {metrics.totalExperimentsCount} logged
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500">Literature Papers Logged</div>
          <div className="mt-1 text-2xl font-bold tabular-nums">{db.literature.length}</div>
          <div className="mt-1 text-xs text-slate-500">
            {db.literature.filter((p) => p.readingStatus === 'Read' || p.readingStatus === 'Important').length} read / important
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500">Research Milestone Progress</div>
          <div className="mt-1 text-2xl font-bold tabular-nums">
            {metrics.milestoneDone} / {metrics.milestoneTotal}
          </div>
          <div className="mt-2">
            <ProgressBar
              value={
                metrics.milestoneTotal > 0
                  ? (metrics.milestoneDone / metrics.milestoneTotal) * 100
                  : 0
              }
              size="sm"
            />
          </div>
        </div>
      </div>

      {/* Project Management Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold">Completion by Research Phase (%)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.phases} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="phase" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="completion" name="Completion %" fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold">Tasks Completed per Week</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.tasksCompletedPerWeek}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="completed" name="Completed Tasks" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold">Delayed vs. On-Time Tasks</h3>
          <div className="h-64">
            {metrics.timelinessData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                No task data available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.timelinessData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label
                  >
                    {metrics.timelinessData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold">Literature Papers Read per Week</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={metrics.papersReadPerWeek}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="papers"
                  name="Papers Read / Important"
                  stroke="#8b5cf6"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Experimental Parameter Analytics */}
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
          <span>
            <strong>Experimental Plots:</strong> Charts below plot only your entered laboratory measurements from the Experimental Data module. No simulated or example values are displayed.
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Rate vs Temperature */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-semibold">
              Hydrogen Generation Rate vs. Temperature
            </h3>
            <div className="h-64">
              {metrics.rateVsTemp.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
                  Enter experiments with Temperature (°C) and H₂ Generation Rate to plot this relationship.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 8, right: 16, left: -8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis type="number" dataKey="temperatureC" name="Temperature (°C)" unit="°C" tick={{ fontSize: 11 }} />
                    <YAxis type="number" dataKey="rate" name="H₂ Rate" tick={{ fontSize: 11 }} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter name="Experiments" data={metrics.rateVsTemp} fill="#0284c7" />
                  </ScatterChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Rate vs Catalyst Loading */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-semibold">
              Hydrogen Generation Rate vs. Catalyst Loading (g)
            </h3>
            <div className="h-64">
              {metrics.rateVsLoading.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
                  Enter experiments with Catalyst Mass (g) and H₂ Generation Rate to plot this comparison.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 8, right: 16, left: -8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis type="number" dataKey="loadingG" name="Catalyst Mass (g)" unit="g" tick={{ fontSize: 11 }} />
                    <YAxis type="number" dataKey="rate" name="H₂ Rate" tick={{ fontSize: 11 }} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter name="Experiments" data={metrics.rateVsLoading} fill="#10b981" />
                  </ScatterChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Rate vs Time */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Hydrogen Generation vs. Time</h3>
              {expsWithTimeSeries.length > 0 && (
                <select
                  value={activeTimeExp?.id ?? ''}
                  onChange={(e) => setSelectedExpForTimePlot(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {expsWithTimeSeries.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.experimentId}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="h-64">
              {timeSeriesPlotData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
                  Log time-series measurements inside an experiment to plot H₂ volume and interval rate vs. time.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={timeSeriesPlotData}
                    margin={{ top: 8, right: 12, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="timeMin" name="Time (min)" unit="m" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="volumeMl"
                      name="Cumulative H₂ (mL)"
                      stroke="#0284c7"
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="rateMlPerMin"
                      name="Interval dV/dt (mL/min)"
                      stroke="#f59e0b"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Catalyst Cycle Performance */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-semibold">Catalyst Cycle Performance (Reusability)</h3>
            <div className="h-64">
              {metrics.cyclePerformance.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
                  Enter reusability experiments with Cycle Number and H₂ Generation Rate to visualize activity retention.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={metrics.cyclePerformance}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="cycle" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="rate" name="H₂ Generation Rate" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
