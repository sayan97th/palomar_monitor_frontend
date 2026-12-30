# Palomar Monitor: deploying to ServiceNow

React 19 + TypeScript dashboard (UI Page) built with the **ServiceNow SDK (`now-sdk` 4.15)**. The instance forwards every data call to the **Python + Django REST API** on AWS.

| Item | Value |
|---|---|
| Instance | `https://dev520494.service-now.com` |
| Scope | `x_2352902_palmon` |
| Scope ID | `5e27290240654ad184985b1711aa042d` |
| App name | Palomar Monitor |
| Dashboard URL | `https://dev520494.service-now.com/x_2352902_palmon_dashboard.do` |
| Privacy policy URL | `https://dev520494.service-now.com/x_2352902_palmon_privacy.do` |
| Backend API | `https://api.palomar-monitor.97dev.com` |
| Project folder | `/mnt/linux-storage/projects/97thfloor/ServiceNow/palomar_monitor/palomar_monitor_frontend` |

```
Browser ──► ServiceNow instance (UI Page + proxy) ──► Django REST API on AWS ──► MySQL
```

This guide covers the frontend only. Deploy the backend first, following `DEPLOYMENT.md` in the `palomar_monitor_backend` project.

> ⚠️ **The default backend is production.** A new installation points to `https://api.palomar-monitor.97dev.com`, even on a development instance. The backend holds a single brand and configuration, so every instance connected to it reads and changes the same data. For testing, use a separate backend (step 6).

---

## 1. Requirements

- **Node.js 20.19 or later in the 20 branch, or 22.12 or later** (tested with Node 25), and npm.
- An instance user with the `admin` role.
- The instance must be **awake**: developer instances (PDIs) go to sleep after several days without use. Wake it up at https://developer.servicenow.com.
- The backend must be running at a public HTTPS address. The instance cannot reach `localhost`.
- One of the keys in `SERVICENOW_API_KEYS`, from the backend's `.env.production`.

```bash
node -v
npm -v
curl https://api.palomar-monitor.97dev.com/api/health   # {"ok": true, "environment": "production"}
```

## 2. Install dependencies

Run this the first time, and again whenever `package-lock.json` changes:

```bash
cd /mnt/linux-storage/projects/97thfloor/ServiceNow/palomar_monitor/palomar_monitor_frontend
npm ci
```

You do not need `.env.local` to deploy. It is only for local development.

## 3. Register the instance credentials (first time only)

The SDK stores credentials encrypted on your machine. **Never put them in the code or in this repository.**

```bash
npx now-sdk auth --add https://dev520494.service-now.com --type basic --alias dev
```

The command prompts for the **username** and **password**. If you already added `dev` for another project, such as Palomar Scanner, skip this step: credentials are shared between projects.

Useful commands:

```bash
npx now-sdk auth --list          # list saved credentials
npx now-sdk auth --use dev       # make "dev" the default credential
npx now-sdk auth --delete dev    # delete the credential
```

## 4. Build

```bash
npm run build     # same as: npx now-sdk build
```

It should end with `Build completed successfully`. The build type-checks the TypeScript, bundles React with Rollup ([now.prebuild.mjs](now.prebuild.mjs)) into `dist/static/`, and writes the app records to `dist/app/`.

> ⚠️ If `npm run dev` is running, stop it (Ctrl+C) before building: it also writes to `dist/static/`.

## 5. Deploy to the instance

```bash
npm run deploy -- --auth dev      # same as: npx now-sdk install --auth dev
```

Always include `--auth`, so the app is not installed on the wrong instance. Add `--open-browser` to open the app record when it finishes.

> ⚠️ **Do not use `--reinstall` for a normal update.** It uninstalls the app first, so anything that exists only on the instance is lost, including the backend key.

## 6. Connect the backend (first time on each instance)

Signed in as `admin`, open **Palomar Monitor → Backend Settings** and set these properties:

| Property | Value |
|---|---|
| `x_2352902_palmon.backend.base_url` | `https://api.palomar-monitor.97dev.com`, or your test backend. No trailing `/` and no `/api`. |
| `x_2352902_palmon.backend.api_key` | One of the keys in `SERVICENOW_API_KEYS` on that backend. Empty until you set it. |
| `x_2352902_palmon.backend.api_key_header` | `X-API-Key` (keep the default) |
| `x_2352902_palmon.backend.timeout_ms` | `30000` (keep the default) |

**Never write the key in the code**, not even in [backend.now.ts](src/fluent/properties/backend.now.ts). The properties are private, so later deployments should keep the values set on the instance.

If the backend server restricts inbound traffic, allow the instance's outbound IP addresses.

## 7. Give people access (first time on each instance)

Assign these roles to users or groups:

| Role | What it allows |
|---|---|
| `x_2352902_palmon.user` | Open the dashboard and work on recommendations. |
| `x_2352902_palmon.admin` | Everything above, plus the setup wizard and **Scan Settings**. |

Users with the instance `admin` role already have full access.

### Public access (no ServiceNow login)

Anyone with the dashboard URL can see a read-only version: scores, active keywords, citations, competitors and recommendations of the current brand. Editing, **Scan Settings**, assignees and suggested keywords still need a session and a role.

