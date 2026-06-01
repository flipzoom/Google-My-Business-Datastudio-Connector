# Google Business Profile Stats — Looker Studio Community Connector

A Looker Studio Community Connector that fetches daily performance metrics from the **Google Business Profile Performance API** for a single location. Metrics include impressions from Google Search and Google Maps, as well as user actions such as calls, website clicks, and direction requests.

---

## Quick Add

Use this link to add the connector directly to Looker Studio:

https://lookerstudio.google.com/datasources/create?connectorId=YOUR-DEPLOYMENT-ID

---

## Available Fields

### Dimensions
| Field ID | Name | Description |
|---|---|---|
| `date` | Date | Day of the data point (YYYY-MM-DD) |

### Impressions — Google Search
| Field ID | Name | API Metric |
|---|---|---|
| `search_views_mobile` | Search Views (Mobile) | `BUSINESS_IMPRESSIONS_MOBILE_SEARCH` |
| `search_views_desktop` | Search Views (Desktop) | `BUSINESS_IMPRESSIONS_DESKTOP_SEARCH` |
| `search_views` | Search Views (Total) | Derived: mobile + desktop |

### Impressions — Google Maps
| Field ID | Name | API Metric |
|---|---|---|
| `maps_views_mobile` | Maps Views (Mobile) | `BUSINESS_IMPRESSIONS_MOBILE_MAPS` |
| `maps_views_desktop` | Maps Views (Desktop) | `BUSINESS_IMPRESSIONS_DESKTOP_MAPS` |
| `maps_views` | Maps Views (Total) | Derived: mobile + desktop |

### User Actions
| Field ID | Name | API Metric |
|---|---|---|
| `call_clicks` | Call Clicks | `CALL_CLICKS` |
| `website_clicks` | Website Clicks | `WEBSITE_CLICKS` |
| `direction_requests` | Direction Requests | `BUSINESS_DIRECTION_REQUESTS` |
| `conversations` | Conversations | `BUSINESS_CONVERSATIONS` |
| `bookings` | Bookings | `BUSINESS_BOOKINGS` |
| `food_orders` | Food Orders | `BUSINESS_FOOD_ORDERS` |
| `food_menu_clicks` | Food Menu Clicks | `BUSINESS_FOOD_MENU_CLICKS` |

---

## Prerequisites

