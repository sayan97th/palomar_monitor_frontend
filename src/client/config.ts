/**
 * Palomar Monitor, frontend connection settings.
 *
 * The dashboard runs as a ServiceNow UI Page. It reaches the Python backend
 * (hosted on AWS) in one of two ways:
 *
 *  - 'proxy' (recommended, default): the browser calls the app's Scripted REST
 *    API on the ServiceNow instance (same origin, authenticated by the user's
 *    ServiceNow session through the X-UserToken header). The instance then
 *    forwards the call to the backend server side with RESTMessageV2. No CORS
 *    on the backend, and the backend API key never reaches the browser. The
 *    backend address and key live in system properties:
 *        x_2352902_palmon.backend.base_url
 *        x_2352902_palmon.backend.api_key
 *
 *  - 'direct': the browser calls the backend at DIRECT_API_BASE_URL itself.
 *    The backend must then send CORS headers allowing the instance origin
 *    (https://<instance>.service-now.com). Nothing secret can be configured
 *    here: this file is compiled into the public bundle.
 */

export type ApiMode = 'proxy' | 'direct'

export const API_MODE: ApiMode = 'proxy'

// Scripted REST API defined in src/fluent/rest/palomar-proxy.now.ts.
// Format: /api/<scope>/<serviceId>
export const PROXY_BASE_URL = '/api/x_2352902_palmon/palomar_proxy'

// Only used when API_MODE is 'direct'. Example: https://api.palomar.example.com
export const DIRECT_API_BASE_URL = ''
