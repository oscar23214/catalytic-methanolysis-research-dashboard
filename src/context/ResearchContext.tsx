import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityLogEntry,
  CatalystBatch,
  CharacterizationRecord,
  ChemicalItem,
  DataVaultItem,
  EquipmentItem,
  ExperimentRecord,
  FeedstockRecord,
  JournalEntry,
  LiteraturePaper,
  MilestoneItem,
  ProjectSettings,
  ReferenceItem,
  ResearchDatabase,
  ResearchTask,
  TaskActivity,
  TaskStatus,
  TimeSeriesPoint,
} from '../types/research';
import {
  loadResearchDatabase,
  resetResearchDatabase,
  saveResearchDatabase,
} from '../storage/indexedDbStore';
import {
  CloudSyncState,
  fetchCloudWorkspace,
  getStoredPasscode,
  getStoredWorkspaceId,
  pushCloudWorkspace,
  setStoredPasscode,
  setStoredWorkspaceId,
} from '../storage/cloudStore';
import { dateToWeekNumber, todayISO } from '../utils/dateUtils';
import { derivePhaseStatusFromChildren, getEffectiveCompletion } from '../utils/calculations';

export function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

interface ResearchContextValue {
  db: ResearchDatabase | null;
  loading: boolean;
  storageEngine: 'IndexedDB' | 'localStorage';
  saveStatus: 'saved' | 'saving' | 'error';

  // Cloud Sync
  workspaceId: string;
  cloudSyncState: CloudSyncState;
  cloudLocked: boolean;
  lastCloudSyncAt: string | null;
  cloudConflictData: ResearchDatabase | null;
  cloudError: string | null;
  pullFromCloud: () => Promise<void>;
  pushToCloud: (force?: boolean) => Promise<boolean>;
  switchWorkspace: (nextWorkspaceId: string, passcode?: string) => Promise<void>;
  unlockWorkspace: (passcode: string) => Promise<boolean>;
  setWorkspacePasscode: (newPasscode: string) => Promise<boolean>;
  clearWorkspacePasscode: () => Promise<boolean>;
  resolveCloudConflict: (choice: 'keep-cloud' | 'overwrite-cloud') => Promise<void>;

  // Settings & Decisions
  updateSettings: (updater: (prev: ProjectSettings) => ProjectSettings, logSummary?: string) => void;
  shiftProjectStartDate: (newStartDate: string, shiftTaskDates: boolean) => void;

  // Tasks & Subtasks
  addTask: (task: Omit<ResearchTask, 'id' | 'createdAt' | 'updatedAt' | 'progressHistory' | 'notesList'>) => ResearchTask;
  updateTask: (taskId: string, patch: Partial<ResearchTask>, historyNote?: string) => void;
  deleteTask: (taskId: string) => void;
  addTaskNote: (taskId: string, content: string) => void;
  addTaskActivity: (taskId: string, activity: Omit<TaskActivity, 'id'>) => void;
  toggleTaskActivity: (taskId: string, activityId: string) => void;
  deleteTaskActivity: (taskId: string, activityId: string) => void;

  // Literature
  addPaper: (paper: Omit<LiteraturePaper, 'id'>) => void;
  updatePaper: (id: string, patch: Partial<LiteraturePaper>) => void;
  deletePaper: (id: string) => void;
  bulkImportPapers: (papers: Array<Omit<LiteraturePaper, 'id'>>) => void;

  // Feedstocks & Catalysts
  addFeedstock: (item: Omit<FeedstockRecord, 'id'>) => void;
  updateFeedstock: (id: string, patch: Partial<FeedstockRecord>) => void;
  deleteFeedstock: (id: string) => void;
  addCatalyst: (item: Omit<CatalystBatch, 'id' | 'createdAt'>) => void;
  updateCatalyst: (id: string, patch: Partial<CatalystBatch>) => void;
  deleteCatalyst: (id: string) => void;

  // Characterization
  addCharacterization: (item: Omit<CharacterizationRecord, 'id'>) => void;
  updateCharacterization: (id: string, patch: Partial<CharacterizationRecord>) => void;
  deleteCharacterization: (id: string) => void;

  // Experiments & Time Series
  addExperiment: (item: Omit<ExperimentRecord, 'id'>) => void;
  updateExperiment: (id: string, patch: Partial<ExperimentRecord>) => void;
  deleteExperiment: (id: string) => void;
  bulkImportExperiments: (items: Array<Omit<ExperimentRecord, 'id'>>) => void;
  addTimeSeriesPoint: (experimentId: string, point: Omit<TimeSeriesPoint, 'id'>) => void;
  updateTimeSeriesPoint: (experimentId: string, pointId: string, patch: Partial<TimeSeriesPoint>) => void;
  deleteTimeSeriesPoint: (experimentId: string, pointId: string) => void;
  replaceTimeSeries: (experimentId: string, points: Array<Omit<TimeSeriesPoint, 'id'>>) => void;

