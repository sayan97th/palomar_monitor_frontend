import '@servicenow/sdk/global'
import { Property } from '@servicenow/sdk/core'

// Backend connection settings, read by src/server/palomar-proxy.ts.
// Set the real values on the instance (System Properties), not in source control.

Property({
    $id: Now.ID['prop-backend-base-url'],
    name: 'x_2352902_palmon.backend.base_url',
    type: 'string',
    value: '',
    description: 'Base URL of the Palomar Monitor Python backend on AWS, without a trailing slash and without /api. Example: https://palomar-api.example.com',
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
    description: 'HTTP header that carries the backend API key.',
    roles: { read: ['admin'], write: ['admin'] },
})

Property({
    $id: Now.ID['prop-backend-timeout-ms'],
    name: 'x_2352902_palmon.backend.timeout_ms',
    type: 'integer',
    value: 30000,
    description: 'Timeout in milliseconds for each call from the instance to the backend.',
    roles: { read: ['admin'], write: ['admin'] },
})
