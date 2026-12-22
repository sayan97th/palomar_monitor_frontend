import '@servicenow/sdk/global'
import { UiPage } from '@servicenow/sdk/core'
import dashboardPage from '../../client/index.html'

// The React dashboard. Open at https://<instance>.service-now.com/x_2352902_palmon_dashboard.do
UiPage({
    $id: Now.ID['palomar-monitor-dashboard-page'],
    endpoint: 'x_2352902_palmon_dashboard.do',
    description: 'Palomar Monitor dashboard: SEO scores, keywords, AI citations and recommendations.',
    category: 'general',
    html: dashboardPage,
    direct: true,
})

// Static App Privacy Policy, linked from the in-app privacy summary.
UiPage({
    $id: Now.ID['palomar-monitor-privacy-page'],
    endpoint: 'x_2352902_palmon_privacy.do',
    description: 'Palomar Monitor App Privacy Policy.',
    category: 'general',
    html: Now.include('./privacy.html'),
})