  // Journal
  addJournalEntry: (item: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateJournalEntry: (id: string, patch: Partial<JournalEntry>) => void;
  deleteJournalEntry: (id: string) => void;

  // Inventory & Milestones & References
  addChemical: (item: Omit<ChemicalItem, 'id'>) => void;
  updateChemical: (id: string, patch: Partial<ChemicalItem>) => void;
  deleteChemical: (id: string) => void;
  addEquipment: (item: Omit<EquipmentItem, 'id'>) => void;
  updateEquipment: (id: string, patch: Partial<EquipmentItem>) => void;
  deleteEquipment: (id: string) => void;
  addReference: (item: Omit<ReferenceItem, 'id'>) => void;
  updateReference: (id: string, patch: Partial<ReferenceItem>) => void;
  deleteReference: (id: string) => void;
  addMilestone: (item: Omit<MilestoneItem, 'id'>) => void;
  updateMilestone: (id: string, patch: Partial<MilestoneItem>) => void;
  deleteMilestone: (id: string) => void;

  // Data Vault (Any Data: Images, Tables, Text, Files, Key-Value)
  addVaultItem: (item: Omit<DataVaultItem, 'id' | 'createdAt' | 'updatedAt'>) => DataVaultItem;
  updateVaultItem: (id: string, patch: Partial<DataVaultItem>) => void;
  deleteVaultItem: (id: string) => void;

  // Backup / Restore / Reset
  restoreDatabase: (incoming: ResearchDatabase, mode: 'replace' | 'merge') => void;
  resetToInitialTemplate: () => Promise<void>;
}

const ResearchContext = createContext<ResearchContextValue | null>(null);

function appendActivity(
  logs: ActivityLogEntry[],
  entityType: ActivityLogEntry['entityType'],
  action: string,
  summary: string
): ActivityLogEntry[] {
  const entry: ActivityLogEntry = {
    id: makeId('log'),
    timestamp: new Date().toISOString(),
    entityType,
    action,
    summary,
  };
  return [entry, ...logs].slice(0, 100);
}

function syncParentTaskRollups(tasks: ResearchTask[]): ResearchTask[] {
  const parentIds = new Set(tasks.map((t) => t.parentId).filter(Boolean) as string[]);
  if (parentIds.size === 0) return tasks;

  return tasks.map((task) => {
    if (!parentIds.has(task.id)) return task;
    const effectivePct = getEffectiveCompletion(task, tasks);
    const derivedStatus = derivePhaseStatusFromChildren(task, tasks);
    if (
      effectivePct === task.completionPercentage &&
      derivedStatus === task.status
    ) {
      return task;
    }
    return {
      ...task,
      completionPercentage: effectivePct,
      status: derivedStatus,
      actualCompletionDate:
        derivedStatus === 'Completed'
          ? task.actualCompletionDate || todayISO()
          : task.actualCompletionDate,
    };
  });
}

function hasMeaningfulUserEdits(db: ResearchDatabase): boolean {
  return (
    db.literature.length > 0 ||
    db.experiments.length > 0 ||
    db.catalysts.length > 0 ||
    db.characterizations.length > 0 ||
    db.journal.length > 0 ||
    db.chemicals.length > 0 ||
    db.equipment.length > 0 ||
    db.references.length > 0 ||
    db.activityLog.length > 1 ||
    db.tasks.some((t) => t.status !== 'Not Started' || t.completionPercentage > 0)
  );
}

export const ResearchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<ResearchDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [storageEngine, setStorageEngine] = useState<'IndexedDB' | 'localStorage'>('IndexedDB');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');

