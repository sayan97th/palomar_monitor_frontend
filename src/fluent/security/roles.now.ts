import '@servicenow/sdk/global'
import { Acl, Role } from '@servicenow/sdk/core'

// Can open the dashboard and read Palomar Monitor data.
export const palomarUserRole = Role({
    $id: Now.ID['role-palomar-user'],
    name: 'x_2352902_palmon.user',
    description: 'Palomar Monitor viewer: can open the dashboard and work recommendations.',
})

// Can also change scan settings, run the setup wizard and connect the scanner.
// Forwarded to the backend as X-Palomar-User-Is-Admin: true.
export const palomarAdminRole = Role({
    $id: Now.ID['role-palomar-admin'],
    name: 'x_2352902_palmon.admin',
    description: 'Palomar Monitor administrator: can change scan settings and connect the scanner.',
    containsRoles: [palomarUserRole],
})

// Who may call the backend proxy Scripted REST API.
export const palomarProxyAcl = Acl({
    $id: Now.ID['acl-palomar-proxy'],
    type: 'rest_endpoint',
    name: 'x_2352902_palmon.palomar_proxy',
    operation: 'execute',
    roles: [palomarUserRole, palomarAdminRole],
    adminOverrides: true,
    description: 'Allows Palomar Monitor users to reach the backend through the instance proxy.',
})
