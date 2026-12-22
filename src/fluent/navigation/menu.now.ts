import '@servicenow/sdk/global'
import { ApplicationMenu, Record } from '@servicenow/sdk/core'
import { palomarAdminRole, palomarUserRole } from '../security/roles.now'

const palomarMenu = ApplicationMenu({
    $id: Now.ID['menu-palomar-monitor'],
    title: 'Palomar Monitor',
    hint: 'SEO and AI visibility dashboard by 97th Floor',
    roles: [palomarUserRole, palomarAdminRole],
    active: true,
})

Record({
    $id: Now.ID['module-palomar-dashboard'],
    table: 'sys_app_module',
    data: {
        title: 'Dashboard',
        application: palomarMenu,
        link_type: 'DIRECT',
        query: 'x_2352902_palmon_dashboard.do',
        window_name: '_blank',
        hint: 'Open the Palomar Monitor dashboard',
        roles: ['x_2352902_palmon.user', 'x_2352902_palmon.admin'],
        active: true,
        order: 100,
    },
})

Record({
    $id: Now.ID['module-palomar-backend-settings'],
    table: 'sys_app_module',
    data: {
        title: 'Backend Settings',
        application: palomarMenu,
        link_type: 'LIST',
        name: 'sys_properties',
        filter: 'nameSTARTSWITHx_2352902_palmon.backend',
        hint: 'Backend URL, API key and timeout',
        roles: ['admin'],
        active: true,
        order: 200,
    },
})