  const [workspaceId, setWorkspaceId] = useState<string>(() => getStoredWorkspaceId());
  const [cloudSyncState, setCloudSyncState] = useState<CloudSyncState>('syncing');
  const [cloudLocked, setCloudLocked] = useState(false);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);
  const [cloudConflictData, setCloudConflictData] = useState<ResearchDatabase | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const dbRef = useRef<ResearchDatabase | null>(null);
  const workspaceIdRef = useRef<string>(workspaceId);
  const lastCloudUpdatedRef = useRef<string | null>(null);
  const cloudPushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    dbRef.current = db;
  }, [db]);

  useEffect(() => {
    workspaceIdRef.current = workspaceId;
  }, [workspaceId]);

  const syncWithCloudInternal = useCallback(
    async (
      targetWorkspaceId: string,
      localCandidate: ResearchDatabase,
      passcodeOverride?: string
    ) => {
      const passcode = passcodeOverride ?? getStoredPasscode(targetWorkspaceId);
      setCloudSyncState('syncing');
      setCloudError(null);

      const res = await fetchCloudWorkspace(targetWorkspaceId, passcode);
      if (res.status === 'unavailable') {
        setCloudSyncState('offline');
        return;
      }
      if (res.status === 'locked') {
        setCloudLocked(true);
        setCloudSyncState('locked');
        return;
      }

      if (res.status === 'ok' && res.data) {
        setCloudLocked(res.locked);
        lastCloudUpdatedRef.current = res.updatedAt;
        setLastCloudSyncAt(res.updatedAt);

        const cloudIsNewer =
          !localCandidate.lastUpdated ||
          (res.updatedAt !== null && res.updatedAt >= localCandidate.lastUpdated) ||
          !hasMeaningfulUserEdits(localCandidate);

        if (cloudIsNewer) {
          setDb(res.data);
          await saveResearchDatabase(res.data);
          setCloudSyncState('synced');
          return;
        }

        // Local has newer unsynced edits — push to cloud
        const pushRes = await pushCloudWorkspace(targetWorkspaceId, localCandidate, {
          passcode,
          force: true,
        });
        if (pushRes.ok) {
          lastCloudUpdatedRef.current = pushRes.updatedAt ?? null;
          setLastCloudSyncAt(pushRes.updatedAt ?? new Date().toISOString());
          setCloudSyncState('synced');
        } else {
          setCloudSyncState(pushRes.unavailable ? 'offline' : 'error');
        }
        return;
      }

      // Cloud workspace does not exist yet — seed cloud with current workspace
      const initPush = await pushCloudWorkspace(targetWorkspaceId, localCandidate, {
        passcode,
      });
      if (initPush.ok) {
        setCloudLocked(Boolean(initPush.locked));
        lastCloudUpdatedRef.current = initPush.updatedAt ?? null;
        setLastCloudSyncAt(initPush.updatedAt ?? new Date().toISOString());
        setCloudSyncState('synced');
      } else if (initPush.unavailable) {
        setCloudSyncState('offline');
      } else {
        setCloudSyncState('error');
        setCloudError(initPush.error ?? 'Initial cloud upload failed');
      }
    },
    []
  );

  // Initial load from IndexedDB cache + Cloud sync
  useEffect(() => {
    let active = true;
    loadResearchDatabase().then(async ({ db: loaded, storageEngine: engine }) => {
      if (!active) return;
      setDb(loaded);
      setStorageEngine(engine);
      setLoading(false);

      await syncWithCloudInternal(workspaceIdRef.current, loaded);
    });
    return () => {
      active = false;
    };
  }, [syncWithCloudInternal]);

  // Re-check cloud when window regains focus so changes from other devices appear automatically
  useEffect(() => {
    const onFocus = async () => {
      if (loading || cloudPushTimerRef.current) return;
      const current = dbRef.current;
      if (!current) return;
      const wsId = workspaceIdRef.current;
      const res = await fetchCloudWorkspace(wsId, getStoredPasscode(wsId));
      if (res.status === 'ok' && res.data && res.updatedAt) {
        if (
          !lastCloudUpdatedRef.current ||
          res.updatedAt > lastCloudUpdatedRef.current
        ) {
          lastCloudUpdatedRef.current = res.updatedAt;
          setLastCloudSyncAt(res.updatedAt);
          setDb(res.data);
          await saveResearchDatabase(res.data);
          setCloudSyncState('synced');
        }
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loading]);

  useEffect(() => {
    if (!db) return;
    if (db.settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [db?.settings.theme]);

  const scheduleCloudPush = useCallback((snapshot: ResearchDatabase) => {
    if (cloudPushTimerRef.current) {
      clearTimeout(cloudPushTimerRef.current);
    }
    setCloudSyncState((prev) => (prev === 'locked' ? 'locked' : 'syncing'));
    cloudPushTimerRef.current = setTimeout(async () => {
      cloudPushTimerRef.current = null;
      const wsId = workspaceIdRef.current;
      const passcode = getStoredPasscode(wsId);
      const res = await pushCloudWorkspace(wsId, snapshot, {
        passcode,
        expectedUpdatedAt: lastCloudUpdatedRef.current,
      });

      if (res.ok) {
        lastCloudUpdatedRef.current = res.updatedAt ?? null;
        setLastCloudSyncAt(res.updatedAt ?? new Date().toISOString());
        setCloudConflictData(null);
        setCloudError(null);
        setCloudSyncState('synced');
      } else if (res.locked) {
        setCloudLocked(true);
        setCloudSyncState('locked');
      } else if (res.conflict && res.cloudData) {
        setCloudConflictData(res.cloudData);
        setCloudSyncState('conflict');
        setCloudError('Another device saved newer changes to the cloud.');
      } else if (res.unavailable) {
        setCloudSyncState('offline');
      } else {
        setCloudSyncState('error');
        setCloudError(res.error ?? 'Cloud sync failed');
      }
    }, 500);
  }, []);

  const mutateDb = useCallback(
    (updater: (prev: ResearchDatabase) => ResearchDatabase) => {
      setDb((prev) => {
        if (!prev) return prev;
        const next: ResearchDatabase = {
          ...updater(prev),
          lastUpdated: new Date().toISOString(),
        };
        setSaveStatus('saving');
        saveResearchDatabase(next)
          .then(() => setSaveStatus('saved'))
          .catch(() => setSaveStatus('error'));
        scheduleCloudPush(next);
        return next;
      });
    },
    [scheduleCloudPush]
  );

  const pullFromCloud = useCallback(async () => {
    const wsId = workspaceIdRef.current;
    setCloudSyncState('syncing');
    const res = await fetchCloudWorkspace(wsId, getStoredPasscode(wsId));
    if (res.status === 'ok' && res.data) {
      lastCloudUpdatedRef.current = res.updatedAt;
      setLastCloudSyncAt(res.updatedAt);
      setCloudLocked(res.locked);
      setCloudConflictData(null);
      setCloudError(null);
      setDb(res.data);
      await saveResearchDatabase(res.data);
      setCloudSyncState('synced');
    } else if (res.status === 'locked') {
      setCloudLocked(true);
      setCloudSyncState('locked');
    } else if (res.status === 'unavailable') {
      setCloudSyncState('offline');
    }
  }, []);

  const pushToCloud = useCallback(async (force = false): Promise<boolean> => {
    const current = dbRef.current;
    if (!current) return false;
    const wsId = workspaceIdRef.current;
    setCloudSyncState('syncing');
    const res = await pushCloudWorkspace(wsId, current, {
      passcode: getStoredPasscode(wsId),
      expectedUpdatedAt: force ? null : lastCloudUpdatedRef.current,
      force,
    });
    if (res.ok) {
      lastCloudUpdatedRef.current = res.updatedAt ?? null;
      setLastCloudSyncAt(res.updatedAt ?? new Date().toISOString());
      setCloudConflictData(null);
      setCloudError(null);
      setCloudSyncState('synced');
      return true;
    }
    if (res.locked) {
      setCloudLocked(true);
      setCloudSyncState('locked');
    } else if (res.conflict && res.cloudData) {
      setCloudConflictData(res.cloudData);
      setCloudSyncState('conflict');
    } else if (res.unavailable) {
      setCloudSyncState('offline');
    } else {
      setCloudSyncState('error');
      setCloudError(res.error ?? 'Cloud upload failed');
    }
    return false;
  }, []);

  const switchWorkspace = useCallback(
    async (nextWorkspaceId: string, passcode?: string) => {
      const cleanId = setStoredWorkspaceId(nextWorkspaceId);
      setWorkspaceId(cleanId);
      workspaceIdRef.current = cleanId;
      lastCloudUpdatedRef.current = null;
      if (passcode !== undefined) {
        setStoredPasscode(cleanId, passcode);
      }
      const current = dbRef.current;
      if (!current) return;

      setCloudSyncState('syncing');
      const res = await fetchCloudWorkspace(cleanId, passcode ?? getStoredPasscode(cleanId));
      if (res.status === 'ok' && res.data) {
        lastCloudUpdatedRef.current = res.updatedAt;
        setLastCloudSyncAt(res.updatedAt);
        setCloudLocked(res.locked);
        setDb(res.data);
        await saveResearchDatabase(res.data);
        setCloudSyncState('synced');
      } else if (res.status === 'locked') {
        setCloudLocked(true);
        setCloudSyncState('locked');
      } else if (res.status === 'empty') {
        // Initialize new cloud workspace from current data
        await syncWithCloudInternal(cleanId, current, passcode);
      } else {
        setCloudSyncState('offline');
      }
    },
    [syncWithCloudInternal]
  );

  const unlockWorkspace = useCallback(async (passcode: string): Promise<boolean> => {
    const wsId = workspaceIdRef.current;
    const res = await fetchCloudWorkspace(wsId, passcode);
    if (res.status === 'ok' && res.data) {
      setStoredPasscode(wsId, passcode);
      setCloudLocked(res.locked);
      lastCloudUpdatedRef.current = res.updatedAt;
      setLastCloudSyncAt(res.updatedAt);
      setCloudError(null);
      setDb(res.data);
      await saveResearchDatabase(res.data);
      setCloudSyncState('synced');
      return true;
    }
    setCloudError('Incorrect passcode for this cloud workspace.');
    return false;
  }, []);

  const setWorkspacePasscode = useCallback(async (newPasscode: string): Promise<boolean> => {
    const current = dbRef.current;
    if (!current || !newPasscode.trim()) return false;
    const wsId = workspaceIdRef.current;
    const oldPasscode = getStoredPasscode(wsId);
    const res = await pushCloudWorkspace(wsId, current, {
      passcode: oldPasscode,
      newPasscode: newPasscode.trim(),
      force: true,
    });
    if (res.ok) {
      setStoredPasscode(wsId, newPasscode.trim());
      setCloudLocked(true);
      lastCloudUpdatedRef.current = res.updatedAt ?? null;
      setLastCloudSyncAt(res.updatedAt ?? new Date().toISOString());
      setCloudSyncState('synced');
      return true;
    }
    setCloudError(res.error ?? 'Failed to set passcode');
    return false;
  }, []);

  const clearWorkspacePasscode = useCallback(async (): Promise<boolean> => {
    const current = dbRef.current;
    if (!current) return false;
    const wsId = workspaceIdRef.current;
    const res = await pushCloudWorkspace(wsId, current, {
      passcode: getStoredPasscode(wsId),
      clearPasscode: true,
      force: true,
    });
    if (res.ok) {
      setStoredPasscode(wsId, '');
      setCloudLocked(false);
      lastCloudUpdatedRef.current = res.updatedAt ?? null;
      setLastCloudSyncAt(res.updatedAt ?? new Date().toISOString());
      setCloudSyncState('synced');
      return true;
    }
    setCloudError(res.error ?? 'Failed to clear passcode');
    return false;
  }, []);

  const resolveCloudConflict = useCallback(
    async (choice: 'keep-cloud' | 'overwrite-cloud') => {
      if (choice === 'keep-cloud' && cloudConflictData) {
        setDb(cloudConflictData);
        await saveResearchDatabase(cloudConflictData);
        lastCloudUpdatedRef.current = cloudConflictData.lastUpdated;
        setCloudConflictData(null);
        setCloudError(null);
        setCloudSyncState('synced');
        return;
      }
      if (choice === 'overwrite-cloud') {
        await pushToCloud(true);
      }
    },
    [cloudConflictData, pushToCloud]
  );

  const updateSettings = useCallback(
    (updater: (prev: ProjectSettings) => ProjectSettings, logSummary?: string) => {
      mutateDb((prev) => ({
        ...prev,
        settings: updater(prev.settings),
        activityLog: logSummary
          ? appendActivity(prev.activityLog, 'Settings', 'Updated', logSummary)
          : prev.activityLog,
      }));
    },
    [mutateDb]
  );

  const shiftProjectStartDate = useCallback(
    (newStartDate: string, shiftTaskDates: boolean) => {
      mutateDb((prev) => {
        const oldDate = new Date(`${prev.settings.startDate}T00:00:00`);
        const nextDate = new Date(`${newStartDate}T00:00:00`);
        const diffDays =
          !Number.isNaN(oldDate.getTime()) && !Number.isNaN(nextDate.getTime())
            ? Math.round((nextDate.getTime() - oldDate.getTime()) / (1000 * 60 * 60 * 24))
            : 0;

        const shiftIso = (iso: string) => {
          if (!iso || diffDays === 0) return iso;
          const d = new Date(`${iso}T00:00:00`);
          if (Number.isNaN(d.getTime())) return iso;
          d.setDate(d.getDate() + diffDays);
          return d.toISOString().slice(0, 10);
        };

        const tasks = shiftTaskDates
          ? prev.tasks.map((t) => {
              const s = shiftIso(t.startDate);
              const e = shiftIso(t.dueDate);
              return {
                ...t,
                startDate: s,
                dueDate: e,
                assignedWeek: dateToWeekNumber(newStartDate, s),
                endWeek: dateToWeekNumber(newStartDate, e),
              };
            })
          : prev.tasks.map((t) => ({
              ...t,
              assignedWeek: t.startDate
                ? dateToWeekNumber(newStartDate, t.startDate)
                : t.assignedWeek,
              endWeek: t.dueDate ? dateToWeekNumber(newStartDate, t.dueDate) : t.endWeek,
            }));

        return {
          ...prev,
          settings: { ...prev.settings, startDate: newStartDate },
          tasks,
          activityLog: appendActivity(
            prev.activityLog,
            'Settings',
            'Timeline Updated',
            `Project start date set to ${newStartDate}${shiftTaskDates ? ' (tasks shifted)' : ''}`
          ),
        };
      });
    },
    [mutateDb]
  );

  const addTask = useCallback(
    (input: Omit<ResearchTask, 'id' | 'createdAt' | 'updatedAt' | 'progressHistory' | 'notesList'>) => {
      const nowIso = new Date().toISOString();
      const created: ResearchTask = {
        ...input,
        id: makeId('task'),
        notesList: input.notes
          ? [{ id: makeId('tnote'), createdAt: nowIso, content: input.notes }]
          : [],
        progressHistory: [
          {
            id: makeId('hist'),
            timestamp: nowIso,
            newStatus: input.status,
            newPct: input.completionPercentage,
            note: 'Task created',
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      mutateDb((prev) => ({
        ...prev,
        tasks: syncParentTaskRollups([...prev.tasks, created]),
        activityLog: appendActivity(
          prev.activityLog,
          'Task',
          'Created',
          `Added task "${created.title}"`
        ),
      }));
      return created;
    },
    [mutateDb]
  );

  const updateTask = useCallback(
    (taskId: string, patch: Partial<ResearchTask>, historyNote?: string) => {
      const nowIso = new Date().toISOString();
      mutateDb((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target) return prev;

        const nextStatus: TaskStatus = patch.status ?? target.status;
        let nextPct =
          patch.completionPercentage !== undefined
            ? patch.completionPercentage
            : target.completionPercentage;

        if (patch.status === 'Completed' && patch.completionPercentage === undefined) {
          nextPct = 100;
        }
        const nextActualCompletion =
          patch.actualCompletionDate !== undefined
            ? patch.actualCompletionDate
            : nextStatus === 'Completed' && !target.actualCompletionDate
            ? todayISO()
            : target.actualCompletionDate;

        const statusChanged = nextStatus !== target.status;
        const pctChanged = nextPct !== target.completionPercentage;
        const nextHistory =
          statusChanged || pctChanged || historyNote
            ? [
                {
                  id: makeId('hist'),
                  timestamp: nowIso,
                  previousStatus: target.status,
                  newStatus: nextStatus,
                  previousPct: target.completionPercentage,
                  newPct: nextPct,
                  note:
                    historyNote ||
                    (statusChanged
                      ? `Status changed from ${target.status} to ${nextStatus}`
                      : `Completion updated to ${nextPct}%`),
                },
                ...target.progressHistory,
              ]
            : target.progressHistory;

        const updatedTasks = prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                ...patch,
                status: nextStatus,
                completionPercentage: nextPct,
                actualCompletionDate: nextActualCompletion,
                progressHistory: nextHistory,
                updatedAt: nowIso,
              }
            : t
        );

        return {
          ...prev,
          tasks: syncParentTaskRollups(updatedTasks),
          activityLog: appendActivity(
            prev.activityLog,
            'Task',
            'Updated',
            `Updated "${target.title}" (${nextStatus}, ${nextPct}%)`
          ),
        };
      });
    },
    [mutateDb]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      mutateDb((prev) => {
        const toDelete = new Set<string>([taskId]);
        let added = true;
        while (added) {
          added = false;
          prev.tasks.forEach((t) => {
            if (t.parentId && toDelete.has(t.parentId) && !toDelete.has(t.id)) {
              toDelete.add(t.id);
              added = true;
            }
          });
        }
        const target = prev.tasks.find((t) => t.id === taskId);
        const remaining = prev.tasks
          .filter((t) => !toDelete.has(t.id))
          .map((t) => ({
            ...t,
            dependencies: t.dependencies.filter((dep) => !toDelete.has(dep)),
          }));
        return {
          ...prev,
          tasks: syncParentTaskRollups(remaining),
          activityLog: appendActivity(
            prev.activityLog,
            'Task',
            'Deleted',
            `Deleted "${target?.title ?? taskId}"`
          ),
        };
      });
    },
    [mutateDb]
  );

  const addTaskNote = useCallback(
    (taskId: string, content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const nowIso = new Date().toISOString();
      mutateDb((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                notes: trimmed,
                notesList: [{ id: makeId('tnote'), createdAt: nowIso, content: trimmed }, ...t.notesList],
                updatedAt: nowIso,
              }
            : t
        ),
        activityLog: appendActivity(prev.activityLog, 'Task', 'Note Added', `Added note to task`),
      }));
    },
    [mutateDb]
  );

  const addTaskActivity = useCallback(
    (taskId: string, activity: Omit<TaskActivity, 'id'>) => {
      const nowIso = new Date().toISOString();
      mutateDb((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                activities: [...t.activities, { ...activity, id: makeId('act') }],
                actualHours: t.actualHours + (activity.hoursSpent ?? 0),
                updatedAt: nowIso,
              }
            : t
        ),
        activityLog: appendActivity(
          prev.activityLog,
          'Task',
          'Activity Logged',
          `Logged activity "${activity.title}"`
        ),
      }));
    },
    [mutateDb]
  );

  const toggleTaskActivity = useCallback(
    (taskId: string, activityId: string) => {
      const nowIso = new Date().toISOString();
      mutateDb((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                activities: t.activities.map((a) =>
                  a.id === activityId ? { ...a, completed: !a.completed } : a
                ),
                updatedAt: nowIso,
              }
            : t
        ),
      }));
    },
    [mutateDb]
  );

  const deleteTaskActivity = useCallback(
    (taskId: string, activityId: string) => {
      mutateDb((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                activities: t.activities.filter((a) => a.id !== activityId),
              }
            : t
        ),
      }));
    },
    [mutateDb]
  );

  // Literature CRUD
  const addPaper = useCallback(
    (paper: Omit<LiteraturePaper, 'id'>) => {
      const item: LiteraturePaper = { ...paper, id: makeId('lit') };
      mutateDb((prev) => ({
        ...prev,
        literature: [item, ...prev.literature],
        activityLog: appendActivity(
          prev.activityLog,
          'Literature',
          'Added Paper',
          `Added ${item.paperId}: ${item.title}`
        ),
      }));
    },
    [mutateDb]
  );

  const updatePaper = useCallback(
    (id: string, patch: Partial<LiteraturePaper>) => {
      mutateDb((prev) => ({
        ...prev,
        literature: prev.literature.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        activityLog: appendActivity(prev.activityLog, 'Literature', 'Updated Paper', `Updated literature record`),
      }));
    },
    [mutateDb]
  );

  const deletePaper = useCallback(
    (id: string) => {
      mutateDb((prev) => ({
        ...prev,
        literature: prev.literature.filter((p) => p.id !== id),
        activityLog: appendActivity(prev.activityLog, 'Literature', 'Deleted Paper', `Removed literature record`),
      }));
    },
    [mutateDb]
  );

  const bulkImportPapers = useCallback(
    (papers: Array<Omit<LiteraturePaper, 'id'>>) => {
      const created = papers.map((p) => ({ ...p, id: makeId('lit') }));
      mutateDb((prev) => ({
        ...prev,
        literature: [...created, ...prev.literature],
        activityLog: appendActivity(
          prev.activityLog,
          'Literature',
          'Imported CSV',
          `Imported ${created.length} literature records`
        ),
      }));
    },
    [mutateDb]
  );

  // Feedstock & Catalysts
  const addFeedstock = useCallback(
    (item: Omit<FeedstockRecord, 'id'>) => {
      const created: FeedstockRecord = { ...item, id: makeId('fs') };
      mutateDb((prev) => ({
        ...prev,
        feedstocks: [created, ...prev.feedstocks],
        activityLog: appendActivity(prev.activityLog, 'Catalyst', 'Added Feedstock', `Added ${created.feedstockId}: ${created.name}`),
      }));
    },
    [mutateDb]
  );

  const updateFeedstock = useCallback(
    (id: string, patch: Partial<FeedstockRecord>) => {
      mutateDb((prev) => ({
        ...prev,
        feedstocks: prev.feedstocks.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      }));
    },
    [mutateDb]
  );

  const deleteFeedstock = useCallback(
    (id: string) => {
      mutateDb((prev) => ({
        ...prev,
        feedstocks: prev.feedstocks.filter((f) => f.id !== id),
      }));
    },
    [mutateDb]
  );

  const addCatalyst = useCallback(
    (item: Omit<CatalystBatch, 'id' | 'createdAt'>) => {
      const created: CatalystBatch = {
        ...item,
        id: makeId('cat'),
        createdAt: new Date().toISOString(),
      };
      mutateDb((prev) => ({
        ...prev,
        catalysts: [created, ...prev.catalysts],
        activityLog: appendActivity(
          prev.activityLog,
          'Catalyst',
          'Added Batch',
          `Added catalyst batch ${created.batchId}: ${created.name}`
        ),
      }));
    },
    [mutateDb]
  );

  const updateCatalyst = useCallback(
    (id: string, patch: Partial<CatalystBatch>) => {
      mutateDb((prev) => ({
        ...prev,
        catalysts: prev.catalysts.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        activityLog: appendActivity(prev.activityLog, 'Catalyst', 'Updated Batch', `Updated catalyst batch`),
      }));
    },
    [mutateDb]
  );

  const deleteCatalyst = useCallback(
    (id: string) => {
      mutateDb((prev) => ({
        ...prev,
        catalysts: prev.catalysts.filter((c) => c.id !== id),
        activityLog: appendActivity(prev.activityLog, 'Catalyst', 'Deleted Batch', `Removed catalyst batch`),
      }));
    },
    [mutateDb]
  );

  // Characterization
  const addCharacterization = useCallback(
    (item: Omit<CharacterizationRecord, 'id'>) => {
      const created: CharacterizationRecord = { ...item, id: makeId('char') };
      mutateDb((prev) => ({
        ...prev,
        characterizations: [created, ...prev.characterizations],
        activityLog: appendActivity(
          prev.activityLog,
          'Characterization',
          'Added Record',
          `Logged ${created.technique} for sample ${created.sampleId} (${created.catalystCondition})`
        ),
      }));
    },
    [mutateDb]
  );

  const updateCharacterization = useCallback(
    (id: string, patch: Partial<CharacterizationRecord>) => {
      mutateDb((prev) => ({
        ...prev,
        characterizations: prev.characterizations.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }));
    },
    [mutateDb]
  );

  const deleteCharacterization = useCallback(
    (id: string) => {
      mutateDb((prev) => ({
        ...prev,
        characterizations: prev.characterizations.filter((c) => c.id !== id),
      }));
    },
    [mutateDb]
  );

  // Experiments & Time Series
  const addExperiment = useCallback(
    (item: Omit<ExperimentRecord, 'id'>) => {
      const created: ExperimentRecord = { ...item, id: makeId('exp') };
      mutateDb((prev) => ({
        ...prev,
        experiments: [created, ...prev.experiments],
        activityLog: appendActivity(
          prev.activityLog,
          'Experiment',
          'Added Run',
          `Logged experiment ${created.experimentId} (${created.status})`
        ),
      }));
    },
    [mutateDb]
  );

  const updateExperiment = useCallback(
    (id: string, patch: Partial<ExperimentRecord>) => {
      mutateDb((prev) => ({
        ...prev,
        experiments: prev.experiments.map((e) => (e.id === id ? { ...e, ...patch } : e)),
        activityLog: appendActivity(prev.activityLog, 'Experiment', 'Updated Run', `Updated experiment record`),
      }));
    },
    [mutateDb]
  );

  const deleteExperiment = useCallback(
    (id: string) => {
      mutateDb((prev) => ({
        ...prev,
        experiments: prev.experiments.filter((e) => e.id !== id),
        activityLog: appendActivity(prev.activityLog, 'Experiment', 'Deleted Run', `Removed experiment record`),
      }));
    },
    [mutateDb]
  );

  const bulkImportExperiments = useCallback(
    (items: Array<Omit<ExperimentRecord, 'id'>>) => {
      const created = items.map((item) => ({ ...item, id: makeId('exp') }));
      mutateDb((prev) => ({
        ...prev,
        experiments: [...created, ...prev.experiments],
        activityLog: appendActivity(
          prev.activityLog,
          'Experiment',
          'Imported CSV',
          `Imported ${created.length} experiment records`
        ),
      }));
    },
    [mutateDb]
  );

  const addTimeSeriesPoint = useCallback(
    (experimentId: string, point: Omit<TimeSeriesPoint, 'id'>) => {
      mutateDb((prev) => ({
        ...prev,
        experiments: prev.experiments.map((exp) =>
          exp.id === experimentId
            ? {
                ...exp,
                timeSeries: [...exp.timeSeries, { ...point, id: makeId('ts') }].sort(
                  (a, b) => a.timeMin - b.timeMin
                ),
              }
            : exp
        ),
      }));
    },
    [mutateDb]
  );

  const updateTimeSeriesPoint = useCallback(
    (experimentId: string, pointId: string, patch: Partial<TimeSeriesPoint>) => {
      mutateDb((prev) => ({
        ...prev,
        experiments: prev.experiments.map((exp) =>
          exp.id === experimentId
            ? {
                ...exp,
                timeSeries: exp.timeSeries
                  .map((pt) => (pt.id === pointId ? { ...pt, ...patch } : pt))
                  .sort((a, b) => a.timeMin - b.timeMin),
              }
            : exp
        ),
      }));
    },
    [mutateDb]
  );

  const deleteTimeSeriesPoint = useCallback(
    (experimentId: string, pointId: string) => {
      mutateDb((prev) => ({
        ...prev,
        experiments: prev.experiments.map((exp) =>
          exp.id === experimentId
            ? {
                ...exp,
                timeSeries: exp.timeSeries.filter((pt) => pt.id !== pointId),
              }
            : exp
        ),
      }));
    },
    [mutateDb]
  );

  const replaceTimeSeries = useCallback(
    (experimentId: string, points: Array<Omit<TimeSeriesPoint, 'id'>>) => {
      mutateDb((prev) => ({
        ...prev,
        experiments: prev.experiments.map((exp) =>
          exp.id === experimentId
            ? {
                ...exp,
                timeSeries: points
                  .map((p) => ({ ...p, id: makeId('ts') }))
                  .sort((a, b) => a.timeMin - b.timeMin),
              }
            : exp
        ),
      }));
    },
    [mutateDb]
  );

  // Journal
  const addJournalEntry = useCallback(
    (item: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => {
      const nowIso = new Date().toISOString();
      const created: JournalEntry = {
        ...item,
        id: makeId('jrn'),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      mutateDb((prev) => ({
        ...prev,
        journal: [created, ...prev.journal],
        activityLog: appendActivity(
          prev.activityLog,
          'Journal',
          'Entry Added',
          `Recorded "${created.title}" (${created.category})`
        ),
      }));
    },
    [mutateDb]
  );

  const updateJournalEntry = useCallback(
    (id: string, patch: Partial<JournalEntry>) => {
      const nowIso = new Date().toISOString();
      mutateDb((prev) => ({
        ...prev,
        journal: prev.journal.map((j) =>
          j.id === id ? { ...j, ...patch, updatedAt: nowIso } : j
        ),
      }));
    },
    [mutateDb]
  );

  const deleteJournalEntry = useCallback(
    (id: string) => {
      mutateDb((prev) => ({
        ...prev,
        journal: prev.journal.filter((j) => j.id !== id),
      }));
    },
    [mutateDb]
  );

  // Inventory & Milestones & References
  const addChemical = useCallback(
    (item: Omit<ChemicalItem, 'id'>) => {
      const created: ChemicalItem = { ...item, id: makeId('chem') };
      mutateDb((prev) => ({
        ...prev,
        chemicals: [created, ...prev.chemicals],
        activityLog: appendActivity(
          prev.activityLog,
          'Inventory',
          'Added Chemical',
          `Added chemical ${created.name}`
        ),
      }));
    },
    [mutateDb]
  );

  const updateChemical = useCallback(
    (id: string, patch: Partial<ChemicalItem>) => {
      mutateDb((prev) => ({
        ...prev,
        chemicals: prev.chemicals.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }));
    },
    [mutateDb]
  );

  const deleteChemical = useCallback(
    (id: string) => {
      mutateDb((prev) => ({
        ...prev,
        chemicals: prev.chemicals.filter((c) => c.id !== id),
      }));
    },
    [mutateDb]
  );

  const addEquipment = useCallback(
    (item: Omit<EquipmentItem, 'id'>) => {
      const created: EquipmentItem = { ...item, id: makeId('eq') };
      mutateDb((prev) => ({
        ...prev,
        equipment: [created, ...prev.equipment],
        activityLog: appendActivity(
          prev.activityLog,
          'Inventory',
          'Added Equipment',
          `Added equipment ${created.name}`
        ),
      }));
    },
    [mutateDb]
  );

  const updateEquipment = useCallback(
    (id: string, patch: Partial<EquipmentItem>) => {
      mutateDb((prev) => ({
        ...prev,
        equipment: prev.equipment.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));
    },
    [mutateDb]
  );

  const deleteEquipment = useCallback(
    (id: string) => {
      mutateDb((prev) => ({
        ...prev,
        equipment: prev.equipment.filter((e) => e.id !== id),
      }));
    },
    [mutateDb]
  );

  const addReference = useCallback(
    (item: Omit<ReferenceItem, 'id'>) => {
      const created: ReferenceItem = { ...item, id: makeId('ref') };
      mutateDb((prev) => ({
        ...prev,
        references: [created, ...prev.references],
        activityLog: appendActivity(
          prev.activityLog,
          'Inventory',
          'Added Reference',
          `Added reference "${created.title}"`
        ),
      }));
    },
    [mutateDb]
  );

  const updateReference = useCallback(
    (id: string, patch: Partial<ReferenceItem>) => {
      mutateDb((prev) => ({
        ...prev,
        references: prev.references.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      }));
    },
    [mutateDb]
  );

  const deleteReference = useCallback(
    (id: string) => {
      mutateDb((prev) => ({
        ...prev,
        references: prev.references.filter((r) => r.id !== id),
      }));
    },
    [mutateDb]
  );

  const addMilestone = useCallback(
    (item: Omit<MilestoneItem, 'id'>) => {
      const created: MilestoneItem = { ...item, id: makeId('ms') };
      mutateDb((prev) => ({
        ...prev,
        milestones: [...prev.milestones, created],
        activityLog: appendActivity(
          prev.activityLog,
          'Milestone',
          'Added',
          `Added milestone "${created.title}"`
        ),
      }));
    },
    [mutateDb]
  );

  const updateMilestone = useCallback(
    (id: string, patch: Partial<MilestoneItem>) => {
      mutateDb((prev) => ({
        ...prev,
        milestones: prev.milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        activityLog: appendActivity(prev.activityLog, 'Milestone', 'Updated', `Updated milestone status`),
      }));
    },
    [mutateDb]
  );

  const deleteMilestone = useCallback(
    (id: string) => {
      mutateDb((prev) => ({
        ...prev,
        milestones: prev.milestones.filter((m) => m.id !== id),
      }));
    },
    [mutateDb]
  );

  // Data Vault CRUD
  const addVaultItem = useCallback(
    (item: Omit<DataVaultItem, 'id' | 'createdAt' | 'updatedAt'>) => {
      const nowIso = new Date().toISOString();
      const created: DataVaultItem = {
        ...item,
        id: makeId('vault'),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      mutateDb((prev) => ({
        ...prev,
        vaultItems: [created, ...(prev.vaultItems ?? [])],
        activityLog: appendActivity(
          prev.activityLog,
          'Vault',
          'Added Item',
          `Stored ${created.type} item "${created.title}" in Data Vault`
        ),
      }));
      return created;
    },
    [mutateDb]
  );

  const updateVaultItem = useCallback(
    (id: string, patch: Partial<DataVaultItem>) => {
      const nowIso = new Date().toISOString();
      mutateDb((prev) => ({
        ...prev,
        vaultItems: (prev.vaultItems ?? []).map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt: nowIso } : item
        ),
      }));
    },
    [mutateDb]
  );

  const deleteVaultItem = useCallback(
    (id: string) => {
      mutateDb((prev) => {
        const target = (prev.vaultItems ?? []).find((v) => v.id === id);
        return {
          ...prev,
          vaultItems: (prev.vaultItems ?? []).filter((v) => v.id !== id),
          activityLog: appendActivity(
            prev.activityLog,
            'Vault',
            'Removed Item',
            `Removed "${target?.title ?? id}" from Data Vault`
          ),
        };
      });
    },
    [mutateDb]
  );

  const restoreDatabase = useCallback(
    (incoming: ResearchDatabase, mode: 'replace' | 'merge') => {
      if (mode === 'replace') {
        const next: ResearchDatabase = {
          ...incoming,
          lastUpdated: new Date().toISOString(),
        };
        setDb(next);
        setSaveStatus('saving');
        saveResearchDatabase(next)
          .then(() => setSaveStatus('saved'))
          .catch(() => setSaveStatus('error'));
        scheduleCloudPush(next);
        return;
      }

      mutateDb((prev) => {
        const mergeById = <T extends { id: string }>(existing: T[], added: T[]): T[] => {
          const map = new Map<string, T>();
          existing.forEach((item) => map.set(item.id, item));
          added.forEach((item) => map.set(item.id, item));
          return Array.from(map.values());
        };
        return {
          ...prev,
          tasks: syncParentTaskRollups(mergeById(prev.tasks, incoming.tasks)),
          literature: mergeById(prev.literature, incoming.literature),
          feedstocks: mergeById(prev.feedstocks ?? [], incoming.feedstocks ?? []),
          catalysts: mergeById(prev.catalysts, incoming.catalysts),
          characterizations: mergeById(prev.characterizations, incoming.characterizations),
          experiments: mergeById(prev.experiments, incoming.experiments),
          journal: mergeById(prev.journal, incoming.journal),
          chemicals: mergeById(prev.chemicals, incoming.chemicals),
          equipment: mergeById(prev.equipment, incoming.equipment),
          references: mergeById(prev.references, incoming.references),
          milestones: mergeById(prev.milestones, incoming.milestones),
          vaultItems: mergeById(prev.vaultItems ?? [], incoming.vaultItems ?? []),
          activityLog: appendActivity(
            prev.activityLog,
            'Settings',
            'Backup Merged',
            `Merged backup from ${incoming.lastUpdated}`
          ),
        };
      });
    },
    [mutateDb, scheduleCloudPush]
  );

  const resetToInitialTemplate = useCallback(async () => {
    const fresh = await resetResearchDatabase();
    setDb(fresh);
    setSaveStatus('saved');
    scheduleCloudPush(fresh);
  }, [scheduleCloudPush]);

  return (
    <ResearchContext.Provider
      value={{
        db,
        loading,
        storageEngine,
        saveStatus,
        workspaceId,
        cloudSyncState,
        cloudLocked,
        lastCloudSyncAt,
        cloudConflictData,
        cloudError,
        pullFromCloud,
        pushToCloud,
        switchWorkspace,
        unlockWorkspace,
        setWorkspacePasscode,
        clearWorkspacePasscode,
        resolveCloudConflict,
        updateSettings,
        shiftProjectStartDate,
        addTask,
        updateTask,
        deleteTask,
        addTaskNote,
        addTaskActivity,
        toggleTaskActivity,
        deleteTaskActivity,
        addPaper,
        updatePaper,
        deletePaper,
        bulkImportPapers,
        addFeedstock,
        updateFeedstock,
        deleteFeedstock,
        addCatalyst,
        updateCatalyst,
        deleteCatalyst,
        addCharacterization,
        updateCharacterization,
        deleteCharacterization,
        addExperiment,
        updateExperiment,
        deleteExperiment,
        bulkImportExperiments,
        addTimeSeriesPoint,
        updateTimeSeriesPoint,
        deleteTimeSeriesPoint,
        replaceTimeSeries,
        addJournalEntry,
        updateJournalEntry,
        deleteJournalEntry,
        addChemical,
        updateChemical,
        deleteChemical,
        addEquipment,
        updateEquipment,
        deleteEquipment,
        addReference,
        updateReference,
        deleteReference,
        addMilestone,
        updateMilestone,
        deleteMilestone,
        addVaultItem,
        updateVaultItem,
        deleteVaultItem,
        restoreDatabase,
        resetToInitialTemplate,
      }}
    >
      {children}
    </ResearchContext.Provider>
  );
};

export function useResearch(): ResearchContextValue {
  const ctx = useContext(ResearchContext);
  if (!ctx) {
    throw new Error('useResearch must be used inside ResearchProvider');
  }
  return ctx;
}
