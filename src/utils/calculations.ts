import { ExperimentRecord, ResearchTask, TaskStatus } from '../types/research';

export interface DerivedCalculationResult {
  value: number;
  unit: string;
  formula: string;
  inputsSummary: string;
}

/**
 * Computes average hydrogen generation rate ONLY from user-entered measurements:
 * Rate = V_H2 (mL) / (t (min) * m_cat (g))
 * Returns null if any required measurement is missing or <= 0.
 */
export function computeHydrogenGenerationRateFromInputs(
  hydrogenVolumeMl: number | null,
  reactionTimeMin: number | null,
  catalystMassG: number | null
): DerivedCalculationResult | null {
  if (
    hydrogenVolumeMl === null ||
    reactionTimeMin === null ||
    catalystMassG === null ||
    !Number.isFinite(hydrogenVolumeMl) ||
    !Number.isFinite(reactionTimeMin) ||
    !Number.isFinite(catalystMassG) ||
    reactionTimeMin <= 0 ||
    catalystMassG <= 0 ||
    hydrogenVolumeMl < 0
  ) {
    return null;
  }

  const rate = hydrogenVolumeMl / (reactionTimeMin * catalystMassG);
  return {
    value: Number(rate.toFixed(2)),
    unit: 'mL min⁻¹ g⁻¹',
    formula: 'Rate = V_H2 / (t × m_cat)',
    inputsSummary: `V_H2 = ${hydrogenVolumeMl} mL, t = ${reactionTimeMin} min, m_cat = ${catalystMassG} g`,
  };
}

/**
 * Computes hydrogen yield (%) ONLY from user-entered actual and theoretical H2 volumes:
 * Yield (%) = (V_actual / V_theoretical) * 100
 */
export function computeHydrogenYieldFromInputs(
  hydrogenVolumeMl: number | null,
  theoreticalHydrogenMl: number | null
): DerivedCalculationResult | null {
  if (
    hydrogenVolumeMl === null ||
    theoreticalHydrogenMl === null ||
    !Number.isFinite(hydrogenVolumeMl) ||
    !Number.isFinite(theoreticalHydrogenMl) ||
    theoreticalHydrogenMl <= 0 ||
    hydrogenVolumeMl < 0
  ) {
    return null;
  }

  const yieldPct = (hydrogenVolumeMl / theoreticalHydrogenMl) * 100;
  return {
    value: Number(yieldPct.toFixed(2)),
    unit: '%',
    formula: 'Yield (%) = (V_actual / V_theoretical) × 100',
    inputsSummary: `V_actual = ${hydrogenVolumeMl} mL, V_theoretical = ${theoreticalHydrogenMl} mL`,
  };
}

/**
 * Computes instantaneous/interval generation rate across consecutive time-series points:
 * dV/dt = (V_i - V_{i-1}) / (t_i - t_{i-1})
 */
export function computeTimeSeriesRates(
  exp: ExperimentRecord
): Array<{ timeMin: number; cumulativeVolumeMl: number; intervalRateMlPerMin: number | null }> {
  const sorted = [...exp.timeSeries].sort((a, b) => a.timeMin - b.timeMin);
  return sorted.map((pt, idx) => {
    if (idx === 0) {
      const rate =
        pt.timeMin > 0 ? Number((pt.hydrogenVolumeMl / pt.timeMin).toFixed(3)) : null;
      return {
        timeMin: pt.timeMin,
        cumulativeVolumeMl: pt.hydrogenVolumeMl,
        intervalRateMlPerMin: rate,
      };
    }
    const prev = sorted[idx - 1];
    const dt = pt.timeMin - prev.timeMin;
    const dv = pt.hydrogenVolumeMl - prev.hydrogenVolumeMl;
    return {
      timeMin: pt.timeMin,
      cumulativeVolumeMl: pt.hydrogenVolumeMl,
      intervalRateMlPerMin: dt > 0 ? Number((dv / dt).toFixed(3)) : null,
    };
  });
}

export function getChildTasks(tasks: ResearchTask[], parentId: string): ResearchTask[] {
  return tasks
    .filter((t) => t.parentId === parentId)
    .sort((a, b) => a.order - b.order);
}

/**
 * Computes completion percentage for a task. If it has subtasks, returns the average
 * completion of its direct subtasks (so rolling up subtasks updates the phase automatically).
 */
export function getEffectiveCompletion(task: ResearchTask, allTasks: ResearchTask[]): number {
  const children = allTasks.filter((t) => t.parentId === task.id);
  if (children.length === 0) {
    return task.status === 'Completed' ? 100 : task.completionPercentage;
  }
  const sum = children.reduce((acc, child) => acc + getEffectiveCompletion(child, allTasks), 0);
  return Math.round(sum / children.length);
}

export function derivePhaseStatusFromChildren(
  phase: ResearchTask,
  allTasks: ResearchTask[]
): TaskStatus {
  const children = allTasks.filter((t) => t.parentId === phase.id);
  if (children.length === 0) return phase.status;
  if (children.every((c) => c.status === 'Completed')) return 'Completed';
  if (children.some((c) => c.status === 'In Progress' || c.status === 'Under Review' || c.status === 'Completed')) {
    return 'In Progress';
  }
  if (children.every((c) => c.status === 'On Hold')) return 'On Hold';
  return phase.status;
}

export function computeOverallProjectCompletion(tasks: ResearchTask[]): number {
  const leafTasks = tasks.filter((t) => !tasks.some((other) => other.parentId === t.id));
  if (leafTasks.length === 0) return 0;
  const total = leafTasks.reduce(
    (sum, t) => sum + (t.status === 'Completed' ? 100 : t.completionPercentage),
    0
  );
  return Math.round(total / leafTasks.length);
}