1. Deploy the backend first. It must include `/api/public/dashboard`.
2. On the instance, as `admin`, open `sys_public.list` and check that there is an active record with **Page** = `x_2352902_palmon_dashboard`. Create it if it is missing. This is what lets the page open without a login.
3. Set `backend.base_url` and `backend.api_key` as in step 6. Visitors use the same properties: the instance reads them, never the browser.

To close public access, deactivate that `sys_public` record **and** the `public_dashboard` resource of the **Palomar Monitor Proxy** Scripted REST API. Closing only the page leaves the data URL open.

## 8. Check that it works

1. Open **https://dev520494.service-now.com/x_2352902_palmon_dashboard.do** while signed in, or go to **Palomar Monitor → Dashboard**.
2. If the backend has no brand configured yet, an administrator sees the setup wizard, starting with **Your Brand**. Otherwise you should see:
   - Header with the 97th Floor ribbon and the Palomar Monitor logo.
   - **Overview**, **AI Visibility**, **Keywords** and **Recommendations** tabs, plus **Scan Settings** for administrators.
   - No red error message under the header.
3. Sign in as a user who only has `x_2352902_palmon.user`. The dashboard should load without the **Scan Settings** tab.
4. Open the dashboard in a private window, without signing in. It should show the data with no login prompt and no edit buttons.
5. After an update, open **Backend Settings** and confirm the properties kept their values.

> On the production backend, a scan spends real DataForSEO and Anthropic credit. You do not need to run one to check the deployment.

---

## Quick reference (later deployments)

If the backend also changed, deploy it first.

```bash
cd /mnt/linux-storage/projects/97thfloor/ServiceNow/palomar_monitor/palomar_monitor_frontend
npm ci
npm run build
npm run deploy -- --auth dev
```

Then reload the dashboard with **Ctrl+Shift+R**.

## Deploying to another instance

Use the same code and scope with a different credential:

```bash
npx now-sdk auth --add https://YOUR_INSTANCE.service-now.com --type basic --alias production
npm run build
npm run deploy -- --auth production
```

Then repeat steps 6, 7 and 8 on that instance.

## Local development (optional)

| Command | What it does |
|---|---|
| `npm run dev:local` | Runs the dashboard at http://localhost:5173 against a local backend, without an instance. See [README.md](README.md#run-locally) for the setup. |
| `npm run dev` | Rebuilds on save and uses the default credential to talk to the instance. |

---

## Troubleshooting

### Building and deploying

| Symptom | Cause / fix |
|---|---|
| `401 Unauthorized` when deploying | Wrong credential, or the password changed. Run `npx now-sdk auth --delete dev` and add it again. |
| The install hangs or times out | The developer instance is asleep. Wake it up at developer.servicenow.com. |
| `Scope '...' is already taken by another application` | Another app on the instance uses `x_2352902_palmon`. Check which one before going on. Changing the scope here is a last resort: it is also written in the code under `src/` and in `vite.config.mts`. |
| TypeScript error during the build | Read the message. To check only the client: `npx tsc --noEmit -p src/client/tsconfig.json --jsx react-jsx`. |
| Warning `Record ... is defined 2 times` | Files from `npm run dev` were left in `dist/`. Stop it, run `npx now-sdk clean` and build again. |
| The page still shows the old version | Browser cache: reload with Ctrl+Shift+R. |

### Using the dashboard

To see the status code, open the browser's developer tools, go to **Network** and look for the calls to `palomar_proxy/request`.

| Symptom | Cause / fix |
|---|---|
| `401`, "could not authenticate with its backend" | The session expired (reload the page), or `backend.api_key` does not match any key in `SERVICENOW_API_KEYS`. |
| "The dashboard data isn't available right now" in a private window | Look at the call to `palomar_proxy/public`. `404`: the backend does not have the public endpoint yet. `401` with "backend API key": wrong `backend.api_key`. `502` / `503`: see below. |
| `403`, "You don't have access to Palomar Monitor's data" | The user has no Palomar Monitor role (step 7). |
| `400` on every call | The API domain is missing from `DJANGO_ALLOWED_HOSTS` on the backend. |
| `502` | The instance cannot reach the backend. Check `backend.base_url`, the firewall and the HTTPS certificate. |
| `503` with a message about the backend URL | `backend.base_url` is empty (step 6). |
| `500` | Error in the backend. Check its logs on the server. |

On the instance, search for `[Palomar Monitor]` in **System Logs** to see connection errors.

## Project structure

```
now.config.json                       # scope, scopeId and app name
now.prebuild.mjs                      # React bundle with Rollup (runs during the build)
now.dev.mjs                           # watch mode for `npm run dev`
vite.config.mts                       # local server for `npm run dev:local` (not deployed)
src/fluent/                           # records created on the instance
  ui-pages/                           # dashboard and privacy policy pages
  rest/palomar-proxy.now.ts           # Scripted REST API used as the proxy
  properties/backend.now.ts           # backend URL, key, header and timeout
  security/roles.now.ts               # user and admin roles, and the proxy ACL
  navigation/menu.now.ts              # Palomar Monitor menu
  generated/keys.ts                   # record IDs: keep it in git and do not delete it
src/server/palomar-proxy.ts           # forwards calls to the Django API
src/client/                           # React app
  config.ts                           # connection mode (proxy by default)
  services/DVIService.ts              # the only code that calls the backend
```
