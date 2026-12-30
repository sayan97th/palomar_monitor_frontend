# Palomar Monitor for ServiceNow

The Palomar Monitor dashboard (SEO scores, keywords, AI citations and recommendations) packaged as a
ServiceNow scoped application (`x_2352902_palmon`) with the ServiceNow SDK. The frontend is the same
React app as `palomar-dvi/frontend`; all scanning and data logic stays in the Python backend on AWS.

## How it fits together

```
Browser (ServiceNow session)
  └─ UI Page  x_2352902_palmon_dashboard.do        React dashboard (src/client)
       └─ fetch /api/x_2352902_palmon/palomar_proxy/request?path=/api/...   (same origin, X-UserToken)
            └─ Scripted REST API (src/server/palomar-proxy.ts)
                 └─ RESTMessageV2 ──► https://<backend>/api/...   Python API on AWS
```

- **No login screen.** A user signed in to ServiceNow gets the full dashboard, according to their role.
- **Public visitors are read-only.** Without a session the page calls `/palomar_proxy/public`, the only route that needs
  no authentication. It takes no input and can only read `/api/public/dashboard`, where the backend lists the public
  fields (`api/public_service.py`). See [DEPLOY.md](DEPLOY.md#public-access-no-servicenow-login).
- **No CORS needed.** The browser only talks to the instance. The instance calls the backend server side.
- **No secret in the browser.** The backend API key is a `password2` system property on the instance.

## Project layout

| Path | What it is |
| --- | --- |
| `src/client/` | React dashboard. `services/DVIService.ts` is the only code that talks to the backend. |
| `src/client/config.ts` | `API_MODE` (`proxy` default, or `direct`) and URLs. |
| `src/server/palomar-proxy.ts` | Scripted REST handlers that forward calls to the backend. |
| `src/fluent/ui-pages/` | UI Pages: dashboard and App Privacy Policy. |
| `src/fluent/rest/` | Scripted REST API `palomar_proxy`. |
| `src/fluent/security/` | Roles `x_2352902_palmon.user`, `x_2352902_palmon.admin` and the REST ACL. |
| `src/fluent/properties/` | Backend URL, API key, key header and timeout properties. |
| `src/fluent/navigation/` | Navigator menu "Palomar Monitor". |

## Environments

The same dashboard code runs everywhere. Only the place that holds the backend URL and key changes:

| | Local | ServiceNow instance (dev, test, production) |
| --- | --- | --- |
| Who forwards the calls | Vite dev server (`vite.config.mts`) | Scripted REST API (`src/server/palomar-proxy.ts`) |
| Backend URL | `BACKEND_BASE_URL` in `.env.local` | property `x_2352902_palmon.backend.base_url` |
| Backend key | `BACKEND_API_KEY` in `.env.local` | property `x_2352902_palmon.backend.api_key` |
| Same key on the backend | `SERVICENOW_API_KEYS` in `.env.local` | `SERVICENOW_API_KEYS` in `.env.production` |

## Run locally

No ServiceNow instance is needed. In two terminals:

```bash
# palomar_monitor_backend (set DB_PASSWORD in .env.local first)
make local          # or "make local-demo" to start with a demo brand and stub scan data

# palomar_monitor_frontend
cp .env.example .env.local
npm run dev:local   # http://localhost:5173
```

Set `DEV_USER_IS_GUEST=true` in `.env.local` to see the page as a public visitor.

`npm run dev` is different: it live reloads the page on an instance, and that instance cannot reach
`localhost`. Point its `backend.base_url` at a backend with a public HTTPS address.

## Build and deploy

```bash
npm install
npx now-sdk auth --add <instance-url> --type basic   # once per instance
npm run build                                         # type check + bundle + metadata
npm run deploy                                        # install on the instance
```

`npm run dev` starts the SDK dev server with live reload against the instance.

## Configure on the instance

1. **Palomar Monitor > Backend Settings** (or `sys_properties.list`, as admin):
   - `x_2352902_palmon.backend.base_url`: defaults to `https://api.palomar-monitor.97dev.com` (no trailing slash, no `/api`).
   - `x_2352902_palmon.backend.api_key`: shared secret, one of `SERVICENOW_API_KEYS` on the backend. Empty until you set it.
   - `x_2352902_palmon.backend.api_key_header`: defaults to `X-API-Key`, the header the backend reads.
   - `x_2352902_palmon.backend.timeout_ms`: defaults to `30000`.

   These properties are private, so a later deployment should not overwrite what is set on the instance.
2. Grant `x_2352902_palmon.user` to viewers and `x_2352902_palmon.admin` to people who change settings.
3. Open **Palomar Monitor > Dashboard**, or `https://<instance>.service-now.com/x_2352902_palmon_dashboard.do`.
4. If the backend restricts inbound traffic, allow the instance's outbound IP ranges.

## Contract with the Python backend

The dashboard calls the same endpoints as before (`/api/config`, `/api/users`, `/api/tables/<table>[/<id>]`,
`/api/scan/provision`), with the same `{result: ...}` and `{value, display_value}` response shape.
This app does not use `/api/auth/*`.

Instead of a session cookie, every proxied request carries:

| Header | Value |
| --- | --- |
| `X-API-Key` (configurable) | The shared secret. **Reject the request if it does not match.** |
| `X-Palomar-Instance` | ServiceNow instance name. |
| `X-Palomar-User-Id` | User `sys_id`. |
| `X-Palomar-User-Login` | User name (login), percent-encoded. |
| `X-Palomar-User-Name` | Display name, percent-encoded. |
| `X-Palomar-User-Email` | Email, percent-encoded. |
| `X-Palomar-User-Is-Admin` | `true` when the user has `x_2352902_palmon.admin`. Use it where the backend checked staff status. |

The backend (`api/servicenow_auth.py`) believes the `X-Palomar-User-*` headers only after the key matches. It
creates a user on their first visit, so people appear in the assignee list once they have opened the dashboard.

The proxy only forwards paths that start with `/api/`, and returns the backend's status code and body unchanged.
If the backend cannot be reached it answers `502`; if `backend.base_url` is empty it answers `503`.

## Direct mode (optional)

Set `API_MODE = 'direct'` and `DIRECT_API_BASE_URL` in `src/client/config.ts` to call the backend from the browser.
The backend must then allow CORS from `https://<instance>.service-now.com`, and it receives no API key or user
identity. The current backend sends no CORS headers and answers `401` to such calls, so use the proxy.
