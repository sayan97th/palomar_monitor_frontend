import { API_MODE, DIRECT_API_BASE_URL, PROXY_BASE_URL } from '../config'

// ServiceNow injects the session's CSRF token as window.g_ck on every UI Page.
// Same-origin calls to the instance's REST APIs must send it as X-UserToken.
declare global {
    interface Window {
        g_ck: string
    }
}

interface SetupConfig {
    domain: string
    url: string
    brandName: string
    brandType: string
    setupComplete: boolean
    isAdmin: boolean
    scanJobState: string
    scanJobError: string
    scanWarnings: string
}

interface PersonaConfig {
    role: string
    problem: string
    segment: string
    scanMode: 'track' | 'explore'
    baselineReset: { date: string; reason: string } | null
}

const direct_base_url = DIRECT_API_BASE_URL.replace(/\/+$/, '')

/**
 * True when ServiceNow served the page to someone who is not signed in. Local development
 * leaves the tag's placeholder in place, which counts as signed in.
 */
export function isGuest(): boolean {
    const tag = document.querySelector('meta[name="palomar-signed-in"]')
    return tag?.getAttribute('content')?.trim() === 'false'
}

/**
 * Data access for the Palomar Monitor dashboard.
 *
 * Every method speaks the Python backend's own paths (/api/config,
 * /api/tables/<table>, /api/users, ...). apiFetch decides how the request gets
 * there: through the ServiceNow proxy (default) or straight to the backend.
 * See config.ts.
 *
 * There is no sign in screen. A user with a ServiceNow session is identified by the
 * instance, and the proxy forwards who they are to the backend. A visitor without one
 * (see isGuest) can only call getPublicDashboard, which is read-only.
 */
export class DVIService {
    private baseUrl: string
    private headers: { [key: string]: string }

    constructor() {
        this.baseUrl = '/api/tables'
        this.headers = {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        }
    }

    /**
     * Fetch a backend path, for example '/api/tables/keywords?status=active'.
     * Resolves with the backend's own Response (status and JSON body are passed
     * through unchanged by the proxy), so callers check response.ok as usual.
     */
    async apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
        const method = (init.method || 'GET').toUpperCase()
        const headers: Record<string, string> = { ...this.headers, ...((init.headers as Record<string, string>) || {}) }

        if (API_MODE === 'direct') {
            return fetch(`${direct_base_url}${path}`, {
                ...init,
                method,
                headers,
                credentials: 'omit',
            })
        }

