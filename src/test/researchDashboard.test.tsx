import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createInitialDatabase } from '../data/initialSeed';
import {
  loadResearchDatabase,
  saveResearchDatabase,
  validateImportedDatabase,
} from '../storage/indexedDbStore';
import {
  fetchCloudWorkspace,
  getStoredWorkspaceId,
  pushCloudWorkspace,
  setStoredWorkspaceId,
  uploadCloudFile,
} from '../storage/cloudStore';
import {
  computeHydrogenGenerationRateFromInputs,
  computeHydrogenYieldFromInputs,
  computeOverallProjectCompletion,
  computeTimeSeriesRates,
  getEffectiveCompletion,
} from '../utils/calculations';
import { csvToObjects, toCsv } from '../utils/csvUtils';
import App from '../App';

describe('Catalytic Methanolysis Research Dashboard Core Logic', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('seeds all 10 research phases, subtasks, 9 milestones, and zero fabricated experiments', () => {
    const db = createInitialDatabase();
    const majorPhases = db.tasks.filter((t) => t.parentId === null);
    expect(majorPhases).toHaveLength(10);
    expect(db.milestones).toHaveLength(9);
    expect(db.experiments).toHaveLength(0);
    expect(db.literature).toHaveLength(0);
    expect(db.settings.decisions.hydrogenRichMaterial.status).toBe('Undecided');
    expect(db.settings.decisions.biomassFeedstock.status).toBe('Undecided');
    expect(db.settings.decisions.catalystArchitecture.status).toBe('Undecided');

    const phase4Subtasks = db.tasks.filter((t) => t.parentId === 'phase-4');
    expect(phase4Subtasks.length).toBe(12);

    const phase8Subtasks = db.tasks.filter((t) => t.parentId === 'phase-8');
    expect(phase8Subtasks.length).toBe(14);
  });

  it('persists and reloads updated research records in IndexedDB', async () => {
    const { db } = await loadResearchDatabase();
    db.tasks[1].status = 'Completed';
    db.tasks[1].completionPercentage = 100;
    db.literature.push({
      id: 'lit-test-1',
      paperId: 'LIT-001',
      title: 'Sulfonated Biochar for NaBH4 Methanolysis',
      authors: 'A. Researcher, B. Scientist',
      publicationYear: '2025',
      journal: 'Int. J. Hydrogen Energy',
      doiOrUrl: '10.1016/example',
      researchCategory: 'Sulfonated Biochar',
      biomassUsed: 'Pinewood',
      hydrogenRichMaterial: 'NaBH4',
      catalystType: 'Sulfonated Biochar',
      preparationMethod: 'Pyrolysis 600C',
      modificationMethod: 'H2SO4 sulfonation',
      characterizationTechniques: 'FTIR, BET, SEM',
      experimentalConditions: '25 C, methanol',
      hydrogenGenerationRate: '1250 mL min-1 g-1',
      activationEnergy: '28.4 kJ/mol',
      reusabilityCycles: '5 cycles',
      keyFindings: 'High stability',
      researchLimitations: 'Tested only on one feedstock',
      researchGap: 'Compare metal-free vs transition-metal loaded',
      notes: 'Baseline reference',
      readingStatus: 'Read',
      dateAdded: '2026-12-04',
      dateRead: '2026-12-04',
    });

    await saveResearchDatabase(db);

    const reloaded = await loadResearchDatabase();
    expect(reloaded.storageEngine).toBe('IndexedDB');
    expect(reloaded.db.literature).toHaveLength(1);
    expect(reloaded.db.literature[0].paperId).toBe('LIT-001');
    expect(reloaded.db.tasks[1].status).toBe('Completed');
  });

  it('computes derived experimental quantities only from valid entered measurements', () => {
    expect(computeHydrogenGenerationRateFromInputs(null, 10, 0.05)).toBeNull();
    expect(computeHydrogenGenerationRateFromInputs(100, 0, 0.05)).toBeNull();

    const rate = computeHydrogenGenerationRateFromInputs(120, 10, 0.05);
    expect(rate).not.toBeNull();
    expect(rate?.value).toBe(240);
    expect(rate?.formula).toBe('Rate = V_H2 / (t × m_cat)');

    const yieldRes = computeHydrogenYieldFromInputs(90, 100);
    expect(yieldRes?.value).toBe(90);

    const intervalRates = computeTimeSeriesRates({
      id: 'e1',
      experimentId: 'EXP-001',
      date: '2026-12-04',
      catalystBatchId: 'CAT-001',
      feedstockId: 'FS-001',
      hydrogenRichMaterial: 'NaBH4',
      catalystLoading: '50 mg',
      catalystMassG: 0.05,
      reactantConcentration: '1 wt%',
      methanolRatio: '1:10',
      temperatureC: 30,
      reactionTimeMin: 6,
      stirringSpeedRpm: '500',
      initialConditions: 'Ambient',
      hydrogenVolumeMl: 60,
      hydrogenGenerationRate: 200,
      hydrogenGenerationRateUnit: 'mL min⁻¹ g⁻¹',
      hydrogenYieldPct: null,
      theoreticalHydrogenMl: null,
      cycleNumber: 1,
      status: 'Completed',
      observations: '',
      deviations: '',
      fileLinks: [],
      timeSeries: [
        { id: 't1', timeMin: 2, hydrogenVolumeMl: 20, temperatureC: 30, pressureBar: 1, observations: '' },
        { id: 't2', timeMin: 6, hydrogenVolumeMl: 60, temperatureC: 30, pressureBar: 1, observations: '' },
      ],
    });
    expect(intervalRates[0].intervalRateMlPerMin).toBe(10);
    expect(intervalRates[1].intervalRateMlPerMin).toBe(10);
  });

  it('rolls up phase completion and overall project completion accurately', () => {
    const db = createInitialDatabase();
    const phase1Subs = db.tasks.filter((t) => t.parentId === 'phase-1');
    phase1Subs.forEach((sub) => {
      sub.status = 'Completed';
      sub.completionPercentage = 100;
    });
    const phase1 = db.tasks.find((t) => t.id === 'phase-1')!;
    expect(getEffectiveCompletion(phase1, db.tasks)).toBe(100);
    expect(computeOverallProjectCompletion(db.tasks)).toBeGreaterThan(0);
  });

  it('handles RFC-4180 CSV serialization/parsing with commas & quotes and validates JSON backups', () => {
    const rows = [
      {
        paperId: 'LIT-001',
        title: 'Biochar, Catalysts, and "Clean" H2',
        notes: 'Line 1',
      },
    ];
    const csv = toCsv(rows, [
      { key: 'paperId', header: 'Paper ID' },
      { key: 'title', header: 'Title' },
      { key: 'notes', header: 'My Notes' },
    ]);
    const parsed = csvToObjects(csv);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]['Paper ID']).toBe('LIT-001');
    expect(parsed[0]['Title']).toBe('Biochar, Catalysts, and "Clean" H2');

    const db = createInitialDatabase();
    expect(validateImportedDatabase(db)).toBe(true);
    expect(validateImportedDatabase({ broken: true })).toBe(false);
  });

  it('renders the main research dashboard UI cleanly and supports Quick Add Task CRUD', async () => {
    render(<App />);
    await waitFor(() => {
      expect(
        screen.getAllByText(/Catalytic Methanolysis for On-Demand Hydrogen Generation/i).length
      ).toBeGreaterThan(0);
    });
    expect(screen.getByText(/Overall Completion/i)).toBeTruthy();
    expect(screen.getByText(/Major Research Milestones/i)).toBeTruthy();

    // Open Quick Add Task modal and create a new task
    const quickAddBtns = screen.getAllByRole('button', { name: /Quick Add Task/i });
    fireEvent.click(quickAddBtns[0]);
    const titleInput = screen.getByPlaceholderText(/Evaluate sulfonated rice-husk/i);
    fireEvent.change(titleInput, { target: { value: 'Verify gas burette calibration' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Task/i }));

    // Navigate to Task Manager and verify the created task appears
    fireEvent.click(screen.getByRole('link', { name: /Task Manager/i }));
    await waitFor(() => {
      expect(screen.getByText(/Verify gas burette calibration/i)).toBeTruthy();
    });
  });

  it('sanitizes workspace IDs and handles cloud sync fetch/push responses', async () => {
    const clean = setStoredWorkspaceId('lab-team_2026!');
    expect(clean).toBe('lab-team_2026');
    expect(getStoredWorkspaceId()).toBe('lab-team_2026');

    const db = createInitialDatabase();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/workspace')) {
        return new Response(
          JSON.stringify({
            exists: true,
            workspaceId: 'lab-team_2026',
            locked: false,
            updatedAt: '2026-12-04T18:50:00.000Z',
            data: db,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('Not found', { status: 404 });
    });

    const fetched = await fetchCloudWorkspace('lab-team_2026');
    expect(fetched.status).toBe('ok');
    expect(fetched.data?.tasks.length).toBe(db.tasks.length);

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ok: true, updatedAt: '2026-12-04T18:51:00.000Z', locked: true }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );
    const pushed = await pushCloudWorkspace('lab-team_2026', db, { newPasscode: '1234' });
    expect(pushed.ok).toBe(true);
    expect(pushed.locked).toBe(true);

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          key: 'abc-sem.png',
          fileName: 'sem.png',
          mimeType: 'image/png',
          sizeBytes: 120,
          url: '/api/files?workspaceId=lab-team_2026&key=abc-sem.png',
        }),
        { status: 201, headers: { 'content-type': 'application/json' } }
      )
    );
    const dummyFile = new File(['pngdata'], 'sem.png', { type: 'image/png' });
    const uploaded = await uploadCloudFile('lab-team_2026', dummyFile);
    expect(uploaded.ok).toBe(true);
    expect(uploaded.url).toContain('/api/files');

    fetchSpy.mockRestore();
  });

  it('supports creating custom tables and text items inside Data Vault', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getAllByRole('link', { name: /Data Vault/i }).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('link', { name: /Data Vault/i }));
    await waitFor(() => {
      expect(screen.getByText(/Research Data Vault/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /\+ Custom Table/i }));
    const titleInput = screen.getByPlaceholderText(/SEM Image of Sulfonated Biochar/i);
    fireEvent.change(titleInput, { target: { value: 'Catalyst Screening Matrix' } });
    fireEvent.click(screen.getByRole('button', { name: /Store in Data Vault/i }));

    await waitFor(() => {
      expect(screen.getByText(/Catalyst Screening Matrix/i)).toBeTruthy();
    });
  });
});
