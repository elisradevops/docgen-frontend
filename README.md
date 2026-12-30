# DocGen Frontend

React + Vite single-page application for generating customer-ready specification documents from Azure DevOps ALM data.

## Overview

DocGen connects to an Azure DevOps organization with a Personal Access Token (PAT), lets you compose document requests from live project data, and sends them to the DocGen backend for Word/PDF generation. It ships with ready-made experiences for SRS, STD, STR, SVD and other engineering documents, plus tools for maintaining the document templates stored in object storage.

## Feature Highlights

- Azure DevOps aware sign-in: validates an organization URL + PAT, keeps credentials in secure cookies, and auto-recovers when they expire.
- Document workspace: switch between document types, configure content controls (queries, test plans, trace tables, change logs, STR/SRS layouts), and send the request with one click.
- Template automation: pull templates from shared and project-scoped MinIO buckets, auto-pick sensible defaults, upload/download custom templates, and guard shared templates from accidental deletion.
- Favorites & formatting: store reusable document presets (personal or shared), tweak whitespace trimming, and enable Void List post-processing for Excel exports.
- Historical query analysis: run shared queries at a point in time (`As Of`), compare two dates (`Baseline` vs `Compare To`), save milestone dates as per-project favorites, and generate a Word compare report through the standard backend pipeline.
- Document library: browse project outputs with filtering, highlighting, and quick download links (remember to archive locally—retention is 2 days).
- Developer toolkit: craft new content controls, toggle debug-only document types, and inspect request payloads without touching backend code.
- Modern UI stack: responsive layout built with Material UI + Ant Design on a unified theme, toast notifications, and MobX for observable state.

## Architecture at a Glance

- `src/store/DataStore.jsx` – MobX store orchestrating Azure DevOps calls, MinIO interactions, favorites, templates, and document generation requests.
- `src/store/actions/AzureDevopsRestApi.jsx` – axios wrapper for the DocGen backend's Azure DevOps proxy endpoints (projects, queries, tests, git, pipelines, releases).
- `src/store/data/docManagerApi.jsx` – object storage + document generator helpers (MinIO buckets, favorites CRUD, `sendDocumentToGenerator`).
- `src/components/` – feature-focused React components (document forms, dialogs, selectors, tabs, layout, guides).
- `src/theme/AppThemeProvider.jsx` – shared theme tokens bridging Material UI and Ant Design.
- `src/utils/` – logging (`logger.jsx`), client storage helpers, query validation utilities, smart autocomplete helpers.

_A high-level layout:_

```
src/
  App.jsx
  main.jsx
  components/
    common/      # selectors, guides, shared widgets
    dialogs/     # favorites, template picker, formatting settings
    forms/       # document, templates, developer, documents tabs
    layout/      # action bar, app shell
    tabs/        # top-level tab navigation
  store/
    actions/     # Azure DevOps REST client
    data/        # Doc manager API helpers & options
    DataStore.jsx
    constants.jsx
  theme/
    AppThemeProvider.jsx
    tokens.js
  utils/
    logger.jsx
    storage.jsx
```

## Prerequisites

- **Node.js** 22 (the version of the image).
- **npm** (ships with Node) or compatible package manager.
- **DocGen backend** (`docgen-api-gate`) reachable from the browser; its address is set at runtime (below).
- **Object storage** (MinIO/S3 compatible) buckets expected by the backend: `document-forms`, `templates`, and project buckets for generated artifacts.
- **Azure DevOps PAT** with scopes that cover Projects & Teams, Work Items (read), Test Management, Build (read), Release (read), Git (read). PATs are stored client-side in cookies—treat this environment as trusted.

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run the dev server (defaults to `http://localhost:5173`):
   ```bash
   npm run dev
   ```
3. Start or connect to the DocGen backend (`npm run dev` only serves the SPA).
4. Open the app in a browser, enter your Azure DevOps organization URL (including protocol) and PAT, and complete the login.

### Available Scripts

- `npm run dev` – Vite dev server with hot module replacement.
- `npm run build` – production bundle under `dist/`.
- `npm run preview` – serve the production build locally.
- `npm run lint` – run ESLint over the project.
- `npm test` – run the Vitest suite.

## Backend Configuration

The app reads the backend address from `window.APP_CONFIG.JSON_DOCUMENT_URL` at runtime and fails at start without it, so one image serves every environment.

- **Container:** set `JSON_DOCUMENT_URL`. At start, `src/deployment/env-uri-init.sh` writes `config.js`, adds it to `index.html` and starts nginx.
- **Local development:** serve a `config.js` that defines the same object, or generate one with `src/deployment/inject-config.sh` (`TARGET_DIR` = the folder being served).
- **Azure DevOps extension:** build the VSIX with the builder image (`src/deployment/dockerfile.vsix-builder`, `run-vsix-builder.sh`, `build-extension-from-container.sh`), which takes its files from a running frontend container.

All Azure DevOps calls go through the backend with the headers `X-Ado-Org-Url` and `X-Ado-PAT`.

