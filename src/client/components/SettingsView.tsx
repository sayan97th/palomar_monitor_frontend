import React, { useState, useEffect } from 'react'
import { PrivacyModal } from './PrivacyModal'
import { DVIService } from '../services/DVIService'
import {
  MARKETING_NOTICE_VERSION,
  MARKETING_NOTICE_TEXT,
  MARKETING_REFUSAL_LABEL,
} from '../utils/marketing'
import './SettingsView.css'

interface Competitor { id: string; name: string; domain: string }

const COMPETITOR_LIMIT = { free: 0, premium: 10 };

const BRAND_TYPE_LABELS: Record<string, string> = {
  general:    'General',
  agency:     'Agency / Consulting',
  saas:       'SaaS',
  enterprise: 'Enterprise Software',
  ecommerce:  'Ecommerce / Retail',
  media:      'Media / Publishing',
};

export function SettingsView({ service, licenseTier = 'free' }: { service: DVIService; licenseTier?: 'free' | 'premium' }) {
  const [domain, setDomain]       = useState('')
  const [targetUrl, setTargetUrl] = useState('')
  const [brandName, setBrandName] = useState('')
  const [brandType, setBrandType] = useState('general')
  const [editingBrand, setEditingBrand] = useState(false)
  const [savedBrand, setSavedBrand]      = useState({ domain: '', url: '', brandName: '', brandType: 'general' })
  const [competitors, setCompetitors] = useState([] as Competitor[])
  const [newCompName, setNewCompName]     = useState('')
  const [newCompDomain, setNewCompDomain] = useState('')
  const [saving, setSaving]   = useState(false)
  const [saved, setSaved]     = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')

  // Persona-driven prompts (PERSONA_PROMPTS_SPEC.md)
  const [personaRole, setPersonaRole]       = useState('')
  const [personaProblem, setPersonaProblem] = useState('')
  const [personaSegment, setPersonaSegment] = useState('')
  const [scanMode, setScanMode]             = useState('track' as 'track' | 'explore')
  const [savedPersona, setSavedPersona]     = useState({ role: '', problem: '', segment: '', mode: 'track' as 'track' | 'explore' })
  const [personaSaving, setPersonaSaving]   = useState(false)
  const [personaSaved, setPersonaSaved]     = useState(false)
  const [personaError, setPersonaError]     = useState('')

  // Scanner connection state
  const [scannerEndpoint, setScannerEndpoint] = useState('')
  const [scannerConnected, setScannerConnected] = useState(false)
  const [scannerSaving, setScannerSaving]     = useState(false)
  const [scannerSaved, setScannerSaved]       = useState(false)
  const [disconnecting, setDisconnecting]     = useState(false)
  const [scanRequesting, setScanRequesting]   = useState(false)
  const [scanRequested, setScanRequested]     = useState(false)

  // Provisioning form state
  const [provError, setProvError]     = useState('')
  const [contactEmail, setContactEmail]   = useState('')
  const [contactName, setContactName]     = useState('')
  // Soft opt-in: the contact may be marketed to unless they refuse here.
  // See src/utils/marketing.ts for the basis and the notice wording.
  const [marketingOptOut, setMarketingOptOut] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)

  useEffect(() => {
    // The config resolves FIRST because the competitor list is brand-scoped and
    // there is no brand to scope by until it lands. Fetching both in one
    // Promise.all would have to pass an empty brand, which matches only the
    // unstamped legacy rows — the opposite of what this view should show.
    service.getSetupConfig().then((config) => Promise.all([
      Promise.resolve(config),
      service.getCompetitors(config.domain),
      service.getScannerConfig(),
      service.getPersonaConfig(),
      service.getCurrentUser(),
    ])).then(([config, comps, scanner, persona, user]: any[]) => {
      if (user.email) setContactEmail(user.email)
      setContactName(user.name || ((typeof g_user !== 'undefined' && g_user.getFullName) ? g_user.getFullName() : ''))
      setPersonaRole(persona.role)
      setPersonaProblem(persona.problem)
      setPersonaSegment(persona.segment)
      setScanMode(persona.scanMode)
      setSavedPersona({ role: persona.role, problem: persona.problem, segment: persona.segment, mode: persona.scanMode })
      setDomain(config.domain)
      setTargetUrl(config.url)
      setBrandName(config.brandName || '')
      setBrandType(config.brandType || 'general')
      setSavedBrand({ domain: config.domain, url: config.url, brandName: config.brandName || '', brandType: config.brandType || 'general' })
      setCompetitors(comps.map((r: any) => ({
        id: r.id?.value || r.id,
        name:   r.name?.display_value || r.name || '',
        domain: r.domain?.display_value || r.domain || '',
      })))
      setScannerEndpoint(scanner.endpoint)
      setScannerConnected(scanner.connected)
    }).catch(() => setError('Failed to load settings.'))
    .finally(() => setLoading(false))
  }, [])

  async function saveBrand() {
    if (!domain.trim() || !targetUrl.trim()) {
      setError('Domain and URL are required.')
      return
    }
    // A brand change is a baseline change, and it has to SAY so. The scanner
    // rebuilds the persona and clears the frozen question set when the brand
    // moves, so scores either side of this point are not comparable — without
    // the marker the Scores chart renders the discontinuity as market movement.
    // Only a CHANGE counts: setting a brand for the first time is not a reset.
    const hadBrand = savedBrand.domain.trim().length > 0
    const brandChanged = hadBrand && (
      savedBrand.domain.trim() !== domain.trim() ||
      savedBrand.brandType !== brandType
    )
    if (brandChanged) {
      // Same warning the persona change gives, for the same reason — and this
      // one also moves which keywords, competitors and citations the dashboard
      // shows, so it is the more surprising of the two if left unsaid.
      const ok = window.confirm(
        'Changing the tracked brand starts a new scoring baseline, and the dashboard will show only the new brand\'s keywords, competitors and citations. Score changes across this point won\'t be comparable to earlier scans. Continue?'
      )
      if (!ok) return
    }
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      await service.saveSetupConfig(domain.trim(), targetUrl.trim(), brandType, brandName.trim())
      if (brandChanged) await service.stampBaselineReset('brand_changed')
      setSavedBrand({ domain: domain.trim(), url: targetUrl.trim(), brandName: brandName.trim(), brandType })
      setEditingBrand(false)
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch {
      setError('Failed to save — check your connection.')
    } finally {
      setSaving(false)
    }
  }

  function cancelBrandEdit() {
    setDomain(savedBrand.domain)
    setTargetUrl(savedBrand.url)
    setBrandName(savedBrand.brandName)
    setBrandType(savedBrand.brandType)
    setEditingBrand(false)
    setError('')
  }

  async function savePersonaSettings() {
    const personaChanged =
      personaRole.trim() !== savedPersona.role ||
      personaProblem.trim() !== savedPersona.problem ||
      personaSegment.trim() !== savedPersona.segment
    const modeChanged = scanMode !== savedPersona.mode
    if (!personaChanged && !modeChanged) return

    // Persona edits and mode changes invalidate the frozen question baseline —
    // week-over-week deltas across this point aren't comparable. Same
    // philosophy as the brand_domain lock: make the reset explicit.
    const hadPersona = !!(savedPersona.role || savedPersona.problem || savedPersona.segment)
    const resets = (personaChanged && hadPersona) || modeChanged
    if (resets) {
      const ok = window.confirm(
        'Changing the persona or scan mode resets your scoring baseline — score changes across this point won\'t be comparable to earlier scans. Continue?'
      )
      if (!ok) return
    }

    setPersonaSaving(true)
    setPersonaError('')
    setPersonaSaved(false)
    try {
      await service.savePersonaConfig(personaRole, personaProblem, personaSegment)
      if (modeChanged) await service.saveScanMode(scanMode)
      if (resets) {
        await service.stampBaselineReset(personaChanged && hadPersona ? 'persona_updated' : 'mode_changed')
      }
      setSavedPersona({ role: personaRole.trim(), problem: personaProblem.trim(), segment: personaSegment.trim(), mode: scanMode })
      setPersonaSaved(true)
      setTimeout(() => setPersonaSaved(false), 3000)
    } catch {
      setPersonaError('Failed to save — check your connection.')
    } finally {
      setPersonaSaving(false)
    }
  }

  async function addCompetitor() {
    if (!newCompName.trim() || !newCompDomain.trim()) {
      setError('Enter both a name and domain.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const created = await service.addCompetitor(newCompName.trim(), newCompDomain.trim(), savedBrand.domain)
      setCompetitors((prev: Competitor[]) => [...prev, {
        id: created.id?.value || created.id,
        name:   newCompName.trim(),
        domain: newCompDomain.trim(),
      }])
      setNewCompName('')
      setNewCompDomain('')
    } catch {
      setError('Failed to add competitor.')
    } finally {
      setSaving(false)
    }
  }

  async function removeCompetitor(recordId: string) {
    setCompetitors((prev: Competitor[]) => prev.filter((c: Competitor) => c.id !== recordId))
    try {
      await service.deleteCompetitor(recordId)
    } catch {
      setError('Failed to remove competitor.')
    }
  }

  async function connectScanner() {
    if (!domain.trim()) {
      setProvError('Save your brand domain before connecting the scanner.')
      return
    }
    if (!contactEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setProvError('Enter a valid contact email.')
      return
    }
    setScannerSaving(true)
    setProvError('')
    try {
      const customerId  = window.location.hostname.split('.')[0]
      // Address comes from api_base, not a literal. See DVIService.getApiBase.
      const apiBase = await service.getApiBase()
      const resp = await service.apiFetch(`${apiBase}/provision`, {
        method: 'POST',
        body: JSON.stringify({
          customer_id:         customerId,
          brand_domain:        domain.trim(),
          site_url:            targetUrl.trim() || undefined,
          brand_type:          brandType,
          contact_email:       contactEmail.trim(),
          contact_name:        contactName.trim() || undefined,
          marketing_opt_in:    !marketingOptOut,
          marketing_notice_version: MARKETING_NOTICE_VERSION,
          contact_captured_at: new Date().toISOString(),
        }),
      })
      const body = await resp.json()
      if (!resp.ok || !body.ok) {
        setProvError(body.error || 'Could not connect the scanner. Try again, or contact reporting@97thfloor.com.')
        return
      }
      await service.saveScannerConfig(body.api_base, body.api_key)
      setScannerEndpoint(body.api_base)
      setScannerConnected(true)
      setScannerSaved(true)
      setTimeout(() => setScannerSaved(false), 4000)
    } catch {
      setProvError('Could not reach Palomar Monitor — check your network and try again.')
    } finally {
      setScannerSaving(false)
    }
  }

  async function requestScan() {
    setScanRequesting(true)
    setError('')
    try {
      await service.requestManualScan()
      setScanRequested(true)
      setTimeout(() => setScanRequested(false), 5000)
    } catch {
      setError('Failed to request scan — check your connection.')
    } finally {
      setScanRequesting(false)
    }
  }

  async function disconnectScanner() {
    setDisconnecting(true)
    setError('')
    try {
      await service.disconnectScanner()
      setScannerConnected(false)
      setScannerEndpoint('')
    } catch {
      setError('Failed to disconnect scanner.')
    } finally {
      setDisconnecting(false)
    }
  }

  if (loading) return <div className="settings-loading">Loading settings…</div>

  return (
    <div className="settings">
      <h2 className="settings__title">Scan Settings</h2>

      <div className="settings__columns">
      <div className="settings__col">
      {/* Brand */}
      <section className="settings__section">
        <h3 className="settings__section-title">Brand</h3>
        <p className="settings__section-desc">
          The domain and URL the scanner monitors. Changes take effect on the next scan.
        </p>
        {!editingBrand && savedBrand.domain.trim() ? (
          <div className="settings__brand-pill">
            <div className="settings__brand-pill-info">
              {savedBrand.brandName.trim() && (
                <span className="settings__brand-pill-name">{savedBrand.brandName}</span>
              )}
              <span className="settings__brand-pill-domain">{savedBrand.domain}</span>
              <span className="settings__brand-pill-type">{BRAND_TYPE_LABELS[savedBrand.brandType] || 'General'}</span>
            </div>
            <button className="settings__btn settings__btn--ghost" onClick={() => setEditingBrand(true)}>
              Change
            </button>
          </div>
        ) : (
          <>
            <div className="settings__fields">
              <div className="settings__field">
                <label className="settings__label">Brand name</label>
                <input
                  className="settings__input"
                  type="text"
                  placeholder="97th Floor"
                  aria-label="Brand name"
                  value={brandName}
                  onChange={e => setBrandName(e.target.value)}
                />
                <span className="settings__hint">Display name shown on the dashboard. Optional — defaults to the domain.</span>
              </div>
              <div className="settings__field">
                <label className="settings__label">Brand domain</label>
                <input
                  className="settings__input"
                  type="text"
                  placeholder="97thfloor.com"
                  aria-label="Brand domain"
                  value={domain}
                  onChange={e => setDomain(e.target.value)}
                />
                <span className="settings__hint">No https:// — just the domain</span>
              </div>
              <div className="settings__field">
                <label className="settings__label">Site URL to measure</label>
                <input
                  className="settings__input"
                  type="text"
                  placeholder="https://97thfloor.com"
                  aria-label="Site URL to measure"
                  value={targetUrl}
                  onChange={e => setTargetUrl(e.target.value)}
                />
                <span className="settings__hint">Full URL Palomar Monitor measures for speed and technical SEO</span>
              </div>
              <div className="settings__field">
                <label className="settings__label">Brand type</label>
                <select
                  className="settings__input"
                  aria-label="Brand type"
                  value={brandType}
                  onChange={e => setBrandType(e.target.value)}
                >
                  <option value="general">General</option>
                  <option value="agency">Agency / Consulting</option>
                  <option value="saas">SaaS</option>
                  <option value="enterprise">Enterprise Software</option>
                  <option value="ecommerce">Ecommerce / Retail</option>
                  <option value="media">Media / Publishing</option>
                </select>
                <span className="settings__hint">Tailors AI engine query prompts to your industry</span>
              </div>
            </div>
            <div className="settings__row">
              <button className="settings__btn settings__btn--primary" onClick={saveBrand} disabled={saving}>
                {saving ? 'Saving…' : 'Save brand settings'}
              </button>
              {savedBrand.domain.trim() && (
                <button className="settings__btn settings__btn--ghost" onClick={cancelBrandEdit} disabled={saving}>
                  Cancel
                </button>
              )}
              {saved && <span className="settings__saved">✓ Saved</span>}
            </div>
          </>
        )}
      </section>

      {/* Buyer persona + scan mode (persona-driven prompts) */}
      <section className="settings__section">
        <h3 className="settings__section-title">Buyer Persona &amp; Scan Mode</h3>
        <p className="settings__section-desc">
          Palomar Monitor asks AI engines the questions your ideal customer would ask. Editing the persona or switching scan mode regenerates those questions and <strong>resets your scoring baseline</strong>.
        </p>
        <div className="settings__fields">
          <div className="settings__field">
            <label className="settings__label">Who buys your product or service?</label>
            <input
              className="settings__input"
              type="text"
              maxLength={500}
              placeholder="e.g. young professionals opening their first investment account"
              aria-label="Who buys your product or service"
              value={personaRole}
              onChange={e => setPersonaRole(e.target.value)}
            />
          </div>
          <div className="settings__field">
            <label className="settings__label">What problem are they trying to solve when they find you?</label>
            <input
              className="settings__input"
              type="text"
              maxLength={500}
              placeholder="e.g. they don't know how to start investing confidently"
              aria-label="What problem are they trying to solve"
              value={personaProblem}
              onChange={e => setPersonaProblem(e.target.value)}
            />
          </div>
          <div className="settings__field">
            <label className="settings__label">What market segment or region matters most?</label>
            <input
              className="settings__input"
              type="text"
              maxLength={500}
              placeholder="e.g. US, ages 25–40"
              aria-label="What market segment or region matters most"
              value={personaSegment}
              onChange={e => setPersonaSegment(e.target.value)}
            />
          </div>
          <div className="settings__field">
            <label className="settings__label">Scan mode</label>
            <select
              className="settings__input"
              aria-label="Scan mode"
              value={scanMode}
              onChange={e => setScanMode(e.target.value as 'track' | 'explore')}
            >
              <option value="track">Track — frozen questions, precise week-over-week deltas (recommended)</option>
              <option value="explore">Explore — fresh phrasings each scan, broader discovery, directional trends</option>
            </select>
            <span className="settings__hint">
              Track reuses the same questions every scan so score changes reflect real market movement. Explore rephrases them each scan to probe more of the ways buyers ask.
            </span>
          </div>
        </div>
        {personaError && <p className="settings__error" role="alert">{personaError}</p>}
        <div className="settings__row">
          <button className="settings__btn settings__btn--primary" onClick={savePersonaSettings} disabled={personaSaving}>
            {personaSaving ? 'Saving…' : 'Save persona & mode'}
          </button>
          {personaSaved && <span className="settings__saved">✓ Saved</span>}
        </div>
      </section>
      </div>

      <div className="settings__col">
      {/* Competitors */}
      <section className="settings__section">
        <h3 className="settings__section-title">Competitors</h3>
        <p className="settings__section-desc">
          Brands tracked in share-of-voice reports. Add or remove at any time.
        </p>

        {licenseTier === 'free' ? (
          <div className="settings__upgrade-banner">
            <p className="settings__upgrade-text">Competitor tracking is a Palomar Monitor Premium feature.</p>
            <p className="settings__upgrade-cta">Upgrade to track up to 10 competitors in share-of-voice reports.</p>
          </div>
        ) : (
          <>
            {competitors.length > 0 ? (
              <ul className="settings__comp-list">
                {competitors.map((c: Competitor) => (
                  <li key={c.id} className="settings__comp-row">
                    <div className="settings__comp-info">
                      <span className="settings__comp-name">{c.name}</span>
                      <span className="settings__comp-domain">{c.domain}</span>
                    </div>
                    <button
                      className="settings__comp-remove"
                      onClick={() => removeCompetitor(c.id)}
                      title="Remove competitor"
                    >Remove</button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="settings__empty">No competitors added yet.</p>
            )}

            {competitors.length >= COMPETITOR_LIMIT.premium ? (
              <p className="settings__limit-msg">You've reached the 10-competitor limit.</p>
            ) : (
              <div className="settings__comp-add">
                <input
                  className="settings__input settings__input--inline"
                  type="text"
                  placeholder="Competitor name"
                  aria-label="Competitor name"
                  value={newCompName}
                  onChange={e => setNewCompName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addCompetitor()}
                />
                <input
                  className="settings__input settings__input--inline"
                  type="text"
                  placeholder="domain.com"
                  aria-label="Competitor domain"
                  value={newCompDomain}
                  onChange={e => setNewCompDomain(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addCompetitor()}
                />
                <button className="settings__btn settings__btn--add" onClick={addCompetitor} disabled={saving}>
                  + Add
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Scanner Connection */}
      <section className="settings__section">
        <h3 className="settings__section-title">Scanner Connection</h3>
        <p className="settings__section-desc">
          Connect your Palomar Monitor installation to the scanner service. Palomar Monitor will configure everything automatically.
        </p>

        {scannerConnected ? (
          <div className="settings__scanner-status">
            <div className="settings__scanner-connected">
              <span className="settings__scanner-dot" />
              <span className="settings__scanner-label">Connected</span>
              <span className="settings__scanner-endpoint">{scannerEndpoint}</span>
            </div>
            <div className="settings__scanner-actions">
              <div className="settings__field" style={{ marginBottom: 0 }}>
                <span className="settings__hint">
                  Authentication configured — the scanner connects securely on its own.
                  No token handling is required.
                </span>
              </div>
              <button
                className="settings__btn settings__btn--danger"
                onClick={disconnectScanner}
                disabled={disconnecting}
              >
                {disconnecting ? 'Disconnecting…' : 'Disconnect'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="settings__fields">
              <div className="settings__field">
                <label className="settings__label">Report email *</label>
                <input
                  className="settings__input"
                  type="email"
                  placeholder="you@company.com"
                  aria-label="Report email"
                  value={contactEmail}
                  onChange={e => setContactEmail(e.target.value)}
                  autoComplete="email"
                />
                <span className="settings__hint">How 97th Floor reaches you about your Palomar Monitor account. Reports and alerts appear on the dashboard, not by email.</span>
              </div>
              <div className="settings__field">
                <label className="settings__label">Your name</label>
                <input
                  className="settings__input"
                  type="text"
                  placeholder="Jane Doe"
                  aria-label="Your name"
                  value={contactName}
                  onChange={e => setContactName(e.target.value)}
                  autoComplete="name"
                />
              </div>
              <div className="settings__field">
                <label className="settings__label" style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontWeight: 400 }}>
                  <input type="checkbox" checked={marketingOptOut} onChange={e => setMarketingOptOut(e.target.checked)} style={{ marginTop: 3 }} />
                  <span>{MARKETING_REFUSAL_LABEL}</span>
                </label>
                <span className="settings__hint">
                  {MARKETING_NOTICE_TEXT}{' '}
                  <button type="button" onClick={() => setShowPrivacy(true)} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--snx-color-accent, #e53e2e)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>Privacy Policy</button>
                </span>
              </div>
              <PrivacyModal open={showPrivacy} onClose={() => setShowPrivacy(false)} />
            </div>
            {provError && <p className="settings__error" role="alert">{provError}</p>}
            <div className="settings__row">
              <button
                className="settings__btn settings__btn--primary"
                onClick={connectScanner}
                disabled={scannerSaving}
              >
                {scannerSaving ? 'Connecting…' : 'Connect Scanner'}
              </button>
              {scannerSaved && <span className="settings__saved">✓ Connected</span>}
            </div>
          </>
        )}
      </section>
      </div>
      </div>

      {/* Manual Scan — centered below Brand + Competitors */}
      <div className="settings__scan-row">
        <h3 className="settings__scan-label">Manual Scan</h3>
        <p className="settings__scan-desc">
          {licenseTier === 'premium'
            ? 'Trigger a scan now. Premium includes 4 manual scans per 30 days, with 24 hours between them.'
            : 'Manual scans are a Palomar Monitor Premium feature. Upgrade to trigger scans on demand.'}
        </p>
        <button
          className="settings__btn settings__btn--primary settings__scan-btn"
          disabled={licenseTier === 'free' || scanRequesting || scanRequested}
          onClick={licenseTier === 'premium' ? requestScan : undefined}
          title={licenseTier === 'free' ? 'Upgrade to Palomar Monitor Premium to run manual scans' : 'Run a scan now'}
        >
          {licenseTier === 'free' ? '🔒 Run Scan — Premium Only' : scanRequesting ? 'Requesting…' : scanRequested ? '✓ Scan queued — starts within a few minutes' : '▶ Run Scan Now'}
        </button>
      </div>

      {error && <p className="settings__error" role="alert">{error}</p>}
    </div>
  )
}
