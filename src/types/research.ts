export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type TaskStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Under Review'
  | 'Completed'
  | 'On Hold';

export type DecisionStatus = 'Undecided' | 'Shortlisted' | 'Finalized';

export interface ResearchDecision {
  value: string;
  status: DecisionStatus;
  candidates: string[];
  rationale: string;
  updatedAt: string;
}

export interface ProjectSettings {
  title: string;
  objective: string;
  startDate: string; // YYYY-MM-DD
  piName: string;
  researcherName: string;
  theme: 'light' | 'dark';
  decisions: {
    hydrogenRichMaterial: ResearchDecision;
    biomassFeedstock: ResearchDecision;
    catalystArchitecture: ResearchDecision;
    transitionMetals: ResearchDecision;
    safetyApprovalStatus: 'Pending PI Review' | 'In Progress' | 'Approved';
  };
}

export interface AttachmentLink {
  id: string;
  label: string;
  url: string;
  kind?: string;
}

export interface TaskActivity {
  id: string;
  title: string;
  completed: boolean;
  date: string;
  hoursSpent?: number;
  notes?: string;
}

export interface TaskNote {
  id: string;
  createdAt: string;
  content: string;
}

export interface ProgressHistoryEntry {
  id: string;
  timestamp: string;
  previousStatus?: TaskStatus;
  newStatus?: TaskStatus;
  previousPct?: number;
  newPct?: number;
  note: string;
}

