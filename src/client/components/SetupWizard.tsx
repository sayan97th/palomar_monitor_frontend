import React, { useState, useEffect, useRef } from 'react'
import { PrivacyModal } from './PrivacyModal'
import { DVIService } from '../services/DVIService'
import {
  MARKETING_NOTICE_VERSION,
  MARKETING_NOTICE_TEXT,
  MARKETING_REFUSAL_LABEL,
} from '../utils/marketing'
import './SetupWizard.css'

type Step = 'welcome' | 'brand' | 'persona' | 'mode' | 'competitors' | 'keywords' | 'scanner' | 'done'

const STEPS: Step[] = ['welcome', 'brand', 'persona', 'mode', 'competitors', 'keywords', 'scanner', 'done']
const STEP_LABELS = ['Welcome', 'Your Brand', 'Ideal Customer', 'Scan Mode', 'Competitors', 'Keywords', 'Connect Scanner', 'Done']

const PRIORITY_OPTIONS = [
  { value: 'critical', label: 'Critical' },
  { value: 'high',     label: 'High' },
  { value: 'medium',   label: 'Medium' },
  { value: 'low',      label: 'Low' },
]

interface Competitor { id: string; name: string; domain: string }
interface Keyword    { text: string; priority: string; customQuery: string }

export function SetupWizard({ service, onComplete }: { service: DVIService; onComplete: () => void }) {
  const [step, setStep]               = useState(0 as number)
  const [domain, setDomain]           = useState('')
  const [targetUrl, setTargetUrl]     = useState('')
  const [brandName, setBrandName]     = useState('')
  const [brandType, setBrandType]     = useState('general')
  const [competitors, setCompetitors] = useState([] as Competitor[])
  const [newCompName, setNewCompName] = useState('')
  const [newCompDomain, setNewCompDomain] = useState('')
  const [keywords, setKeywords]       = useState([] as Keyword[])
  const [newKw, setNewKw]             = useState('')
  const [newKwPriority, setNewKwPriority] = useState('medium')
  const [newKwCustomQuery, setNewKwCustomQuery] = useState('')
  const [saving, setSaving]           = useState(false)
  const [error, setError]             = useState('')

  // Ideal-customer persona answers — the scanner builds a buyer persona from
  // these and asks AI engines one buyer-voiced question per keyword.
  const [personaRole, setPersonaRole]       = useState('')
  const [personaProblem, setPersonaProblem] = useState('')
  const [personaSegment, setPersonaSegment] = useState('')
  const [scanMode, setScanMode]             = useState('track' as 'track' | 'explore')

  // Scanner connection state
  const [scannerConnecting, setScannerConnecting] = useState(false)
  const [scannerConnected, setScannerConnected]   = useState(false)
  const [scannerError, setScannerError]   = useState('')
  const [contactEmail, setContactEmail]   = useState('')
  const [contactName, setContactName]     = useState('')
  // Soft opt-in: the contact may be marketed to unless they refuse here.
  // See src/utils/marketing.ts for the basis and the notice wording.
  const [marketingOptOut, setMarketingOptOut] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)

  // Pre-fill the report contact from the signed-in user, read from /api/config.
  useEffect(() => {
    let cancelled = false
    service.getCurrentUser().then((u: { email: string; name: string }) => {
      if (cancelled) return
      if (u.email) setContactEmail(u.email)
      const fallbackName = (typeof g_user !== 'undefined' && g_user.getFullName) ? g_user.getFullName() : ''
      setContactName(u.name || fallbackName)
    })
    return () => { cancelled = true }
  }, [])

  const domainRef = useRef(null as HTMLInputElement | null)
  const compNameRef = useRef(null as HTMLInputElement | null)
  const kwRef = useRef(null as HTMLInputElement | null)

  // Load existing competitors on mount so the user doesn't lose seed data.
  // Deliberately NOT brand-scoped: the wizard runs before a brand exists, so
  // there is nothing to scope by, and on a first install this list is empty
  // anyway. Competitors ADDED below are stamped with the domain just entered.
  useEffect(() => {
    service.getCompetitors().then((rows: any[]) => {
      setCompetitors(rows.map((r: any) => ({
        id: r.id?.value || r.id,
        name:   r.name?.display_value || r.name || '',
        domain: r.domain?.display_value || r.domain || '',
      })))
    }).catch(() => {})
  }, [])

  const currentStep = STEPS[step]
  const isFirst = step === 0
  const isLast  = step === STEPS.length - 1

  function next() { setError(''); setStep((s: number) => s + 1) }
  function back() { setError(''); setStep((s: number) => s - 1) }

  // ── Step handlers ────────────────────────────────────────────────────────────

  // Turn a thrown error into something actionable. DVIService already puts the
  // HTTP status into the message, so the information exists - surface it.
  function describe(err: unknown, action: string): string {
    const detail = err instanceof Error ? err.message : String(err)
    if (/\b403\b/.test(detail)) {
      return action + ' failed because Setup needs the Palomar Monitor admin role. Ask a ServiceNow '
        + 'administrator to grant you x_2352902_palmon.admin, then reload. (' + detail + ')'
    }
    if (/\b5\d\d\b/.test(detail)) {
      return action + ' failed on the server. An administrator should check the '
        + 'server logs and the database connection. ('
        + detail + ')'
    }
    return action + ' failed. ' + (detail || 'No error message was returned.')
  }

  async function saveBrand() {
    if (!domain.trim()) { setError('Please enter your brand domain.'); return }
    if (!targetUrl.trim()) { setError('Please enter your site URL.'); return }
    setSaving(true)
    try {
      await service.saveSetupConfig(domain.trim(), targetUrl.trim(), brandType, brandName.trim())
      next()
    } catch (err) {
      setError(describe(err, 'Saving your brand'))
      console.error('[Palomar Monitor] saveBrand failed', err)
    } finally {
      setSaving(false)
    }
  }

  async function savePersona() {
    setSaving(true)
    setError('')
    try {
      await service.savePersonaConfig(personaRole, personaProblem, personaSegment)
      next()
    } catch (err) {
      setError(describe(err, 'Saving your audience details'))
      console.error('[Palomar Monitor] savePersona failed', err)
    } finally {
      setSaving(false)
    }
  }

  async function saveScanMode() {
    setSaving(true)
    setError('')
    try {
      await service.saveScanMode(scanMode)
      next()
    } catch (err) {
      setError(describe(err, 'Saving your scan mode'))
      console.error('[Palomar Monitor] saveScanMode failed', err)
    } finally {
      setSaving(false)
    }
  }

  async function addCompetitor() {
    if (!newCompName.trim() || !newCompDomain.trim()) {
      setError('Enter both a name and domain for the competitor.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const created = await service.addCompetitor(newCompName.trim(), newCompDomain.trim(), domain)
      setCompetitors((prev: Competitor[]) => [...prev, {
        id: created.id?.value || created.id,
        name:   newCompName.trim(),
        domain: newCompDomain.trim(),
      }])
      setNewCompName('')
      setNewCompDomain('')
      compNameRef.current?.focus()
    } catch (err) {
      setError(describe(err, 'Adding the competitor'))
      console.error('[Palomar Monitor] addCompetitor failed', err)
    } finally {
      setSaving(false)
    }
  }

  async function removeCompetitor(recordId: string) {
    try {
      await service.deleteCompetitor(recordId)
      setCompetitors((prev: Competitor[]) => prev.filter((c: Competitor) => c.id !== recordId))
    } catch (err) {
      setError(describe(err, 'Removing the competitor'))
      console.error('[Palomar Monitor] removeCompetitor failed', err)
    }
  }

  function addKeyword() {
    if (!newKw.trim()) { setError('Enter a keyword.'); return }
    if (keywords.some((k: Keyword) => k.text.toLowerCase() === newKw.trim().toLowerCase())) {
      setError('That keyword is already in the list.')
      return
    }
    setKeywords((prev: Keyword[]) => [...prev, { text: newKw.trim(), priority: newKwPriority, customQuery: newKwCustomQuery.trim() }])
    setNewKw('')
    setNewKwCustomQuery('')
    setError('')
    kwRef.current?.focus()
  }

  function removeKeyword(text: string) {
    setKeywords((prev: Keyword[]) => prev.filter((k: Keyword) => k.text !== text))
  }

  async function finish() {
    setSaving(true)
    setError('')
    try {
      // Save all keywords
      await Promise.all(keywords.map((k: Keyword) =>
        service.addKeyword(k.text, k.priority, k.customQuery, domain)))
      await service.completeSetup()
      next()
    } catch (err) {
      setError(describe(err, 'Saving your keywords'))
      console.error('[Palomar Monitor] finish failed', err)
    } finally {
      setSaving(false)
    }
  }

  async function connectScanner() {
    if (!contactEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setScannerError('Enter a valid contact email.')
      return
    }
    setScannerConnecting(true)
    setScannerError('')
    try {
      const customerId  = window.location.hostname.split('.')[0]
      // Address comes from api_base, not a literal. See DVIService.getApiBase.
      const apiBase = await service.getApiBase()
      const resp = await service.apiFetch(`${apiBase}/provision`, {
        method: 'POST',
        body: JSON.stringify({
          customer_id:         customerId,
          brand_domain:        domain.trim(),
          brand_name:          brandName.trim() || undefined,
          site_url:            targetUrl.trim() || undefined,
          brand_type:          brandType,
          persona_role:        personaRole.trim() || undefined,
          persona_problem:     personaProblem.trim() || undefined,
          persona_segment:     personaSegment.trim() || undefined,
          scan_mode:           scanMode,
          contact_email:       contactEmail.trim(),
          contact_name:        contactName.trim() || undefined,
          marketing_opt_in:    !marketingOptOut,
          marketing_notice_version: MARKETING_NOTICE_VERSION,
          contact_captured_at: new Date().toISOString(),
        }),
      })
      const body = await resp.json()
      if (!resp.ok || !body.ok) {
        setScannerError(body.error || 'Could not connect the scanner. Try again, or contact reporting@97thfloor.com.')
        return
      }
      // Split from the fetch above on purpose. Reaching this line means registering
      // SUCCEEDED and only persistence failed, so say that.
      try {
        // The api_key is returned ONCE and is not recoverable. If this write
        // fails the customer must re-register to get a new one, which is why the
        // message below says so rather than suggesting a retry.
        await service.saveScannerConfig(body.api_base, body.api_key)
      } catch (saveErr) {
        const detail = saveErr instanceof Error ? saveErr.message : String(saveErr)
        setScannerError(
          'The scanner registered, but the connection settings could not be saved, ' +
          'so scans cannot start. Confirm your user has the x_2352902_palmon.admin role, then ' +
          'press Connect Scanner again. ' +
          'Details: ' + (detail || 'no error message returned')
        )
        console.error('[Palomar Monitor] saveScannerConfig failed', saveErr)
        return
      }
      setScannerConnected(true)
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err)
      setScannerError('Could not reach Palomar Monitor — check your network and try again. Details: ' + detail)
      console.error('[Palomar Monitor] Connect Scanner failed', err)
    } finally {
      setScannerConnecting(false)
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="wizard">
      {/* Progress bar */}
      {!isFirst && !isLast && (
        <div className="wizard__progress">
          {STEPS.slice(1, -1).map((s, i) => (
            <div
              key={s}
              className={`wizard__progress-step ${step - 1 > i ? 'is-done' : ''} ${step - 1 === i ? 'is-active' : ''}`}
            >
              <div className="wizard__progress-dot">{step - 1 > i ? '✓' : i + 1}</div>
              <span className="wizard__progress-label">{STEP_LABELS[i + 1]}</span>
            </div>
          ))}
        </div>
      )}

      <div className="wizard__card">

        {/* ── Step 0: Welcome ── */}
        {currentStep === 'welcome' && (
          <div className="wizard__step">
            <div className="wizard__welcome-logo">Palomar Monitor</div>
            <h1 className="wizard__title">Welcome to Palomar Monitor</h1>
            <p className="wizard__subtitle">
              Digital Visibility Intelligence — track your brand across AI engines and search.
            </p>
            <p className="wizard__body">
              This wizard takes about 2 minutes. You'll set up your brand domain, add competitors, and pick the first keywords you want to track. Your dashboard will be ready as soon as your first scan runs.
            </p>
            <div className="wizard__actions wizard__actions--center">
              <button className="wizard__btn wizard__btn--primary" onClick={next}>
                Get started →
              </button>
            </div>
          </div>
        )}

        {/* ── Step 1: Brand ── */}
        {currentStep === 'brand' && (
          <div className="wizard__step">
            <h2 className="wizard__title">Your Brand</h2>
            <p className="wizard__body">
              Tell us which domain to track. Palomar Monitor monitors AI citations for this domain and measures your site for speed and technical SEO.
            </p>
            <div className="wizard__field">
              <label className="wizard__label">Brand domain <span className="wizard__required">*</span></label>
              <input
                ref={domainRef}
                className="wizard__input"
                type="text"
                placeholder="97thfloor.com"
                aria-label="Brand domain"
                value={domain}
                onChange={e => setDomain(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveBrand()}
                autoFocus
              />
              <span className="wizard__hint">No https:// — just the domain</span>
            </div>
            <div className="wizard__field">
              <label className="wizard__label">Site URL to measure <span className="wizard__required">*</span></label>
              <input
                className="wizard__input"
                type="text"
                placeholder="https://97thfloor.com"
                aria-label="Site URL to measure"
                value={targetUrl}
                onChange={e => setTargetUrl(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveBrand()}
              />
              <span className="wizard__hint">Full URL including https://</span>
            </div>
            <div className="wizard__field">
              <label className="wizard__label">Brand name</label>
              <input
                className="wizard__input"
                type="text"
                placeholder="97th Floor"
                aria-label="Brand name"
                value={brandName}
                onChange={e => setBrandName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveBrand()}
              />
              <span className="wizard__hint">Display name shown on your dashboard. Optional — defaults to the domain.</span>
            </div>
            <div className="wizard__field">
              <label className="wizard__label">Brand type</label>
              <select
                className="wizard__input"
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
              <span className="wizard__hint">Tailors AI engine queries to your industry for more relevant citations</span>
            </div>
            {error && <p className="wizard__error" role="alert">{error}</p>}
            <div className="wizard__actions">
              <button className="wizard__btn wizard__btn--ghost" onClick={back}>← Back</button>
              <button className="wizard__btn wizard__btn--primary" onClick={saveBrand} disabled={saving}>
                {saving ? 'Saving…' : 'Next →'}
              </button>
            </div>
          </div>
        )}

        {/* ── Step 2: Ideal Customer (persona) ── */}
        {currentStep === 'persona' && (
          <div className="wizard__step">
            <h2 className="wizard__title">Your Ideal Customer</h2>
            <p className="wizard__body">
              Palomar Monitor asks AI engines the questions your real buyers would ask — not generic keyword searches. These three answers shape those questions. You can refine them later in Scan Settings.
            </p>
            <div className="wizard__field">
              <label className="wizard__label">Who buys your product or service?</label>
              <input
                className="wizard__input"
                type="text"
                placeholder="e.g. VPs of Marketing at mid-market B2B SaaS companies"
                aria-label="Who buys your product or service"
                value={personaRole}
                onChange={e => setPersonaRole(e.target.value)}
                autoFocus
              />
              <span className="wizard__hint">Role, title, or context of your typical buyer</span>
            </div>
            <div className="wizard__field">
              <label className="wizard__label">What problem are they trying to solve when they find you?</label>
              <input
                className="wizard__input"
                type="text"
                placeholder="e.g. organic traffic is flat and they're invisible in AI search results"
                aria-label="What problem are they trying to solve"
                value={personaProblem}
                onChange={e => setPersonaProblem(e.target.value)}
              />
            </div>
            <div className="wizard__field">
              <label className="wizard__label">What market segment or region matters most?</label>
              <input
                className="wizard__input"
                type="text"
                placeholder="e.g. US enterprise and mid-market"
                aria-label="What market segment or region matters most"
                value={personaSegment}
                onChange={e => setPersonaSegment(e.target.value)}
              />
            </div>
            {error && <p className="wizard__error" role="alert">{error}</p>}
            <div className="wizard__actions">
              <button className="wizard__btn wizard__btn--ghost" onClick={back}>← Back</button>
              <button className="wizard__btn wizard__btn--ghost" onClick={next}>
                Skip for now
              </button>
              <button className="wizard__btn wizard__btn--primary" onClick={savePersona} disabled={saving}>
                {saving ? 'Saving…' : 'Next →'}
              </button>
            </div>
          </div>
        )}

        {/* ── Step 3: Scan Mode ── */}
        {currentStep === 'mode' && (
          <div className="wizard__step">
            <h2 className="wizard__title">Scan Mode</h2>
            <p className="wizard__body">
              How should Palomar Monitor phrase its questions week over week? You can change this later in Scan Settings — but switching resets your scoring baseline.
            </p>
            <div className="wizard__mode-options">
              <button
                type="button"
                className={`wizard__mode-card ${scanMode === 'track' ? 'is-selected' : ''}`}
                onClick={() => setScanMode('track')}
                aria-pressed={scanMode === 'track'}
              >
                <span className="wizard__mode-name">Track <span className="wizard__mode-badge">Recommended</span></span>
                <span className="wizard__mode-desc">
                  Questions are generated once and reused verbatim every scan. Week-over-week score changes reflect real market movement — precise deltas.
                </span>
              </button>
              <button
                type="button"
                className={`wizard__mode-card ${scanMode === 'explore' ? 'is-selected' : ''}`}
                onClick={() => setScanMode('explore')}
                aria-pressed={scanMode === 'explore'}
              >
                <span className="wizard__mode-name">Explore</span>
                <span className="wizard__mode-desc">
                  Questions are rephrased every scan to probe more of the ways buyers ask. Broader discovery, but score trends are directional, not precise.
                </span>
              </button>
            </div>
            {error && <p className="wizard__error" role="alert">{error}</p>}
            <div className="wizard__actions">
              <button className="wizard__btn wizard__btn--ghost" onClick={back}>← Back</button>
              <button className="wizard__btn wizard__btn--primary" onClick={saveScanMode} disabled={saving}>
                {saving ? 'Saving…' : 'Next →'}
              </button>
            </div>
          </div>
        )}

        {/* ── Step 4: Competitors ── */}
        {currentStep === 'competitors' && (
          <div className="wizard__step">
            <h2 className="wizard__title">Competitors</h2>
            <p className="wizard__body">
              Add the brands you want to track in share-of-voice reports. You can add more later from the dashboard.
            </p>

            {competitors.length > 0 && (
              <ul className="wizard__comp-list">
                {competitors.map((c: Competitor) => (
                  <li key={c.id} className="wizard__comp-row">
                    <div className="wizard__comp-info">
                      <span className="wizard__comp-name">{c.name}</span>
                      <span className="wizard__comp-domain">{c.domain}</span>
                    </div>
                    <button
                      className="wizard__comp-remove"
                      onClick={() => removeCompetitor(c.id)}
                      title="Remove"
                      aria-label="Remove competitor"
                    >✕</button>
                  </li>
                ))}
              </ul>
            )}

            <div className="wizard__comp-add">
              <input
                ref={compNameRef}
                className="wizard__input wizard__input--inline"
                type="text"
                placeholder="Competitor name"
                aria-label="Competitor name"
                value={newCompName}
                onChange={e => setNewCompName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addCompetitor()}
              />
              <input
                className="wizard__input wizard__input--inline"
                type="text"
                placeholder="domain.com"
                aria-label="Competitor domain"
                value={newCompDomain}
                onChange={e => setNewCompDomain(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addCompetitor()}
              />
              <button
                className="wizard__btn wizard__btn--add"
                onClick={addCompetitor}
                disabled={saving}
              >+ Add</button>
            </div>

            {error && <p className="wizard__error" role="alert">{error}</p>}
            <div className="wizard__actions">
              <button className="wizard__btn wizard__btn--ghost" onClick={back}>← Back</button>
              <button className="wizard__btn wizard__btn--ghost" onClick={next}>
                Skip for now
              </button>
              <button className="wizard__btn wizard__btn--primary" onClick={next}>
                Next →
              </button>
            </div>
          </div>
        )}

        {/* ── Step 5: Keywords ── */}

        {currentStep === 'keywords' && (
          <div className="wizard__step">
            <h2 className="wizard__title">Keywords</h2>
            <p className="wizard__body">
              Add the search terms you want to monitor. The scanner will check your AI engine citations and search rankings for each one. You can add more anytime from the Keywords tab.
            </p>

            {keywords.length > 0 && (
              <ul className="wizard__kw-list">
                {keywords.map((k: Keyword) => (
                  <li key={k.text} className="wizard__kw-row">
                    <span className="wizard__kw-text">
                      {k.text}
                      {k.customQuery && <span className="wizard__kw-custom" title={k.customQuery}> — “{k.customQuery}”</span>}
                    </span>
                    <span className={`wizard__kw-priority wizard__kw-priority--${k.priority}`}>{k.priority}</span>
                    <button className="wizard__comp-remove" onClick={() => removeKeyword(k.text)} title="Remove" aria-label="Remove keyword">✕</button>
                  </li>
                ))}
              </ul>
            )}

            <div className="wizard__kw-add">
              <input
                ref={kwRef}
                className="wizard__input wizard__input--kw"
                type="text"
                placeholder="e.g. seo agency chicago"
                aria-label="Keyword"
                value={newKw}
                onChange={e => setNewKw(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addKeyword()}
                autoFocus
              />
              <select
                className="wizard__select"
                aria-label="Keyword priority"
                value={newKwPriority}
                onChange={e => setNewKwPriority(e.target.value)}
              >
                {PRIORITY_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <button className="wizard__btn wizard__btn--add" onClick={addKeyword}>
                + Add
              </button>
            </div>
            <div className="wizard__field" style={{ marginTop: '0.5rem' }}>
              <input
                className="wizard__input"
                type="text"
                maxLength={500}
                placeholder="Custom question for this keyword (optional)"
                aria-label="Custom query for this keyword"
                value={newKwCustomQuery}
                onChange={e => setNewKwCustomQuery(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addKeyword()}
              />
              <span className="wizard__hint">
                The exact question Palomar Monitor asks AI engines for this keyword. Leave blank to let Palomar Monitor generate one in your buyer's voice.
              </span>
            </div>

            {error && <p className="wizard__error" role="alert">{error}</p>}
            <div className="wizard__actions">
              <button className="wizard__btn wizard__btn--ghost" onClick={back}>← Back</button>
              <button className="wizard__btn wizard__btn--ghost" onClick={() => { setKeywords([]); finish() }}>
                Skip for now
              </button>
              <button
                className="wizard__btn wizard__btn--primary"
                onClick={finish}
                disabled={saving || keywords.length === 0}
              >
                {saving ? 'Saving…' : 'Finish setup →'}
              </button>
            </div>
          </div>
        )}

        {/* ── Step 6: Connect Scanner ── */}
        {currentStep === 'scanner' && (
          <div className="wizard__step">
            <h2 className="wizard__title">Connect Scanner</h2>
            <p className="wizard__body">
              Connecting registers this installation with Palomar Monitor's scanner.
            </p>

            {scannerConnected ? (
              <div className="wizard__scanner-connected">
                <div className="wizard__done-check" style={{ width: 40, height: 40, fontSize: '1.1rem' }}>✓</div>
                <p className="wizard__body" style={{ color: 'var(--snx-color-text-primary)', fontWeight: 600 }}>
                  Connected. Your first scan starts automatically — results appear on the dashboard in about 5 to 10 minutes.
                </p>
              </div>
            ) : (
              <>
                <div className="wizard__field">
                  <label className="wizard__label">Your contact email <span className="wizard__required">*</span></label>
                  <input
                    className="wizard__input"
                    type="email"
                    placeholder="you@company.com"
                    aria-label="Contact email"
                    value={contactEmail}
                    onChange={e => setContactEmail(e.target.value)}
                    autoComplete="email"
                    autoFocus
                  />
                  <p className="wizard__body" style={{ fontSize: '0.85rem', marginTop: 4 }}>How 97th Floor reaches you about your Palomar Monitor account.</p>
                </div>
                <div className="wizard__field">
                  <label className="wizard__label">Your name</label>
                  <input
                    className="wizard__input"
                    type="text"
                    placeholder="Jane Doe"
                    aria-label="Your name"
                    value={contactName}
                    onChange={e => setContactName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
                <div className="wizard__field">
                  <label className="wizard__label" style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontWeight: 400 }}>
                    <input
                      type="checkbox"
                      checked={marketingOptOut}
                      onChange={e => setMarketingOptOut(e.target.checked)}
                      style={{ marginTop: 3 }}
                    />
                    <span>{MARKETING_REFUSAL_LABEL}</span>
                  </label>
                  <p className="wizard__body" style={{ fontSize: '0.8rem', marginTop: 4 }}>
                    {MARKETING_NOTICE_TEXT}{' '}
                    <button type="button" onClick={() => setShowPrivacy(true)} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--snx-color-accent, #e53e2e)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>Privacy Policy</button>
                  </p>
                </div>
                <PrivacyModal open={showPrivacy} onClose={() => setShowPrivacy(false)} />
                {scannerError && <p className="wizard__error" role="alert">{scannerError}</p>}
              </>
            )}

            <div className="wizard__actions">
              {!scannerConnected && (
                <button className="wizard__btn wizard__btn--ghost" onClick={back}>← Back</button>
              )}
              {scannerConnected ? (
                <button className="wizard__btn wizard__btn--primary" onClick={next}>
                  Next →
                </button>
              ) : (
                <button
                  className="wizard__btn wizard__btn--primary"
                  onClick={connectScanner}
                  disabled={scannerConnecting}
                >
                  {scannerConnecting ? 'Connecting…' : 'Connect Scanner'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── Step 7: Done ── */}
        {currentStep === 'done' && (
          <div className="wizard__step wizard__step--done">
            <div className="wizard__done-check">✓</div>
            <h2 className="wizard__title">You're all set!</h2>
            <p className="wizard__body">
              Palomar Monitor is configured and your scanner is connected. Your first scan will run automatically — visibility data will start appearing on your dashboard shortly.
            </p>
            <p className="wizard__body">
              You can update your brand, competitors, and keywords anytime from the Scan Settings tab.
            </p>
            <div className="wizard__actions wizard__actions--center">
              <button className="wizard__btn wizard__btn--primary" onClick={async () => {
                await service.completeSetup().catch(() => {})
                onComplete()
              }}>
                Open dashboard →
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
