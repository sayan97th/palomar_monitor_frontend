import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

// Local development only. The app that runs in ServiceNow is built by now-sdk.
//
// This server stands in for the Scripted REST API (src/server/palomar-proxy.ts): same URL, same
// headers. The dashboard code is therefore identical in both places, and no instance is needed.

// Keep in sync with PROXY_BASE_URL in src/client/config.ts.
const PROXY_BASE_URL = '/api/x_2352902_palmon/palomar_proxy'

const project_root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, project_root, ['BACKEND_', 'DEV_USER_'])
    if (!env.BACKEND_BASE_URL || !env.BACKEND_API_KEY) {
        throw new Error('BACKEND_BASE_URL and BACKEND_API_KEY are required. Copy .env.example to .env.local.')
    }

    // The same page a visitor without a ServiceNow session gets.
    const is_guest = env.DEV_USER_IS_GUEST === 'true'

    return {
        plugins: [
            {
                name: 'palomar-signed-in',
                transformIndexHtml: (html: string) =>
                    html.replace('$[gs.getSession().isLoggedIn()]', String(!is_guest)),
            },
        ],
        root: `${project_root}src/client`,
        // Keeps the variables above out of import.meta.env, and so out of the browser.
        envDir: false,
        server: {
            port: 5173,
            strictPort: true,
            proxy: {
                [`${PROXY_BASE_URL}/public`]: {
                    target: env.BACKEND_BASE_URL.replace(/\/+$/, ''),
                    changeOrigin: true,
                    rewrite: () => '/api/public/dashboard',
                    headers: { 'X-API-Key': env.BACKEND_API_KEY },
                },
                [`${PROXY_BASE_URL}/request`]: {
                    target: env.BACKEND_BASE_URL.replace(/\/+$/, ''),
                    changeOrigin: true,
                    rewrite: (url) => {
                        const path = new URL(url, 'http://localhost').searchParams.get('path') || ''
                        return path.startsWith('/api/') ? path : '/api/invalid-path'
                    },
                    headers: {
                        'X-API-Key': env.BACKEND_API_KEY,
                        'X-Palomar-Instance': 'localhost',
                        'X-Palomar-User-Id': 'local-developer',
                        'X-Palomar-User-Login': 'local.developer',
                        'X-Palomar-User-Name': encodeURIComponent(env.DEV_USER_NAME || 'Local Developer'),
                        'X-Palomar-User-Email': encodeURIComponent(env.DEV_USER_EMAIL || ''),
                        'X-Palomar-User-Is-Admin': env.DEV_USER_IS_ADMIN === 'false' ? 'false' : 'true',
                    },
                },
            },
        },
    }
})