export interface ResearchTask {
  id: string;
  parentId: string | null; // null = Major Task / Research Phase
  phaseNumber: number;
  title: string;
  description: string;
  assignedWeek: number;
  endWeek: number;
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  actualCompletionDate: string; // YYYY-MM-DD or ''
  priority: PriorityLevel;
  status: TaskStatus;
  completionPercentage: number; // 0-100
  dependencies: string[]; // task IDs
  estimatedHours: number;
  actualHours: number;
  notes: string;
  notesList: TaskNote[];
  activities: TaskActivity[];
  attachments: AttachmentLink[];
  references: AttachmentLink[]; // DOIs and references
  progressHistory: ProgressHistoryEntry[];
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type ReadingStatus = 'To Read' | 'Reading' | 'Read' | 'Important';

export interface LiteraturePaper {
  id: string;
  paperId: string;
  title: string;
  authors: string;
  publicationYear: string;
  journal: string;
  doiOrUrl: string;
  researchCategory: string;
  biomassUsed: string;
  hydrogenRichMaterial: string;
  catalystType: string;
  preparationMethod: string;
  modificationMethod: string;
  characterizationTechniques: string;
  experimentalConditions: string;
  hydrogenGenerationRate: string;
  activationEnergy: string;
  reusabilityCycles: string;
  keyFindings: string;
  researchLimitations: string;
  researchGap: string;
  notes: string;
  readingStatus: ReadingStatus;
  dateAdded: string;
  dateRead: string;
}

export interface FeedstockRecord {
  id: string;
  feedstockId: string;
  name: string;
  source: string;
  collectionDate: string;
  moisturePct: string;
  notes: string;
}

export interface CatalystBatch {
  id: string;
  batchId: string;
  name: string;
  feedstockId: string;
  biomassFeedstock: string;
  washingAndDrying: string;
  sizeReduction: string;
  pyrolysisTempC: string;
  heatingRateCPerMin: string;
  residenceTimeMin: string;
  pyrolysisAtmosphere: string;
  biocharYieldPct: string;
  postTreatment: string;
  activationOrFunctionalization: string;
  metalLoading: string;
  dryingAndStorage: string;
  status: 'Planned' | 'Synthesized' | 'Characterized' | 'Tested' | 'Archived';
  notes: string;
  createdAt: string;
}

export type CharacterizationTechnique =
  | 'FTIR'
  | 'SEM'
  | 'EDX/EDS'
  | 'BET'
  | 'XRD'
  | 'Raman'
  | 'XPS'
  | 'Other';

export type CatalystCondition = 'Fresh' | 'Used' | 'Control' | 'Raw Biochar';

export interface CharacterizationRecord {
  id: string;
  recordId: string;
  technique: CharacterizationTechnique;
  sampleId: string;
  catalystBatchId: string;
  catalystCondition: CatalystCondition;
  date: string;
  instrument: string;
  operatingConditions: string;
  fileLinks: AttachmentLink[];
  observations: string;
  interpretation: string;
  keyMetricLabel?: string;
  keyMetricValue?: string;
}

export interface TimeSeriesPoint {
  id: string;
  timeMin: number;
  hydrogenVolumeMl: number;
  temperatureC: number | null;
  pressureBar: number | null;
  observations: string;
}

export interface ExperimentRecord {
  id: string;
  experimentId: string;
  date: string;
  catalystBatchId: string;
  feedstockId: string;
  hydrogenRichMaterial: string;
  catalystLoading: string;
  catalystMassG: number | null;
  reactantConcentration: string;
  methanolRatio: string;
  temperatureC: number | null;
  reactionTimeMin: number | null;
  stirringSpeedRpm: string;
  initialConditions: string;
  hydrogenVolumeMl: number | null;
  hydrogenGenerationRate: number | null; // user-entered or derived with explicit formula
  hydrogenGenerationRateUnit: string;
  hydrogenYieldPct: number | null;
  theoreticalHydrogenMl: number | null;
  cycleNumber: number | null;
  status: 'Planned' | 'Completed' | 'Aborted';
  observations: string;
  deviations: string;
  fileLinks: AttachmentLink[];
  timeSeries: TimeSeriesPoint[];
}

export type JournalCategory =
  | 'Daily Activity'
  | 'Paper Insights'
  | 'PI Discussion'
  | 'Experimental Observation'
  | 'Problem Encountered'
  | 'Idea / Hypothesis'
  | 'Decision Made'
  | 'Future Work';

export interface JournalEntry {
  id: string;
  date: string;
  title: string;
  category: JournalCategory;
  notes: string;
  relatedTaskId: string;
  relatedExperimentId: string;
  relatedPaperId: string;
  createdAt: string;
  updatedAt: string;
}

export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Ordered';

export interface ChemicalItem {
  id: string;
  name: string;
  formula: string;
  casNumber: string;
  supplier: string;
  quantity: number;
  unit: string;
  purity: string;
  storageRequirements: string;
  safetyInfo: string;
  stockStatus: StockStatus;
  notes: string;
}

export type EquipmentAvailability = 'Available' | 'In Use' | 'Maintenance' | 'Unavailable';
export type CalibrationStatus = 'Calibrated' | 'Due Soon' | 'Overdue' | 'N/A';

export interface EquipmentItem {
  id: string;
  name: string;
  availability: EquipmentAvailability;
  location: string;
  calibrationStatus: CalibrationStatus;
  lastCalibrated: string;
  bookingNotes: string;
}

export interface ReferenceItem {
  id: string;
  title: string;
  type: 'DOI Link' | 'Article URL' | 'Book' | 'Review Paper' | 'Safety Standard' | 'Other';
  authorsOrSource: string;
  year: string;
  urlOrDoi: string;
  tags: string;
  notes: string;
}

export interface MilestoneItem {
  id: string;
  title: string;
  phaseNumber: number;
  targetDate: string;
  completedDate: string;
  completed: boolean;
  notes: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  entityType:
    | 'Task'
    | 'Literature'
    | 'Experiment'
    | 'Catalyst'
    | 'Characterization'
    | 'Journal'
    | 'Inventory'
    | 'Milestone'
    | 'Vault'
    | 'Settings';
  action: string;
  summary: string;
}

export type VaultItemType = 'image' | 'table' | 'text' | 'file' | 'keyvalue';

export interface VaultTableData {
  columns: string[];
  rows: string[][];
}

export interface VaultKeyValuePair {
  id: string;
  key: string;
  value: string;
  unit?: string;
}

export interface VaultFileMeta {
  key: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  cloudUrl?: string;
  localDataUrl?: string;
}

export interface DataVaultItem {
  id: string;
  title: string;
  type: VaultItemType;
  category: string;
  tags: string[];
  description: string;
  textContent?: string;
  tableData?: VaultTableData;
  keyValues?: VaultKeyValuePair[];
  fileMeta?: VaultFileMeta;
  relatedTaskId?: string;
  relatedExperimentId?: string;
  relatedCatalystId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchDatabase {
  schemaVersion: number;
  lastUpdated: string;
  settings: ProjectSettings;
  tasks: ResearchTask[];
  literature: LiteraturePaper[];
  feedstocks: FeedstockRecord[];
  catalysts: CatalystBatch[];
  characterizations: CharacterizationRecord[];
  experiments: ExperimentRecord[];
  journal: JournalEntry[];
  chemicals: ChemicalItem[];
  equipment: EquipmentItem[];
  references: ReferenceItem[];
  milestones: MilestoneItem[];
  vaultItems?: DataVaultItem[];
  activityLog: ActivityLogEntry[];
}
