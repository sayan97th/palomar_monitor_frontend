import { gs } from '@servicenow/glide'
import { RESTMessageV2 } from '@servicenow/glide/sn_ws'

/**
 * Palomar Monitor backend proxy (Scripted REST API handlers).
 *
 * The dashboard UI Page calls
 *     /api/x_2352902_palmon/palomar_proxy/request?path=<backend path + query>
 * with the user's ServiceNow session. These handlers forward the call to the
 * Python backend on AWS and pass its status code and JSON body back untouched,
 * so the frontend reads the backend's own `{result: ...}` shape.
 *
 * Why a proxy instead of calling AWS from the browser:
 *  - same origin, so the backend needs no CORS configuration;
 *  - the backend API key stays on the instance (a password2 property);
 *  - the backend learns who the ServiceNow user is from trusted headers,
 *    which replaces the old email/password sign in.
 *
 * Configuration lives in system properties (src/fluent/properties/backend.now.ts).
 */

const PROP_PREFIX = 'x_2352902_palmon.'
const ADMIN_ROLE = 'x_2352902_palmon.admin'

// The only backend path a visitor without a session can reach. Fixed here, never read from the request.
const PUBLIC_DASHBOARD_PATH = '/api/public/dashboard'

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

function prop(name: string, fallback: string = ''): string {
    const raw = gs.getProperty(PROP_PREFIX + name, fallback)
    return raw === null || raw === undefined ? fallback : String(raw)
}

function writeJson(response: any, status: number, payload: unknown): void {
    response.setStatus(status)
    response.setContentType('application/json')
    response.getStreamWriter().writeString(JSON.stringify(payload))
}

function writeError(response: any, status: number, message: string): void {
    // Same envelope the backend uses for errors, so the UI handles both alike.
    writeJson(response, status, { error: { message } })
}

/**
 * Accept only backend API paths. The host is fixed by a property, but the path
 * still comes from the browser, so refuse anything that could step outside
 * /api/ (traversal, protocol-relative or credential tricks).
 */
function isAllowedPath(path: string): boolean {
    if (!path || path.charAt(0) !== '/') return false
    const pathOnly = path.split('?')[0]
    if (pathOnly.indexOf('/api/') !== 0) return false
    if (pathOnly.indexOf('..') >= 0) return false
    if (pathOnly.indexOf('//') >= 0) return false
    if (pathOnly.indexOf('\\') >= 0) return false
    if (pathOnly.indexOf('@') >= 0) return false
    return /^[A-Za-z0-9_\-/.]+$/.test(pathOnly)
}

function readRequestBody(request: any): string {
    try {
        const body = request.body
        if (!body) return ''
        const text = body.dataString
        return text ? String(text) : ''
    } catch (e) {
        // GET/DELETE without a body can throw when the body is accessed.
        return ''
    }
}

/** A request to the backend with its address, timeout and API key set, or null after answering 503. */
function createBackendRequest(method: HttpMethod, path: string, response: any): RESTMessageV2 | null {
    const baseUrl = prop('backend.base_url').trim().replace(/\/+$/, '')
    if (!baseUrl) {
        writeError(
            response,
            503,
            'The Palomar Monitor backend URL is not configured. Set the system property ' +
                PROP_PREFIX + 'backend.base_url.'
        )
        return null
    }

    const rm = new RESTMessageV2()
    rm.setHttpMethod(method.toLowerCase())
    rm.setEndpoint(baseUrl + path)
    rm.setHttpTimeout(parseInt(prop('backend.timeout_ms', '30000'), 10) || 30000)
    rm.setRequestHeader('Accept', 'application/json')

    // Shared secret that proves the call comes from this instance.
    const apiKey = prop('backend.api_key')
    if (apiKey) {
        rm.setRequestHeader(prop('backend.api_key_header', 'X-API-Key') || 'X-API-Key', apiKey)
    }
    return rm
}

function forward(method: HttpMethod, request: any, response: any): void {
    const path = String((request.queryParams && request.queryParams.path) || '')
    if (!isAllowedPath(path)) {
        writeError(response, 400, 'Invalid backend path.')
        return
    }

    const user = gs.getUser()
    const isAdmin = gs.hasRole(ADMIN_ROLE)

    const rm = createBackendRequest(method, path, response)
    if (!rm) return

    // Who is asking. The backend trusts these ONLY when the API key matches. The user
    // values are percent-encoded because HTTP headers cannot carry accents safely.
    rm.setRequestHeader('X-Palomar-Instance', String(gs.getProperty('instance_name', '')))
    rm.setRequestHeader('X-Palomar-User-Id', String(gs.getUserID()))
    rm.setRequestHeader('X-Palomar-User-Login', encodeURIComponent(String(gs.getUserName())))
    rm.setRequestHeader('X-Palomar-User-Name', encodeURIComponent(String(gs.getUserDisplayName())))
    rm.setRequestHeader('X-Palomar-User-Email', encodeURIComponent(String((user && user.getEmail()) || '')))
    rm.setRequestHeader('X-Palomar-User-Is-Admin', isAdmin ? 'true' : 'false')

    if (method !== 'GET' && method !== 'DELETE') {
        rm.setRequestHeader('Content-Type', 'application/json')
        rm.setRequestBody(readRequestBody(request) || '{}')
    }
    sendToBackend(rm, response)
}

/** Run the request and pass the backend's status code and body back unchanged. */
function sendToBackend(rm: RESTMessageV2, response: any): void {
    let status = 0
    let body = ''
    try {
        const result = rm.execute()
        status = result.getStatusCode()
        body = result.getBody() || ''
        if (status === 0 || (result.haveError() && !body)) {
            gs.error('[Palomar Monitor] Backend unreachable: ' + result.getErrorMessage())
            writeError(response, 502, 'Could not reach the Palomar Monitor backend.')
            return
        }
    } catch (e) {
        gs.error('[Palomar Monitor] Backend call failed: ' + e)
        writeError(response, 502, 'Could not reach the Palomar Monitor backend.')
        return
    }

    response.setStatus(status)
    // A 204 (a deleted record) must not carry a body.
    if (status === 204) return
    response.setContentType('application/json')
    response.getStreamWriter().writeString(body || '{}')
}

/**
 * Read-only dashboard data for visitors with no ServiceNow session. The route requires no
 * authentication, so nothing from the request is forwarded: not a path, a query or a body.
 */
export function publicDashboard(request: any, response: any): void {
    const rm = createBackendRequest('GET', PUBLIC_DASHBOARD_PATH, response)
    if (rm) sendToBackend(rm, response)
}

export function proxyGet(request: any, response: any): void {
    forward('GET', request, response)
}

export function proxyPost(request: any, response: any): void {
    forward('POST', request, response)
}

export function proxyPut(request: any, response: any): void {
    forward('PUT', request, response)
}

export function proxyPatch(request: any, response: any): void {
    forward('PATCH', request, response)
}

export function proxyDelete(request: any, response: any): void {
    forward('DELETE', request, response)
}
