import '@servicenow/sdk/global'
import { Property } from '@servicenow/sdk/core'

// Backend connection settings, read by src/server/palomar-proxy.ts.
// These are the app's environment variables: each instance (dev, test, production) holds its own
// values, set in System Properties. isPrivate keeps a later deployment from overwriting them, so
// the values below are only the defaults of a first install. Never put the API key in this file.

Property({
    $id: Now.ID['prop-backend-base-url'],
    name: 'x_2352902_palmon.backend.base_url',
    type: 'string',
    value: 'https://api.palomar-monitor.97dev.com',
    description: 'Base URL of the Palomar Monitor Python backend on AWS, without a trailing slash and without /api. Example: https://api.palomar-monitor.97dev.com',
    isPrivate: true,
    roles: { read: ['admin'], write: ['admin'] },
})

Property({
    $id: Now.ID['prop-backend-api-key'],
    name: 'x_2352902_palmon.backend.api_key',
    type: 'password2',
    value: '',
    description: 'Shared secret sent to the backend on every proxied call. The backend must reject calls without it.',
    isPrivate: true,
    roles: { read: ['admin'], write: ['admin'] },
})

Property({
    $id: Now.ID['prop-backend-api-key-header'],
    name: 'x_2352902_palmon.backend.api_key_header',
    type: 'string',
    value: 'X-API-Key',
    description: 'HTTP header that carries the backend API key. The Palomar Monitor backend reads X-API-Key.',
    isPrivate: true,
    roles: { read: ['admin'], write: ['admin'] },
})

Property({
    $id: Now.ID['prop-backend-timeout-ms'],
    name: 'x_2352902_palmon.backend.timeout_ms',
    type: 'integer',
    value: 30000,
    description: 'Timeout in milliseconds for each call from the instance to the backend.',
    isPrivate: true,
    roles: { read: ['admin'], write: ['admin'] },
})