- A Google Account with at least one verified **Google Business Profile** location
- Access to **Google Cloud Console** to create a project and enable APIs
- Access to **Google Apps Script** (`script.google.com`)
- (Optional) [clasp](https://github.com/google/clasp) for command-line deployment

---

## Setup

### 1. Create a Google Cloud Project

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Click **Select a project → New Project**
3. Enter a name (e.g., `gbp-looker-connector`) and click **Create**
4. Note the **Project ID** — you will need it in Step 3

### 2. Enable Required APIs

In your new project, navigate to **APIs & Services → Library** and enable the following three APIs:

| API Name | Purpose |
|---|---|
| **My Business Account Management API** | Lists GBP accounts the authenticated user manages |
| **My Business Business Information API** | Lists locations within an account |
| **Business Profile Performance API** | Fetches daily performance metrics |

For each API:
1. Search for it by name in the Library
2. Click on the result
3. Click **Enable**

#### Request API Access (required)

> **Important:** For all three GBP APIs, new Google Cloud projects have a **default quota of 0 requests per day**. Simply enabling the API is not enough — you must explicitly request access from Google, otherwise every API call will fail with a rate limit / quota error.

To request access for each API:

1. In **APIs & Services → Enabled APIs & services**, click on the API name
2. Go to the **Quotas & System Limits** tab
3. If the quota shows `0`, click the **Edit quota** pencil icon and submit a quota increase request

Alternatively, use the dedicated access request forms:

- **My Business Account Management API & My Business Business Information API:**
  Request access at [https://developers.google.com/my-business/content/prereqs](https://developers.google.com/my-business/content/prereqs)
- **Business Profile Performance API:**
  This API is included in the same access request above

Google typically reviews and approves requests within a few days. You will receive a confirmation email. **Until access is granted, all API calls will return a `429 RESOURCE_EXHAUSTED` or `403 PERMISSION_DENIED` error**, even with valid credentials and a correctly configured connector.

### 3. Configure the OAuth Consent Screen

1. Go to **APIs & Services → OAuth consent screen**
2. Choose **External** as the user type, then click **Create**
3. Fill in the required fields:
   - **App name:** e.g., `Google Business Profile Stats`
   - **User support email:** your email address
   - **Developer contact email:** your email address
4. Click **Save and Continue**
5. On the **Scopes** step, click **Add or Remove Scopes** and add:
   - `https://www.googleapis.com/auth/business.manage`
   - `https://www.googleapis.com/auth/userinfo.email`
   - `https://www.googleapis.com/auth/script.external_request`
6. Click **Save and Continue** through the remaining steps
7. On the **Test users** step, add your own Google account as a test user if the app is in **Testing** status

### 4. Create the Apps Script Project

1. Go to [script.google.com](https://script.google.com) and click **New project**
2. In the editor, click the project title (top-left) and rename it, e.g., `GBP Looker Connector`

#### Link to your Google Cloud Project

This step is required for the connector to use your enabled APIs and OAuth consent screen.

1. In the Apps Script editor, click **Project Settings** (gear icon, left sidebar)
2. Scroll down to **Google Cloud Platform (GCP) Project**
3. Click **Change project**
4. Enter your **GCP Project Number** (found in Cloud Console → project overview, not the project ID)
5. Click **Set project**

#### Add the Script Files

**Option A — Manual (copy & paste):**

1. In the Apps Script editor, delete the default `Code.gs` file content
2. For each `.gs` file in this repository, create a corresponding script file:
   - Click **+** next to **Files** and choose **Script**
   - Name it exactly as the file (without the `.gs` extension): `Auth`, `Api`, `Schema`, `Query`, `Util`, `Code`
   - Paste the file content
3. Click the **+** next to **Files**, choose **Script**, name it `appsscript`, switch to the **appsscript.json** view via **Project Settings → Show "appsscript.json" manifest file in editor**, and paste the `appsscript.json` content

**Option B — clasp (recommended for development):**

```bash
# 1. Install clasp globally
npm install -g @google/clasp

# 2. Log in to your Google account (opens a browser window)
clasp login

# 3. Create a new Apps Script project directly from the project folder.
#    This creates the project on script.google.com AND writes .clasp.json
#    automatically — no manual copy-paste of script IDs needed.
clasp create --type standalone --title "GBP Looker Connector"

# 4. Push all source files to Apps Script
clasp push
```

After `clasp create`, a `.clasp.json` file is generated in the project folder with the new `scriptId`. Open the project in the browser to verify:

```bash
clasp open
```

> **Note:** After creating the project, still complete the **Link to your Google Cloud Project** step above in the Apps Script editor — clasp cannot do this automatically.

### 5. Deploy the Connector

There are two deployment modes. Use **Test deployment** during development (instant updates, no versioning), and switch to a **Production deployment** when sharing with others.

#### Option A — Test Deployment (recommended while developing)

A test deployment always runs the latest saved code without creating a version. Changes pushed via `clasp push` or saved in the editor are reflected immediately — no redeployment needed.

1. In the Apps Script editor, click **Deploy → Test deployments**
2. Under **Looker Studio Connector**, copy the shown **Head Deployment ID**
3. Use this ID as your Connector ID in Looker Studio

> Test deployments are **only accessible to you** (the script owner). They are not suitable for sharing with other users.

#### Option B — Production Deployment (for sharing / stable releases)

A production deployment is versioned and can be shared with other Google accounts.

1. In the Apps Script editor, click **Deploy → New deployment**
2. Click the gear icon next to **Select type** and choose **Looker Studio Connector**
3. Enter a description (e.g., `v1.0`) and click **Deploy**
4. Copy the **Deployment ID** from the confirmation dialog — this is your **Connector ID**

> To update an existing production deployment after code changes:
> **Deploy → Manage deployments → Edit (pencil icon) → New version → Deploy**

### 6. Find Your Connector ID

Your Connector ID is the **Deployment ID** from the previous step. Use it to build the quick-add link:

```
https://lookerstudio.google.com/datasources/create?connectorId=YOUR_DEPLOYMENT_ID
```

---

## Using the Connector in Looker Studio

1. Add **Data source**: https://lookerstudio.google.com/datasources/create?connectorId=YOUR_DEPLOYMENT_ID
2. Click the connector and authorise access when prompted
3. **Step 1:** Select the **Google Business Profile Account** that manages your location
4. **Step 2:** Select the specific **Location** to report on
5. Click **Connect**
6. All available fields will appear — click **Create Report** or **Explore**

---

## Project Structure

```
.
├── appsscript.json   — Manifest: OAuth scopes, timezone, runtime version
├── Auth.gs           — getAuthType() entry point; OAuth token helper
├── Code.gs           — Main entry points: getConfig, getSchema, getData, isAdminUser
├── Api.gs            — UrlFetchApp wrappers for the three GBP REST APIs
├── Schema.gs         — Field catalogue (GBP_FIELDS); Looker Studio Fields builder
├── Query.gs          — API response pivot (metric-major → date-major rows)
└── Util.gs           — Date format converters; location name parser; string helpers
```

### How It Works

```
Looker Studio
    │
    ├─ getConfig()  ──► listAccounts_()   ──► Account Management API
    │                   listLocations_()  ──► Business Information API
    │
    ├─ getSchema()  ──► GBP_FIELDS catalogue (no API call)
    │
    └─ getData()    ──► fetchPerformanceTimeSeries_()  ──► Performance API
                        pivotResponseToRows_()
```

1. **`getConfig`** renders a two-step dropdown: first accounts, then locations within the chosen account. Uses `setIsSteppedConfig(true)` only on step 1 so that step 2 finishes the configuration.
2. **`getSchema`** returns the full field catalogue from `GBP_FIELDS` without making any API call.
3. **`getData`** validates config, resolves which API metrics to fetch for the requested fields (including source metrics for derived fields), calls the Performance API, and pivots the metric-major response into date-major rows for Looker Studio.

### Authentication

The connector uses `AuthType.NONE`. Apps Script handles the full Google OAuth 2.0 flow automatically based on the `oauthScopes` declared in `appsscript.json`. No custom credential storage is needed — `ScriptApp.getOAuthToken()` provides a valid Bearer token at request time.

---

## Data Availability

- The Performance API typically has a **4–5 day data lag** — the most recent few days may return no data
- Historical data is available for approximately the **last 18 months**
- Days with zero activity are returned by the API as entries without a `value` field; the connector stores these as `0`

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| "No accounts found" after authorising | Wrong Google account selected | Re-authorise with the account that owns the GBP profile |
| "No locations found" | Account has no verified locations | Verify at least one location in Google Business Profile |
| "Access denied" error | GBP APIs not enabled or wrong GCP project linked | Re-check Steps 2–3 |
| "No data" for all metrics | Location has no activity in the selected date range | Try a longer date range (e.g., last 90 days) |
| Connector shows old fields after schema update | Looker Studio schema cache | Re-connect the data source (not just refresh) |
