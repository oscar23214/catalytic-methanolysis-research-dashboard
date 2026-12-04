# Catalytic Methanolysis Research Project Management Dashboard

A full-featured scientific research project management web application built for chemical engineering research on:

> **Catalytic Methanolysis for On-Demand Hydrogen Generation Using Biochar-Based Catalysts**

## Key Capabilities

- **Main Research Dashboard**: Project overview, flexible unfinalized decision tracker (Hydrogen-rich material, Biomass feedstock, Catalyst strategy, Transition metals, PI/Lab safety approval), completion KPIs, weekly progress chart, phase completion breakdown, upcoming deadlines, milestones, and automatic activity log.
- **Prepopulated Research Roadmap (Phases 1–10)**: Complete hierarchical breakdown from Literature Review & Gap Analysis through Material Selection, Biochar Synthesis, Catalyst Characterization, Experimental Setup, Data Collection, Optimization & Kinetics, Catalyst Reusability, and Final Documentation.
- **Full Task Manager**: Major phases, unlimited nested subtasks, individual task activities, start/due/actual completion dates, priorities, statuses, completion %, dependencies, estimated vs. actual hours, notes, document links, DOI references, filtering, sorting, and CSV export.
- **Weekly Timeline & Gantt/Calendar Views**: Editable project start date, week-by-week Gantt schedule with week-shifting controls, dependency badges, overdue alerts, and Calendar view.
- **22-Column Literature Review Database**: Searchable, sortable, filterable paper matrix with inline reading statuses (`To Read`, `Reading`, `Read`, `Important`) and CSV import/export.
- **Catalyst Development & Characterization (Phases 4 & 5)**: Feedstock tracking, pyrolysis & functionalization batch logs, formulation comparison, dedicated records for FTIR, SEM, EDX/EDS, BET, XRD, Raman, and XPS, plus Fresh vs. Used catalyst side-by-side comparison.
- **Experimental Data & Time-Series Logger (Phases 7–9)**: Run-level parameter logs, multi-point time-series table (`Time | H2 Volume | Temperature | Pressure | Observations`), CSV import/export, and transparent formula-derived calculations (`Rate = V_H2 / (t × m_cat)`, `Yield = (V_actual / V_theoretical) × 100`) computed strictly from user-entered measurements.
- **Research Journal, Lab Inventory & Milestones**: Categorized research diary, Chemical & Reagent inventory, Equipment inventory, Research references, and editable Milestones.
- **Analytics & Data Backup**: Live Recharts visualizations, Light/Dark theme, IndexedDB persistence with localStorage fallback, full JSON backup/restore (replace or merge), and CSV exports.

## Data Persistence & Cloud Sync

- **Automatic Cloud Persistence (Netlify Functions + Netlify Blobs):** All workspace data syncs automatically to `/api/workspace` stored in **Netlify Blobs** (`consistency: "strong"`), making your research records accessible from any device or browser.
- **Multi-Device Link & Optional Passcode:** Open `https://<your-site>/?ws=<workspaceId>` on any phone, tablet, or computer to access the same workspace, and optionally lock it with a SHA-256 salted passcode.
- **Offline Cache & Backup:** IndexedDB (with `localStorage` fallback) caches your workspace locally for instant startup and offline resilience. Use **Settings & Backup → Download Full JSON Backup** for portable archives.
- Never commit private lab exports, `.backup.json` files, `.netlify/`, or credentials to a public repository.

## Tech Stack

- React 18 + TypeScript + Vite
- Tailwind CSS
- React Router v6 (configured with `netlify.toml` SPA fallback so nested routes never 404 on reload)
- Recharts + Lucide Icons
- Vitest + Testing Library + `fake-indexeddb`

## Local Development

```bash
npm install
npm run dev
npm test
npm run build
```

## Netlify Deployment

Configured via `netlify.toml`:
- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **SPA Redirect:** `/* -> /index.html (200)`
