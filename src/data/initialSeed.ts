import {
  MilestoneItem,
  PriorityLevel,
  ResearchDatabase,
  ResearchTask,
} from '../types/research';
import { todayISO, weekToStartEndDates } from '../utils/dateUtils';

interface PhaseSeedSpec {
  phaseNumber: number;
  title: string;
  description: string;
  startWeek: number;
  endWeek: number;
  priority: PriorityLevel;
  subtasks: string[];
  notes?: string;
}

const PHASE_SPECS: PhaseSeedSpec[] = [
  {
    phaseNumber: 1,
    title: 'Phase 1 – Research Foundation and Literature Review',
    description:
      'Build fundamental understanding of catalytic methanolysis, hydrogen-rich carriers, biomass-derived biochar catalysts, characterization methods, and reaction kinetics.',
    startWeek: 1,
    endWeek: 3,
    priority: 'High',
    subtasks: [
      'Understand the fundamentals of methanolysis',
      'Study hydrogen generation from sodium borohydride methanolysis',
      'Study alternative hydrogen-rich materials',
      'Review biochar-based catalysts',
      'Study metal-free carbon catalysts',
      'Study sulfonated biochar catalysts',
      'Study transition-metal-loaded biochar catalysts',
      'Review biomass-derived carbon preparation',
      'Study catalyst characterization techniques',
      'Study reaction kinetics and activation energy',
      'Identify limitations in existing literature',
      'Prepare a literature review document',
    ],
  },
  {
    phaseNumber: 2,
    title: 'Phase 2 – Literature Database and Research Gap',
    description:
      'Compile structured comparative literature entries in the Literature Database and pinpoint concrete scientific gaps.',
    startWeek: 2,
    endWeek: 4,
    priority: 'High',
    subtasks: [
      'Collect relevant research papers',
      'Record paper title, authors, year, journal, and DOI',
      'Record biomass feedstock',
      'Record catalyst preparation method',
      'Record catalyst modification',
      'Record hydrogen-rich material',
      'Record experimental conditions',
      'Record hydrogen generation rate',
      'Record activation energy',
      'Record catalyst reusability',
      'Record key findings',
      'Identify limitations and research gaps',
      'Compare different research papers',
    ],
  },
  {
    phaseNumber: 3,
    title: 'Phase 3 – Research Planning and Material Selection',
    description:
      'Align with the Principal Investigator (PI), select candidate hydrogen-rich materials, biomass feedstock, catalyst strategy, and complete safety/risk approvals.',
    startWeek: 4,
    endWeek: 5,
    priority: 'Critical',
    subtasks: [
      'Discuss project direction with the PI',
      'Finalize hydrogen-rich material',
      'Select biomass feedstock',
      'Decide whether biochar will be raw, activated, functionalized, or metal-loaded',
      'Identify possible transition metals, if applicable',
      'Identify chemicals and reagents',
      'Prepare a preliminary experimental methodology',
      'Prepare a list of required laboratory equipment',
      'Complete safety and risk assessment',
      'Finalize the experimental plan',
    ],
  },
  {
    phaseNumber: 4,
    title: 'Phase 4 – Biochar Preparation and Catalyst Development',
    description:
      'Collect and pre-treat selected biomass, perform pyrolysis under controlled conditions, apply activation/functionalization/metal loading, and log catalyst batches.',
    startWeek: 5,
    endWeek: 7,
    priority: 'High',
    subtasks: [
      'Biomass collection',
      'Biomass washing and drying',
      'Biomass size reduction',
      'Biochar preparation through pyrolysis',
      'Record pyrolysis conditions',
      'Record biochar yield',
      'Biochar washing and post-treatment',
      'Catalyst activation or functionalization',
      'Metal loading, if applicable',
      'Catalyst drying and storage',
      'Record preparation batches',
      'Compare different catalyst formulations',
    ],
  },
  {
    phaseNumber: 5,
    title: 'Phase 5 – Catalyst Characterization',
    description:
      'Characterize fresh and used catalysts using spectroscopic, microscopic, textural, and crystallographic techniques.',
    startWeek: 7,
    endWeek: 9,
    priority: 'High',
    subtasks: [
      'FTIR analysis (functional groups & surface chemistry)',
      'SEM imaging (surface morphology & porosity)',
      'EDX/EDS elemental mapping & composition',
      'BET surface area and pore analysis',
      'XRD structural and phase characterization',
      'Raman spectroscopy (graphitization & defect density)',
      'XPS surface chemical state analysis, if available',
      'Compare fresh versus used catalyst characterization records',
    ],
  },
  {
    phaseNumber: 6,
    title: 'Phase 6 – Experimental Setup and Preliminary Experiments',
    description:
      'Design, validate, and calibrate the methanolysis reactor and gas measurement system following PI and laboratory safety approval.',
    startWeek: 8,
    endWeek: 10,
    priority: 'Critical',
    notes:
      'Safety Note: Do not adopt unverified operating conditions or unsafe reactor designs. All experimental procedures and hardware setups require PI approval and laboratory safety sign-off before operation.',
    subtasks: [
      'Design the experimental setup',
      'Identify suitable reactor materials',
      'Plan temperature control',
      'Plan agitation and mixing',
      'Select a suitable gas collection system',
      'Establish gas measurement and calibration procedures',
      'Verify gas composition where possible',
      'Perform blank experiments',
      'Perform control experiments',
      'Perform preliminary catalytic experiments',
      'Record observations and troubleshooting notes',
    ],
  },
  {
    phaseNumber: 7,
    title: 'Phase 7 – Experimental Data Collection',
    description:
      'Systematically execute methanolysis runs and log reaction parameters, cumulative hydrogen volume, time-series measurements, and deviations.',
    startWeek: 10,
    endWeek: 12,
    priority: 'Critical',
    subtasks: [
      'Configure experiment IDs and batch traceability',
      'Verify reactant concentration, catalyst loading, and methanol-to-material ratios',
      'Execute baseline catalytic methanolysis runs and record time-series H2 data',
      'Log reaction temperature, stirring speed, and initial conditions for each run',
      'Record experimental observations and deviations from planned conditions',
      'Link raw instrument/gas-collection data files to each experiment record',
    ],
  },
  {
    phaseNumber: 8,
    title: 'Phase 8 – Optimization and Reaction Kinetics',
    description:
      'Optimize operating variables, evaluate reaction order and kinetic rate models, perform Arrhenius analysis, and determine activation energy.',
    startWeek: 12,
    endWeek: 14,
    priority: 'High',
    subtasks: [
      'Catalyst composition optimization',
      'Catalyst loading optimization',
      'Reactant concentration optimization',
      'Methanol-to-material ratio optimization',
      'Temperature optimization',
      'Reaction time optimization',
      'Hydrogen generation rate calculation',
      'Hydrogen yield calculation',
      'Kinetic model development',
      'Reaction order evaluation',
      'Arrhenius analysis',
      'Activation energy calculation',
      'Statistical analysis',
      'RSM or other optimization methods, if applicable',
    ],
  },
  {
    phaseNumber: 9,
    title: 'Phase 9 – Catalyst Stability and Reusability',
    description:
      'Evaluate catalyst recovery, regeneration, multi-cycle hydrogen generation retention, and post-reaction deactivation mechanisms.',
    startWeek: 14,
    endWeek: 15,
    priority: 'High',
    subtasks: [
      'Catalyst recovery',
      'Catalyst washing and regeneration, if applicable',
      'Repeated catalytic cycles',
      'Hydrogen generation rate comparison',
      'Activity retention calculation',
      'Fresh versus used catalyst characterization',
      'Catalyst deactivation analysis',
    ],
  },
  {
    phaseNumber: 10,
    title: 'Phase 10 – Research Analysis and Documentation',
    description:
      'Synthesize all experimental datasets, benchmark against literature, prepare interim and final reports, and organize supporting references.',
    startWeek: 15,
    endWeek: 16,
    priority: 'Critical',
    subtasks: [
      'Organize all experimental data',
      'Generate graphs and tables',
      'Compare experimental findings with literature',
      'Interpret results',
      'Identify limitations',
      'Prepare research progress presentations',
      'Prepare interim report',
      'Prepare final research report',
      'Organize references and supporting information',
    ],
  },
];

