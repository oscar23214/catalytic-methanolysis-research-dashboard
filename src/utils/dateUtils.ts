export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const date = new Date(`${baseISO}T00:00:00`);
  if (Number.isNaN(date.getTime())) return baseISO;
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function weekToStartEndDates(
  projectStartDate: string,
  startWeek: number,
  endWeek: number
): { startDate: string; dueDate: string } {
  const safeStartWeek = Math.max(1, startWeek);
  const safeEndWeek = Math.max(safeStartWeek, endWeek);
  const startDate = addDaysISO(projectStartDate, (safeStartWeek - 1) * 7);
  const dueDate = addDaysISO(projectStartDate, safeEndWeek * 7 - 1);
  return { startDate, dueDate };
}

export function dateToWeekNumber(projectStartDate: string, targetDate: string): number {
  const start = new Date(`${projectStartDate}T00:00:00`);
  const target = new Date(`${targetDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(target.getTime())) return 1;
  const diffDays = Math.floor((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, Math.floor(diffDays / 7) + 1);
}

export function isTaskOverdue(dueDate: string, status: string, referenceDate = todayISO()): boolean {
  if (!dueDate || status === 'Completed') return false;
  return dueDate < referenceDate;
}

export function isUpcomingDeadline(
  dueDate: string,
  status: string,
  withinDays = 14,
  referenceDate = todayISO()
): boolean {
  if (!dueDate || status === 'Completed') return false;
  const maxDate = addDaysISO(referenceDate, withinDays);
  return dueDate >= referenceDate && dueDate <= maxDate;
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