        // Proxy mode: one Scripted REST route per HTTP method, the backend path
        // (with its query string) travels in the `path` query parameter.
        if (window.g_ck) headers['X-UserToken'] = window.g_ck
        return fetch(`${PROXY_BASE_URL}/request?path=${encodeURIComponent(path)}`, {
            ...init,
            method,
            headers,
            credentials: 'same-origin',
        })
    }

    /**
     * Everything a visitor without a session may see, in one call. The authenticated route is
     * not tried first: its 401 makes the browser open a username and password prompt.
     */
    async getPublicDashboard() {
        const response = await fetch(`${PROXY_BASE_URL}/public`, {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
        })
        if (!response.ok) {
            throw new Error(`Failed to fetch the public dashboard: ${response.status} ${response.statusText}`)
        }
        const { result } = await response.json()
        const props: Record<string, string> = result.properties
        return {
            config: this.parseSetup(props, false),
            tier: this.parseTier(props),
            personaConfig: this.parsePersona(props),
            scores: result.scores[0] || null,
            // Sent newest first, so the limit keeps the latest scans. The chart reads oldest first.
            history: [...result.scores].reverse(),
            allKeywords: result.keywords,
            suggested: [],
            allTasks: result.tasks,
            allCitations: result.citations,
            allCompetitors: result.competitors,
            keywordHist: result.keyword_history,
        }
    }

    /** The same data for a signed in user, except the config, which the caller already has. */
    async getDashboard(brand: string) {
        const [scores, history, allKeywords, suggested, allTasks, allCitations, allCompetitors, tier, personaConfig, keywordHist] = await Promise.all([
            this.getLatestScores(brand),
            this.getScoreHistory(brand),
            this.getAllKeywords(brand),
            this.getSuggestedKeywords(brand),
            this.getAllTasks(brand),
            this.getCitations(brand),
            this.getCompetitors(brand),
            this.getLicenseTier(),
            this.getPersonaConfig(),
            this.getKeywordHistory(brand),
        ])
        return { scores, history, allKeywords, suggested, allTasks, allCitations, allCompetitors, tier, personaConfig, keywordHist }
    }

    // Canonical brand-domain form, matching the scanner's normalize_domain():
    // lowercase, no scheme, no leading 'www.', no path. Keeps the dashboard filter
    // in step with how the scanner stamped the rows.
    private normalizeDomain(domain?: string): string {
        if (!domain) return ''
        let d = domain.trim().toLowerCase()
        if (d.indexOf('://') >= 0) d = d.split('://')[1]
        d = d.split('/')[0]
        if (d.indexOf('www.') === 0) d = d.slice(4)
        return d
    }

    // Append a brand_domain filter to a query when a current brand is known,
    // so Scores/Tasks views show only the configured brand (data is tagged per scan).
    private brandClause(brandDomain?: string): string {
        const d = this.normalizeDomain(brandDomain)
        return d ? `&brand_domain=${encodeURIComponent(d)}` : ''
    }

    async getLatestScores(brandDomain?: string) {
        const response = await this.apiFetch(
            // Secondary sort on created_at breaks scan_date ties.
            `${this.baseUrl}/scores?limit=1&order=-scan_date,-created_at${this.brandClause(brandDomain)}`
        )

        if (!response.ok) {
            throw new Error(`Failed to fetch latest scores: ${response.status} ${response.statusText}`)
        }

        const data = await response.json()
        return data.result?.[0] || null
    }

    async getScoreHistory(brandDomain?: string) {
        // Pull up to ~90 days of scans (oldest first) so the chart can render a real trend window.
        const response = await this.apiFetch(
            `${this.baseUrl}/scores?limit=90&order=scan_date,created_at${this.brandClause(brandDomain)}`
        )

        if (!response.ok) {
            throw new Error(`Failed to fetch score history: ${response.status} ${response.statusText}`)
        }

        const data = await response.json()
        return data.result || []
    }

    async getKeywordHistory(brandDomain?: string) {
        // All per-keyword trajectory rows for the current brand, oldest first, so the
        // Keywords tab can chart each keyword over time (grouped by keyword in the view).
        // Brand-scoped like scores/tasks so a rotated brand's history stays separate.
        const response = await this.apiFetch(
            `${this.baseUrl}/keyword_history?limit=1000&order=scan_date,created_at${this.brandClause(brandDomain)}`
        )

        if (!response.ok) {
            throw new Error(`Failed to fetch keyword history: ${response.status} ${response.statusText}`)
        }

        const data = await response.json()
        return data.result || []
    }

    async getAllKeywords(brandDomain?: string) {
        // Active keywords only — excludes suggested (pending review) and rejected.
        // Brand-scoped: rotating the tracked brand used to leave the previous
        // brand's keywords listed AND active, so they kept being scanned.
        const response = await this.apiFetch(
            `${this.baseUrl}/keywords?limit=250&status=active&order=priority,rank_position${this.brandClause(brandDomain)}`
        )

        if (!response.ok) {
            throw new Error(`Failed to fetch keywords: ${response.status} ${response.statusText}`)
        }

        const data = await response.json()
        return data.result || []
    }

    async getSuggestedKeywords(brandDomain?: string) {
        const response = await this.apiFetch(
            `${this.baseUrl}/keywords?limit=250&status=suggested&order=created_at${this.brandClause(brandDomain)}`
        )

        if (!response.ok) {
            throw new Error(`Failed to fetch suggested keywords: ${response.status} ${response.statusText}`)
        }

        const data = await response.json()
        return data.result || []
    }

    async approveKeyword(recordId: string) {
        const response = await this.apiFetch(
            `${this.baseUrl}/keywords/${recordId}`,
            {
                method: 'PATCH',
                body: JSON.stringify({ status: 'active' }),
            }
        )
        if (!response.ok) {
            throw new Error(`Failed to approve keyword: ${response.status} ${response.statusText}`)
        }
        return (await response.json()).result
    }

    async rejectKeyword(recordId: string) {
        const response = await this.apiFetch(
            `${this.baseUrl}/keywords/${recordId}`,
            {
                method: 'PATCH',
                body: JSON.stringify({ status: 'rejected' }),
            }
        )
        if (!response.ok) {
            throw new Error(`Failed to reject keyword: ${response.status} ${response.statusText}`)
        }
        return (await response.json()).result
    }

    // Idempotent by keyword text, because the wizard's duplicate check only looks
    // at the list held in that one wizard session. Without this, every re-walk of
    // the wizard would insert every keyword again. Matching is case-insensitive
    // because the MySQL collation is.
    async addKeyword(keyword: string, priority: string, customQuery: string = '',
                     brandDomain?: string) {
        const existing = await this.findKeywordByText(keyword, brandDomain)
        if (existing) {
            // Re-adding a keyword you already track is not an error — it just
            // should not make a second row. Update priority so the newer intent
            // wins, and leave scan-derived fields alone.
            await this.updateKeywordPriority(existing, priority)
            return { id: existing }
        }
        const body: any = { keyword, priority, status: 'active' }
        const b = this.normalizeDomain(brandDomain)
        if (b) body.brand_domain = b
        if (customQuery.trim()) body.custom_query = customQuery.trim()
        const response = await this.apiFetch(
            `${this.baseUrl}/keywords`,
            {
                method: 'POST',
                body: JSON.stringify(body),
            }
        )
        if (!response.ok) {
            throw new Error(`Failed to add keyword: ${response.status} ${response.statusText}`)
        }
        return (await response.json()).result
    }

    /** id of an existing ACTIVE keyword row with this text, or ''. */
    private async findKeywordByText(keyword: string, brandDomain?: string): Promise<string> {
        // Brand-scoped, so tracking the same keyword for a second brand creates
        // its own row instead of silently re-prioritising the first brand's.
        const q = encodeURIComponent(keyword.trim())
        const response = await this.apiFetch(
            `${this.baseUrl}/keywords?keyword=${q}&status=active&limit=1&fields=id${this.brandClause(brandDomain)}`
        )
        if (!response.ok) {
            // Do NOT swallow this into "no match". A failed lookup that reads as
            // "not found" is how you get a duplicate every time the query breaks.
            throw new Error(`Failed to check for an existing keyword: ${response.status} ${response.statusText}`)
        }
        const rows = (await response.json()).result || []
        return rows.length ? String(rows[0].id?.value ?? '') : ''
    }

    async updateKeywordPriority(recordId: string, priority: string) {
        const response = await this.apiFetch(
            `${this.baseUrl}/keywords/${recordId}`,
            {
                method: 'PATCH',
                body: JSON.stringify({ priority }),
            }
        )
        if (!response.ok) throw new Error(`Failed to update priority: ${response.status}`)
        return (await response.json()).result
    }

    async updateKeywordCustomQuery(recordId: string, customQuery: string) {
        // Empty string clears the custom query — the scanner falls back to the
        // persona-generated (or generic) question for this keyword.
        const response = await this.apiFetch(
            `${this.baseUrl}/keywords/${recordId}`,
            {
                method: 'PATCH',
                body: JSON.stringify({ custom_query: customQuery.trim() }),
            }
        )
        if (!response.ok) throw new Error(`Failed to update custom query: ${response.status}`)
        return (await response.json()).result
    }

    async getAllTasks(brandDomain?: string) {
        // Full task list (any state) for the dedicated Tasks tab.
        // Order: open first, then in_progress, then resolved (sequence on the choice column).
        // Within state, ORDER BY impact so high-impact rises to the top.
        const response = await this.apiFetch(
            `${this.baseUrl}/tasks?limit=250&order=state,impact_estimate${this.brandClause(brandDomain)}`
        )

        if (!response.ok) {
            throw new Error(`Failed to fetch tasks: ${response.status} ${response.statusText}`)
        }

        const data = await response.json()
        return data.result || []
    }

    async getCitations(brandDomain?: string) {
        // Most recent first; limit 500 to match the ingest MAX_ARRAY ceiling, so the
        // dashboard always renders a full scan (citations are wiped+replaced per scan).
        const response = await this.apiFetch(
            `${this.baseUrl}/citations?limit=500&order=-captured_date${this.brandClause(brandDomain)}`
        )

        if (!response.ok) {
            throw new Error(`Failed to fetch citations: ${response.status} ${response.statusText}`)
        }

        const data = await response.json()
        return data.result || []
    }

    async getCompetitors(brandDomain?: string) {
        // Competitors are usually a small list (<20 records). Order by name
        // so the share-of-voice card reads alphabetically.
        // Brand-scoped: an Apple-era competitor showing under Ford is what made
        // this visible ("Quest 3" in a truck share-of-voice chart).
        const response = await this.apiFetch(
            `${this.baseUrl}/competitors?limit=200&order=name${this.brandClause(brandDomain)}`
        )

        if (!response.ok) {
            throw new Error(`Failed to fetch competitors: ${response.status} ${response.statusText}`)
        }

        const data = await response.json()
        return data.result || []
    }

    // ----- Task editing methods -----

    async updateTaskState(recordId: string, newState: string) {
        const response = await this.apiFetch(
            `${this.baseUrl}/tasks/${recordId}`,
            {
                method: 'PATCH',
                body: JSON.stringify({ state: newState }),
            }
        )
        if (!response.ok) {
            throw new Error(`Failed to update task state: ${response.status} ${response.statusText}`)
        }
        const data = await response.json()
        return data.result
    }

    async updateTaskAssignee(recordId: string, userId: string | null) {
        const response = await this.apiFetch(
            `${this.baseUrl}/tasks/${recordId}`,
            {
                method: 'PATCH',
                // Empty string clears the reference.
                body: JSON.stringify({ assigned_to: userId || '' }),
            }
        )
        if (!response.ok) {
            throw new Error(`Failed to update assignee: ${response.status} ${response.statusText}`)
        }
        const data = await response.json()
        return data.result
    }

    // ----- Setup / onboarding methods -----

    // Single read of the config endpoint. Every setup/persona/scanner getter below
    // goes through this. It THROWS on a failed read, deliberately, so a denied
    // endpoint can't render as a dashboard reporting setup incomplete and no error.
    // Callers that genuinely don't care (a cosmetic form pre-fill) catch it locally.
    private async readConfig(): Promise<{
        props: Record<string, string>
        isAdmin: boolean
        userEmail: string
        userName: string
    }> {
        const response = await this.apiFetch('/api/config')
        if (!response.ok) {
            throw new Error(`Failed to read configuration: ${response.status} ${response.statusText}`)
        }
        const data = await response.json()
        const isAdmin = data.result?.is_admin
        return {
            props: data.result?.properties || {},
            isAdmin: isAdmin === true || isAdmin === 'true',
            userEmail: data.result?.user_email || '',
            userName: data.result?.user_name || '',
        }
    }

    private async setProperty(name: string, value: string): Promise<void> {
        const response = await this.apiFetch(`/api/config`, {
            method: 'PATCH',
            body: JSON.stringify({ [name]: value }),
        })
        // fetch only rejects on network failure — without this check a 403/500
        // would surface as a false "✓ Saved" in the settings UI.
        if (!response.ok) {
            throw new Error(`Failed to save ${name}: ${response.status} ${response.statusText}`)
        }
    }

    async getLicenseTier(): Promise<'free' | 'premium'> {
        const { props } = await this.readConfig()
        return this.parseTier(props)
    }

    private parseTier(props: Record<string, string>): 'free' | 'premium' {
        return props['license_tier'] === 'premium' ? 'premium' : 'free'
    }

    // Returns isAdmin alongside the setup properties because both come from the
    // same payload — the caller needs them together to decide whether to show
    // the setup wizard, and asking twice invites the two answers to disagree.
    async getSetupConfig(): Promise<SetupConfig> {
        const { props, isAdmin } = await this.readConfig()
        return this.parseSetup(props, isAdmin)
    }

    private parseSetup(props: Record<string, string>, isAdmin: boolean): SetupConfig {
        return {
            domain: props['target_domain'] || '',
            url: props['target_url'] || '',
            brandName: props['brand_name'] || '',
            brandType: props['brand_type'] || 'general',
            setupComplete: props['setup_complete'] === 'true',
            isAdmin,
            // The scan job records these; nothing displayed them until now,
            // which meant a stalled or failed scan looked identical to
            // "no data yet".
            scanJobState: props['scan_job_state'] || '',
            scanJobError: props['scan_job_error'] || '',
            // Written by the scan handler when a scan only partly ran. Empty on
            // a clean scan, so a stale warning cannot outlive the outage.
            scanWarnings: props['scan_warnings'] || '',
        }
    }

    // Current user's name + email, used to pre-fill the Connect Scanner form.
    // Soft-fails on purpose, unlike the other readers: this only pre-fills a
    // form field the user can type themselves, and SetupWizard calls it without
    // a rejection handler. An empty pre-fill is the correct degraded state.
    async getCurrentUser(): Promise<{ email: string; name: string }> {
        try {
            const { userEmail, userName } = await this.readConfig()
            return { email: userEmail, name: userName }
        } catch {
            return { email: '', name: '' }
        }
    }

    async saveSetupConfig(domain: string, url: string, brandType: string, brandName: string = ''): Promise<void> {
        await Promise.all([
            this.setProperty('target_domain', domain),
            this.setProperty('target_url', url),
            this.setProperty('brand_name', brandName),
            this.setProperty('brand_type', brandType || 'general'),
        ])
    }

    async completeSetup(): Promise<void> {
        await this.setProperty('setup_complete', 'true')
    }

    // ----- Persona-driven prompts (PERSONA_PROMPTS_SPEC.md) -----

    async getPersonaConfig(): Promise<PersonaConfig> {
        const { props } = await this.readConfig()
        return this.parsePersona(props)
    }

    private parsePersona(props: Record<string, string>): PersonaConfig {
        const role = props['persona_role'] || ''
        const problem = props['persona_problem'] || ''
        const segment = props['persona_segment'] || ''
        const scanMode = props['scan_mode'] || ''
        const baselineResetRaw = props['baseline_reset'] || ''
        let baselineReset = null as { date: string; reason: string } | null
        if (baselineResetRaw) {
            try {
                const parsed = JSON.parse(baselineResetRaw)
                if (parsed && typeof parsed.date === 'string') baselineReset = parsed
            } catch {
                /* malformed stamp — treat as no reset */
            }
        }
        return {
            role,
            problem,
            segment,
            scanMode: scanMode === 'explore' ? 'explore' : 'track',
            baselineReset,
        }
    }

    async savePersonaConfig(role: string, problem: string, segment: string): Promise<void> {
        await Promise.all([
            this.setProperty('persona_role', role.trim()),
            this.setProperty('persona_problem', problem.trim()),
            this.setProperty('persona_segment', segment.trim()),
        ])
    }

    async saveScanMode(mode: 'track' | 'explore'): Promise<void> {
        await this.setProperty('scan_mode', mode)
    }

    async stampBaselineReset(
        reason: 'persona_updated' | 'mode_changed' | 'brand_changed'
    ): Promise<void> {
        // Rendered as a marker on the Scores chart so deltas across the reset
        // aren't read as market movement.
        await this.setProperty(
            'baseline_reset',
            JSON.stringify({ date: new Date().toISOString(), reason })
        )
    }

    /**
     * Where to register this installation, read from configuration. No fallback
     * constant on purpose: a cleared property is a problem the admin needs to see.
     */
    // Returns a backend PATH (for example /api/scan). Send it through apiFetch so
    // it follows the same proxy/direct route as every other call.
    async getApiBase(): Promise<string> {
        const { props } = await this.readConfig()
        const configured = (props['api_base'] || '').trim().replace(/\/+$/, '')
        if (!configured) {
            throw new Error(
                'No Palomar Monitor API address is configured. Check the api_base ' +
                'property on the backend and try again.'
            )
        }
        return configured
    }

    async getScannerConfig(): Promise<{ endpoint: string; connected: boolean }> {
        // api_key is intentionally NOT fetched, and could not be anyway: the
        // config endpoint blanks every secret property.
        const { props } = await this.readConfig()
        return {
            endpoint: props['api_base'] || '',
            connected: props['scanner_connected'] === 'true',
        }
    }

    // Stores what the scan job needs: where, and with what key.
    async saveScannerConfig(apiBase: string, apiKey: string): Promise<void> {
        await Promise.all([
            this.setProperty('api_base', apiBase),
            this.setProperty('api_key', apiKey),
            this.setProperty('scanner_connected', 'true'),
        ])
    }

    async requestManualScan(): Promise<void> {
        await this.setProperty('manual_scan_requested', 'true')
    }

    // Disconnecting clears the key, so the scheduled job goes idle with "the
    // scanner is not connected" rather than failing. It also clears any in-flight
    // job pointer: a scan whose results can no longer be collected must not
    // block the next one forever once the customer reconnects.
    async disconnectScanner(): Promise<void> {
        await Promise.all([
            this.setProperty('api_key', ''),
            this.setProperty('scanner_connected', 'false'),
            this.setProperty('scan_job_id', ''),
            this.setProperty('scan_job_state', 'idle'),
            this.setProperty('scan_job_error', ''),
        ])
    }

    async addCompetitor(name: string, domain: string, brandDomain?: string) {
        // Stamped with the brand it competes WITH. A competitor list only means
        // something relative to a brand, and unstamped rows follow the customer
        // into whatever they track next.
        const body: any = { name, domain: this.normalizeDomain(domain) }
        const b = this.normalizeDomain(brandDomain)
        if (b) body.brand_domain = b
        const response = await this.apiFetch(
            `${this.baseUrl}/competitors`,
            {
                method: 'POST',
                body: JSON.stringify(body),
            }
        )
        if (!response.ok) throw new Error(`Failed to add competitor: ${response.status}`)
        return (await response.json()).result
    }

    async deleteCompetitor(recordId: string): Promise<void> {
        const response = await this.apiFetch(
            `${this.baseUrl}/competitors/${recordId}`,
            { method: 'DELETE' }
        )
        // 404 means the row is already gone, which is the outcome the caller
        // asked for. Reachable whenever the list on screen is older than the
        // table, such as two admins in the app at once.
        if (response.status === 404) return
        if (!response.ok) throw new Error(`Failed to delete competitor: ${response.status}`)
    }

    async getActiveUsers() {
        const response = await this.apiFetch(
            `/api/users`
        )
        if (!response.ok) {
            throw new Error(`Failed to fetch users: ${response.status} ${response.statusText}`)
        }
        const data = await response.json()
        return Array.isArray(data.result) ? data.result : []
    }
}