export function buildInitialTasks(projectStartDate: string): ResearchTask[] {
  const nowIso = new Date().toISOString();
  const tasks: ResearchTask[] = [];
  let previousPhaseId: string | null = null;

  PHASE_SPECS.forEach((spec, pIdx) => {
    const phaseId = `phase-${spec.phaseNumber}`;
    const { startDate, dueDate } = weekToStartEndDates(
      projectStartDate,
      spec.startWeek,
      spec.endWeek
    );

    tasks.push({
      id: phaseId,
      parentId: null,
      phaseNumber: spec.phaseNumber,
      title: spec.title,
      description: spec.description,
      assignedWeek: spec.startWeek,
      endWeek: spec.endWeek,
      startDate,
      dueDate,
      actualCompletionDate: '',
      priority: spec.priority,
      status: 'Not Started',
      completionPercentage: 0,
      dependencies: previousPhaseId ? [previousPhaseId] : [],
      estimatedHours: spec.subtasks.length * 4,
      actualHours: 0,
      notes: spec.notes ?? '',
      notesList: spec.notes
        ? [{ id: `${phaseId}-note-1`, createdAt: nowIso, content: spec.notes }]
        : [],
      activities: [],
      attachments: [],
      references: [],
      progressHistory: [
        {
          id: `${phaseId}-hist-1`,
          timestamp: nowIso,
          newStatus: 'Not Started',
          newPct: 0,
          note: 'Initialized in research roadmap',
        },
      ],
      order: pIdx + 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    const totalSub = spec.subtasks.length;
    const weekSpan = Math.max(1, spec.endWeek - spec.startWeek + 1);

    spec.subtasks.forEach((subTitle, sIdx) => {
      const subId = `phase-${spec.phaseNumber}-sub-${sIdx + 1}`;
      const subWeek =
        spec.startWeek + Math.min(weekSpan - 1, Math.floor((sIdx / totalSub) * weekSpan));
      const subDates = weekToStartEndDates(projectStartDate, subWeek, subWeek);

      tasks.push({
        id: subId,
        parentId: phaseId,
        phaseNumber: spec.phaseNumber,
        title: subTitle,
        description: `Subtask under ${spec.title}. Update scope, parameters, and references as research decisions are finalized.`,
        assignedWeek: subWeek,
        endWeek: subWeek,
        startDate: subDates.startDate,
        dueDate: subDates.dueDate,
        actualCompletionDate: '',
        priority: spec.priority,
        status: 'Not Started',
        completionPercentage: 0,
        dependencies: sIdx > 0 ? [`phase-${spec.phaseNumber}-sub-${sIdx}`] : [],
        estimatedHours: 4,
        actualHours: 0,
        notes: '',
        notesList: [],
        activities: [],
        attachments: [],
        references: [],
        progressHistory: [],
        order: sIdx + 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    });

    previousPhaseId = phaseId;
  });

  return tasks;
}

export function buildInitialMilestones(projectStartDate: string): MilestoneItem[] {
  const specs: Array<{ title: string; phaseNumber: number; week: number }> = [
    { title: 'Literature review completed', phaseNumber: 1, week: 3 },
    { title: 'Research gap identified', phaseNumber: 2, week: 4 },
    { title: 'Materials finalized', phaseNumber: 3, week: 5 },
    { title: 'Experimental setup validated', phaseNumber: 6, week: 9 },
    { title: 'Preliminary experiments completed', phaseNumber: 6, week: 10 },
    { title: 'Catalyst characterization completed', phaseNumber: 5, week: 9 },
    { title: 'Optimization completed', phaseNumber: 8, week: 13 },
    { title: 'Kinetic analysis completed', phaseNumber: 8, week: 14 },
    { title: 'Final report completed', phaseNumber: 10, week: 16 },
  ];

  return specs.map((item, idx) => ({
    id: `milestone-${idx + 1}`,
    title: item.title,
    phaseNumber: item.phaseNumber,
    targetDate: weekToStartEndDates(projectStartDate, item.week, item.week).dueDate,
    completedDate: '',
    completed: false,
    notes: '',
  }));
}

export function createInitialDatabase(): ResearchDatabase {
  const startDate = todayISO();
  const nowIso = new Date().toISOString();

  return {
    schemaVersion: 1,
    lastUpdated: nowIso,
    settings: {
      title: 'Catalytic Methanolysis for On-Demand Hydrogen Generation Using Biochar-Based Catalysts',
      objective:
        'Investigate catalytic methanolysis as an efficient approach for on-demand hydrogen generation, exploring biomass-derived biochar catalysts (including raw, activated, functionalized, or transition-metal-loaded biochar), kinetics, and reusability.',
      startDate,
      piName: 'TBD (Principal Investigator)',
      researcherName: 'Researcher',
      theme: 'light',
      decisions: {
        hydrogenRichMaterial: {
          value: 'Not Finalized (Evaluating NaBH4 and alternatives)',
          status: 'Undecided',
          candidates: ['Sodium Borohydride (NaBH4)', 'Ammonia Borane (NH3BH3)'],
          rationale: 'Pending Phase 1–3 literature comparison and PI discussion.',
          updatedAt: nowIso,
        },
        biomassFeedstock: {
          value: 'Not Finalized',
          status: 'Undecided',
          candidates: [],
          rationale: 'To be selected based on availability, carbon content, and literature benchmark.',
          updatedAt: nowIso,
        },
        catalystArchitecture: {
          value: 'Not Finalized (Raw / Activated / Functionalized / Metal-Loaded)',
          status: 'Undecided',
          candidates: [
            'Metal-free carbon / biochar',
            'Sulfonated biochar',
            'Transition-metal-loaded biochar',
          ],
          rationale: 'Will be finalized in Phase 3 after reviewing literature gaps.',
          updatedAt: nowIso,
        },
        transitionMetals: {
          value: 'Not Finalized (If applicable)',
          status: 'Undecided',
          candidates: [],
          rationale: 'Evaluate whether metal-free functionalized or transition-metal-loaded biochar performs better.',
          updatedAt: nowIso,
        },
        safetyApprovalStatus: 'Pending PI Review',
      },
    },
    tasks: buildInitialTasks(startDate),
    literature: [],
    feedstocks: [],
    catalysts: [],
    characterizations: [],
    experiments: [],
    journal: [],
    chemicals: [],
    equipment: [],
    references: [],
    milestones: buildInitialMilestones(startDate),
    vaultItems: [],
    activityLog: [
      {
        id: 'log-init-1',
        timestamp: nowIso,
        entityType: 'Settings',
        action: 'Initialized',
        summary: 'Research project workspace initialized with Phases 1–10 and 9 core milestones.',
      },
    ],
  };
}
