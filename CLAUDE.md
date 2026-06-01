# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Deployment

This is a **Google Apps Script** project deployed as a Looker Studio Community Connector. There is no local build or test runner — all code runs in the Apps Script V8 runtime on Google's servers.

```bash
# Push all source files to Apps Script
clasp push

# Open the project in the Apps Script editor (browser)
clasp open
```

`.claspignore` controls what gets pushed: only `*.gs` and `appsscript.json` are included. Files in `.vscode/` and `.clasp.json` are excluded from git (`.gitignore`).

After pushing, a new connector version must be deployed in the Apps Script editor: **Deploy → Manage deployments → Edit → New version → Deploy**.

For development/testing a head deployment is sufficient: **Deploy → Test deployments** (reflects every `clasp push` immediately, no redeployment needed).

## Architecture

The connector implements the five Looker Studio entry points (`getAuthType`, `getConfig`, `getSchema`, `getData`, `isAdminUser`) across multiple files. Each file has a single responsibility:

- **`Auth.gs`** — Declares `AuthType.NONE`; provides `getAuthHeaders_()` using `ScriptApp.getOAuthToken()`. No credentials are stored.
- **`Code.gs`** — Entry points only. `getConfig` renders a two-step account → location dropdown using `setIsSteppedConfig(true)` **only on step 1** (when `params.accountName` is absent). Step 2 sets `setIsSteppedConfig(false)` so the form finishes.
- **`Api.gs`** — All `UrlFetchApp` calls. Three APIs: Account Management, Business Information, and the Performance API. The Performance API response has a two-level nesting: `multiDailyMetricTimeSeries[i].dailyMetricTimeSeries[j]` — the outer array groups by sub-entity (location), the inner array holds per-metric data.
- **`Schema.gs`** — Single source of truth: `GBP_FIELDS` array. Each entry has `id`, `name`, `kind` (`metric`/`dimension`), optional `apiMetric` (the API enum string), and optional `derived: true` for computed fields. `getSchemaFields()` and `getFieldById_()` are built from this array.
- **`Query.gs`** — `resolveApiMetrics_()` maps requested Looker field IDs to API metric enums (expanding derived fields to their source metrics). `pivotResponseToRows_()` pivots metric-major API data into date-major Looker rows.
- **`Util.gs`** — Date conversion between Looker's `YYYYMMDD` / `YYYY-MM-DD` formats and the API's `{year, month, day}` objects. `parseLocationName_()` strips the `accounts/{id}/` prefix so only `locations/{id}` is sent to the Performance API.

## Key Invariants

**Derived fields** (`maps_views`, `search_views`) have no `apiMetric`. `resolveApiMetrics_()` must explicitly expand them to their two source metrics, and `pivotResponseToRows_()` must sum them. Adding a new derived field requires updating both functions and `GBP_FIELDS`.

**Location name format:** The Business Information API returns `accounts/{accountId}/locations/{locationId}`. The Performance API only accepts `locations/{locationId}`. `parseLocationName_()` in `Util.gs` handles the strip.

**Date format:** Looker Studio sends dates as either `YYYYMMDD` or `YYYY-MM-DD`. `lookerDateToApiDate_()` normalises both via `.replace(/-/g, '')` before slicing.

**OAuth scopes** are declared in `appsscript.json` — adding a new API requires adding its scope there and re-authorising.
