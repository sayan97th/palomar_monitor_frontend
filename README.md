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

- **No login screen.** The user is already signed in to ServiceNow. The dashboard loads directly.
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
   - `x_2352902_palmon.backend.base_url`: e.g. `https://palomar-api.example.com` (no trailing slash, no `/api`).
   - `x_2352902_palmon.backend.api_key`: shared secret the backend checks.
   - `x_2352902_palmon.backend.api_key_header`: defaults to `X-API-Key`.
   - `x_2352902_palmon.backend.timeout_ms`: defaults to `30000`.
2. Grant `x_2352902_palmon.user` to viewers and `x_2352902_palmon.admin` to people who change settings.
3. Open **Palomar Monitor > Dashboard**, or `https://<instance>.service-now.com/x_2352902_palmon_dashboard.do`.
4. If the backend restricts inbound traffic, allow the instance's outbound IP ranges.

## What the Python backend must accept

The dashboard calls the same endpoints as before (`/api/config`, `/api/users`, `/api/tables/<table>[/<id>]`,
`/api/scan/provision`), with the same `{result: ...}` and `{value, display_value}` response shape.
`/api/auth/*` is no longer used.

Instead of a session cookie, every proxied request carries:

| Header | Value |
| --- | --- |
| `X-API-Key` (configurable) | The shared secret. **Reject the request if it does not match.** |
| `X-Palomar-Instance` | ServiceNow instance name. |
| `X-Palomar-User-Id` | User `sys_id`. |
| `X-Palomar-User-Login` | User name (login). |
| `X-Palomar-User-Name` | Display name. |
| `X-Palomar-User-Email` | Email. |
| `X-Palomar-User-Is-Admin` | `true` when the user has `x_2352902_palmon.admin`. Use it where the backend checked staff status. |

Trust the `X-Palomar-User-*` headers only after the API key check passes. `/api/config` should return
`is_admin`, `user_email` and `user_name` from these headers.

The proxy only forwards paths that start with `/api/`, and returns the backend's status code and body unchanged.
If the backend cannot be reached it answers `502`; if `backend.base_url` is empty it answers `503`.

## Direct mode (optional)

Set `API_MODE = 'direct'` and `DIRECT_API_BASE_URL` in `src/client/config.ts` to call the backend from the browser.
The backend must then allow CORS from `https://<instance>.service-now.com`, and it receives no API key or user
identity, so only use it for development or a backend that is open by design.