## Using the App

- **Sign in** – Provide the organization URL and PAT. Successful validation persists them in cookies and records the last org URL in `localStorage` for autofill.
- **Select a project** – Use the project dropdown in the action bar. This drives template scope, documents bucket, and Azure DevOps contexts.
- **Choose a document type** – Tabs are derived from `document-forms` metadata. The UI auto-selects the first available type (SRS/STD/STR/SVD, etc.). Enable "Show debug doc types" from the Developer tab for hidden workflows.
- **Configure content controls** – Each document type renders bespoke selectors:
  - Test content (plans, suites, reporter exports)
  - Work item queries (paragraphs/tables)
  - Traceability matrices and change tables
  - Requirements display behavior:
    - SRS supports `Display Mode` selection (`Hierarchical` or `Categorized`)
    - SysRS is always rendered in `Hierarchical` mode (no display-mode selector)
  - SVD change logs with optional Task-to-parent replacement, where Task work items can be replaced by their immediate Requirement or Change Request parent (other or missing parents are omitted)
  - STR/SRS composite builders with guide drawers
  - Attachments, wiki URLs, and validation helpers
    The footer highlights missing required selections and blocks submission until validation passes.
- **Pick templates** – Templates come from shared and project buckets. The app auto-picks a best guess and remembers your last choice. Use the template dialog to browse, upload, or switch files.
- **Formatting settings** – Open the gear icon to trim whitespace or enable Void List processing (parses `#VL-XX {content}#` patterns and produces Excel + validation reports).
- **Favorites** – Save the current configuration (with template) for yourself or the team. Load or delete favorites from the dialog; shared favorites require confirmation.
- **Send request** – Click "Send Request" to post to `/jsonDocument/create`. A success toast confirms the backend accepted the job. Errors bubble up with toast notifications and console logs.
- **Documents tab** – Lists generated files from the project bucket with search, highlighting, and sort controls. An info banner reminds you about the two-day retention policy.
- **Templates tab** – Download or remove project-specific templates. Shared templates are protected from deletion.
- **Historical Query tab** – Standalone workspace for Azure DevOps historical query exploration:
  - Select a shared query and run `As Of` snapshots
  - Compare `Baseline` and `Compare To` timestamps with compare-status output (`Added`, `Deleted`, `Changed`, `No changes`)
  - Uses `POST /time-machine/as-of` and `POST /time-machine/compare` when available, with compatibility fallback to legacy `/azure/queries/*` historical routes
  - Save milestone dates as favorites scoped to the current Team Project
  - Generate a Word compare report via `/jsonDocument/create` (same WordService flow as other document types)
- **Developer tab** – Assemble custom content controls, switch to debug doc types, and experiment with request payloads without impacting production forms.

## Persistence & Debugging Tips

- Credentials live in cookies `azureDevopsUrl` and `azureDevopsPat`; clear them to sign out. Last-used org URLs and template picks are cached in `localStorage` via namespaced keys (`docgen:*`).
- Logging uses `src/utils/logger.jsx`. Set the level by running in DevTools:
  ```js
  localStorage.setItem('docgen:log-level', 'debug');
  ```
  Reload to apply. Levels fall back to `info` in production builds.
- MobX logging can be enabled through `mobx-log` if needed; see `DataStore.jsx` for configuration hooks.

## Release and Deployment

```bash
npm run build      # static bundle in dist/
```

Today (GitHub Actions, merge to `main`): `release.yml` bumps the version and pushes `elisradevops/docgen-frontend` and `elisradevops/docgen-vsix-builder`. After the move to Azure DevOps Server the pipeline there must do the same and push to the JFrog Docker repository with exact version tags.

Serve the app over HTTPS together with the backend; the sign-in cookies hold the PAT.

## Troubleshooting

- **401 errors** – PAT is invalid or expired. Clear cookies and sign in with a fresh token.
- **Document types missing** – Backend cannot reach the `document-forms` bucket or metadata lacks `tabIndex`. Verify MinIO connectivity and folder contents.
- **Template list empty** – Check `templates` bucket permissions and that the project name aligns with the bucket path sanitizer (lowercase, non-alphanumeric replaced with `-`).
- **Request succeeds but no file appears** – Confirm the project bucket exists or let the frontend create it (requires backend support for `createIfBucketDoesNotExist`).
- **CORS/network errors** – Make sure both DocGen API and MinIO endpoints are reachable from the browser and expose the necessary CORS headers.

## Contributing

- Change state through MobX actions; don't add a second state library.
- Keep business logic out of React components.
- Reuse the theme tokens (`src/theme/tokens.js`), the virtualized lists and `requestQueue.js` (request backpressure to Azure DevOps).
- Add tests with behaviour changes and run `npm test` and `npm run lint` before a pull request.
- For UI changes, check the screen in a browser at the widths you support.

How this service fits the rest of DocGen: `docs/system-overview.md` in `docgen-api-gate`.
