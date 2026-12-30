import React, { useEffect, useState, useMemo, useRef } from 'react';
import { DVIService, isGuest } from './services/DVIService';
import { display, value, brandLabel as resolveBrandLabel, cleanDomain } from './utils/fields';
import ScoreDisplay from './components/ScoreDisplay';
import ScoreChart from './components/ScoreChart';
import CitationsView from './components/CitationsView';
import KeywordsView from './components/KeywordsView';
import ScoreCompositionPanel from './components/ScoreCompositionPanel';
import TasksView from './components/TasksView';
import NotificationsBadge from './components/NotificationsBadge';
import { SetupWizard } from './components/SetupWizard';
import { SettingsView } from './components/SettingsView';
import PalomarMonitorLogo from './components/PalomarMonitorLogo';
import { RIBBON_SRC, SKYLINE_SRC, FOOTER_LOGO_SRC } from './components/brandAssets';
import './app.css';

const ALL_TABS = [
  { id: 'overview', label: 'Overview', adminOnly: false },
  { id: 'citations', label: 'AI Visibility', adminOnly: false },
  { id: 'keywords', label: 'Keywords', adminOnly: false },
  { id: 'tasks', label: 'Recommendations', adminOnly: false },
  { id: 'settings', label: 'Scan Settings', adminOnly: true },
];

// No sign in screen: a ServiceNow user is already authenticated by the instance,
// and a visitor without a session gets the same dashboard, read-only.
export default function App() {
  const service = useMemo(() => new DVIService(), []);
  const guest = useMemo(isGuest, []);
  const [isDviAdmin, setIsDviAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [latestScores, setLatestScores] = useState(null);
  const [scoreHistory, setScoreHistory] = useState([]);
  const [keywordHistory, setKeywordHistory] = useState([]);
  const [keywords, setKeywords] = useState([]);
  const [suggestedKeywords, setSuggestedKeywords] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [citations, setCitations] = useState([]);
  const [competitors, setCompetitors] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  // Unconfigured until the config read proves otherwise. These are deliberately
  // two flags: `configLoaded` says we actually heard back, `setupComplete` says
  // what the answer was. Collapsing them means a failed read has to pretend to
  // be one answer or the other, and both lies are harmful — "complete" hides a
  // broken install behind a normal-looking dashboard, "incomplete" throws a
  // setup wizard at someone whose session merely expired.
  const [configLoaded, setConfigLoaded] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);
  const [licenseTier, setLicenseTier] = useState('premium' as 'free' | 'premium');
  const [brandDomain, setBrandDomain] = useState('');
  const [brandName, setBrandName] = useState('');
  // Persona-driven prompts: Explore-mode annotation + baseline-reset marker
  // for the score chart (PERSONA_PROMPTS_SPEC.md).
  const [scanMode, setScanMode] = useState('track' as 'track' | 'explore');
  const [baselineReset, setBaselineReset] = useState(null as { date: string; reason: string } | null);
  const [toastMessage, setToastMessage] = useState(null as string | null);
  const [loadError, setLoadError] = useState(null as string | null);
  // The scan job's own status, so a failed scan does not look like "no data yet".
  const [scanJobState, setScanJobState] = useState('');
  const [scanJobError, setScanJobError] = useState('');
  const [scanWarnings, setScanWarnings] = useState('');

  const toastTimerRef = useRef(null as any);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    // Clear any pending dismiss so a second toast within 4s gets its full
    // display time instead of being cut short by the first toast's timer.
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 4000);
  };
  // null = collapsed; 'aio' | 'seo' | 'both' = expanded
  const [activeComposition, setActiveComposition] = useState(null as 'aio' | 'seo' | 'both' | null);

  const handleScoreClick = (which: 'aio' | 'seo' | 'both') => {
    setActiveComposition((prev) => (prev === which ? null : which));
  };

  // Lazy-load users on first picker open. Cached for the rest of the session.
  const handleLoadUsers = async () => {
    if (users.length > 0) return; // already loaded
    try {
      const fetched = await service.getActiveUsers();
      setUsers(fetched);
    } catch (e) {
      console.error('Failed to load users:', e);
    }
  };

  // ---------------------------------------------------------------------------
  // AIO Highlights — computed from existing state for the Overview side-panel.
  // No extra fetch; everything below derives from citations + keywords.
  // ---------------------------------------------------------------------------
  const aioHighlights = useMemo(() => {
    // AIO Highlights describe YOUR brand's footprint — competitor co-mention
    // rows (recorded for share-of-voice) are excluded here.
    const brandCitations = citations.filter((c) => !value(c.competitor));
    const totalCitations = brandCitations.length;

    // Top engine = engine with the most citations
    const engineCounts = brandCitations.reduce((acc, c) => {
      const eng = value(c.ai_engine);
      if (eng) acc[eng] = (acc[eng] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const ENGINE_LABELS = {
      chatgpt: 'ChatGPT',
      claude: 'Claude',
      google_ai_mode: 'Google AI Mode',
      google_aio: 'Google AI Overviews',
    };
    const topEngineEntry = (Object.entries(engineCounts) as [string, number][])
      .sort((a, b) => b[1] - a[1])[0];
    const topEngine = topEngineEntry
      ? `${ENGINE_LABELS[topEngineEntry[0]] || topEngineEntry[0]} (${topEngineEntry[1]})`
      : '—';

    // Most-cited URL — extract hostname from cited_url
    const urlCounts = brandCitations.reduce((acc, c) => {
      const raw = value(c.cited_url);
      if (!raw) return acc;
      try {
        const host = new URL(raw).hostname.replace(/^www\./, '');
        acc[host] = (acc[host] || 0) + 1;
      } catch {
        /* skip malformed URLs */
      }
      return acc;
    }, {} as Record<string, number>);
    const topUrlEntry = (Object.entries(urlCounts) as [string, number][])
      .sort((a, b) => b[1] - a[1])[0];
    const topUrl = topUrlEntry ? topUrlEntry[0] : '—';

    // Keywords with AIO presence vs. total tracked
    const keywordsWithAio = keywords.filter(
      (k) => value(k.aio_presence) === 'true' || value(k.aio_presence) === '1'
    ).length;
    const totalKeywords = keywords.length;

    return { totalCitations, topEngine, topUrl, keywordsWithAio, totalKeywords };
  }, [citations, keywords]);

  // Optimistic task update with rollback on error.
  // updates: { state?, assigned_to?, assigned_to_display? }
  const handleTaskUpdate = async (recordId, updates) => {
    // Snapshot only the affected row. Rolling back a snapshot of the whole
    // list would clobber any other task edited while this PATCH was in flight.
    const originalTask = tasks.find((t) => value(t.id) === recordId);

    // Apply optimistic update to local state. The API returns fields in
    // {value, display_value} shape, so we mirror that for the optimistic copy.
    setTasks((prev) => prev.map((t) => {
      if (value(t.id) !== recordId) return t;
      const updated = { ...t };
      if ('state' in updates) {
        updated.state = { value: updates.state, display_value: updates.state };
      }
      if ('assigned_to' in updates) {
        updated.assigned_to = {
          value: updates.assigned_to || '',
          display_value: updates.assigned_to_display || '',
        };
      }
      return updated;
    }));

    // Fire the actual PATCH (or two if both fields changed)
    try {
      if ('state' in updates) {
        await service.updateTaskState(recordId, updates.state);
      }
      if ('assigned_to' in updates) {
        await service.updateTaskAssignee(recordId, updates.assigned_to || null);
      }
    } catch (e) {
      console.error('Task update failed, reverting');
      if (originalTask) {
        setTasks((prev) => prev.map((t) => (value(t.id) === recordId ? originalTask : t)));
      }
      showToast('Update failed — please try again.');
    }
  };

  const handleApproveKeyword = async (recordId) => {
    // Approving adds to the active set, so it honors the same tier cap as the
    // Add form (KeywordsView also disables the button — this is the backstop).
    const kwLimit = licenseTier === 'premium' ? 50 : 5;
    if (keywords.length >= kwLimit) {
      showToast(`Keyword limit reached (${kwLimit}) — deactivate a keyword${licenseTier === 'free' ? ' or upgrade' : ''} to approve more.`);
      return;
    }
    const approving = suggestedKeywords.find((k) => value(k.id) === recordId);
    setSuggestedKeywords((prev) => prev.filter((k) => value(k.id) !== recordId));
    try {
      const updated = await service.approveKeyword(recordId);
      setKeywords((prev) => [...prev, updated]);
    } catch (e) {
      console.error('Failed to approve keyword');
      if (approving) setSuggestedKeywords((prev) => [...prev, approving]);
      showToast('Failed to approve keyword — please try again.');
    }
  };

  const handleRejectKeyword = async (recordId) => {
    const rejecting = suggestedKeywords.find((k) => value(k.id) === recordId);
    setSuggestedKeywords((prev) => prev.filter((k) => value(k.id) !== recordId));
    try {
      await service.rejectKeyword(recordId);
    } catch (e) {
      console.error('Failed to reject keyword');
      if (rejecting) setSuggestedKeywords((prev) => [...prev, rejecting]);
      showToast('Failed to reject keyword — please try again.');
    }
  };

  const handleAddKeyword = async (keyword, priority) => {
    try {
      const created = await service.addKeyword(keyword, priority, '', brandDomain);
      setKeywords((prev) => [...prev, created]);
    } catch (e) {
      console.error('Failed to add keyword');
      showToast('Failed to add keyword — please try again.');
    }
  };

  const handleDeactivateKeyword = async (recordId) => {
    const deactivating = keywords.find((k) => value(k.id) === recordId);
    setKeywords((prev) => prev.filter((k) => value(k.id) !== recordId));
    try {
      await service.rejectKeyword(recordId);
    } catch (e) {
      console.error('Failed to deactivate keyword');
      if (deactivating) setKeywords((prev) => [...prev, deactivating]);
      showToast('Failed to deactivate keyword — please try again.');
    }
  };

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        // A visitor gets everything in one call. A signed in user loads the config first, so
        // scores/tasks can be scoped to the configured brand domain (rows are tagged per scan).
        const publicDashboard = guest ? await service.getPublicDashboard() : null;
        const config = publicDashboard ? publicDashboard.config : await service.getSetupConfig();
        setBrandDomain(config.domain || '');
        setBrandName(config.brandName || '');
        setScanJobState(config.scanJobState || '');
        setScanJobError(config.scanJobError || '');
        setScanWarnings(config.scanWarnings || '');
        const {
          scores, history, allKeywords, suggested, allTasks, allCitations,
          allCompetitors, tier, personaConfig, keywordHist,
        } = publicDashboard || await service.getDashboard(config.domain);

        setLatestScores(scores);
        setScoreHistory(history);
        setKeywords(allKeywords);
        setSuggestedKeywords(suggested);
        setTasks(allTasks);
        setCitations(allCitations);
        setCompetitors(allCompetitors);
        setSetupComplete(config.setupComplete);
        setConfigLoaded(true);
        setLicenseTier(tier);
        // Same payload as setupComplete, so the two can't disagree about
        // whether this user is allowed to finish setup.
        setIsDviAdmin(config.isAdmin);
        setScanMode(personaConfig.scanMode);
        setBaselineReset(personaConfig.baselineReset);
        setKeywordHistory(keywordHist);
      } catch (error) {
        console.error('Failed to load dashboard data:', error);
        // Distinguish a real failure from "no data yet" — otherwise a fetch
        // error or expired session renders the onboarding banner, which is
        // actively misleading. Sessions expire; every call then 401s.
        const msg = String((error && (error as any).message) || '');
        // Name the likely cause rather than blaming "the connection".
        setLoadError(
          guest
            ? "The dashboard data isn't available right now. Please try again later."
            : msg.includes('401')
            ? 'Palomar Monitor could not authenticate with its backend. Reload the page. If it persists, an administrator should check the backend API key in the app system properties.'
            : msg.includes('403')
              ? "You don't have access to Palomar Monitor's data. Ask your ServiceNow administrator to grant you a Palomar Monitor role."
              : /50\d/.test(msg)
                ? "Palomar Monitor couldn't read its configuration. An administrator should check the server logs and the database connection, then reload."
                : "Couldn't load dashboard data. Reload the page to try again — if the problem persists, contact your administrator."
        );
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, [service, guest]);

  if (loading) {
    return <div className="dashboard-loading">Loading dashboard...</div>;
  }

  // Only admins can complete the wizard (config writes require the Palomar Monitor admin role),
  // so read-only users skip it and land on the dashboard, which shows the
  // "ask your administrator" onboarding banner until setup is done.
  //
  // `configLoaded` gates this too: if the config read failed we don't know
  // whether setup is done or who this user is, so we fall through to the
  // dashboard, which renders the load-error banner instead of guessing.
  if (configLoaded && !setupComplete && isDviAdmin) {
    return (
      <SetupWizard
        service={service}
        onComplete={() => setSetupComplete(true)}
      />
    );
  }

  return (
    <div className="dashboard" style={{ fontFamily: "var(--snx-font-body)" }}>
      {toastMessage && (
        <div className="dashboard__toast" role="alert">{toastMessage}</div>
      )}
      <header className="dashboard__header">
        <div className="dashboard__header-ribbon-wrap" aria-hidden="true">
          <img className="dashboard__header-ribbon" src={RIBBON_SRC} alt="" />
        </div>
        <div className="dashboard__header-text">
          <PalomarMonitorLogo height={44} />
          <p className="dashboard__subtitle" style={{ marginTop: '1rem' }}>
            Track your visibility across AI engines and search — a 97th Floor product
          </p>
        </div>
        <div className="dashboard__header-actions">
          <NotificationsBadge
            tasks={tasks}
            onTaskClick={() => setActiveTab('tasks')}
          />
        </div>
      </header>

      {/* Load-failure banner — shown on every tab so a fetch error or expired
        * session never masquerades as "no scan data yet". */}
      {loadError && (
        <section className="dashboard__load-error" role="alert">
          {loadError}
        </section>
      )}

      {/* Scan-job failure banner. The scheduled job records why a scan could not
        * run; before this the properties were written and never read, so a
        * stalled scan was indistinguishable from a brand-new install. */}
      {isDviAdmin && scanJobState === 'failed' && scanJobError && (
        <section className="dashboard__load-error" role="alert">
          <strong>The last scan did not complete.</strong> {scanJobError}
        </section>
      )}

      {/* Partial-scan banner. A scan that only half ran used to render exactly
        * like a complete one: on 2026-08-31 ChatGPT failed on every keyword and
        * the dashboard showed the resulting score with nothing to say so, which
        * also means the trend line compares it against complete scans as though
        * they measured the same thing. Shown to everyone, not just admins —
        * anyone reading the number needs to know what it is missing. */}
      {scanWarnings && (
        <section className="dashboard__scan-warning" role="status">
          <strong>This score is from a partial scan.</strong> {scanWarnings}
        </section>
      )}

      {/* Tab strip */}
      <nav className="dashboard__tabs" role="tablist">
        {ALL_TABS.filter(tab => !tab.adminOnly || isDviAdmin).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`dashboard__tab ${activeTab === tab.id ? 'is-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="dashboard__content">
        {activeTab === 'overview' && (
          <>
            {/* Currently-tracking strip — names the brand this dashboard
              * reports on. Renders only when a brand is configured; shows the
              * friendly name with the domain as a secondary line when both
              * exist (domain alone when no name is set). */}
            {(brandName.trim() || brandDomain.trim()) && (
              <section className="dashboard__tracking">
                <span className="dashboard__tracking-label">Currently tracking</span>
                <span className="dashboard__tracking-brand">{resolveBrandLabel(brandName, brandDomain)}</span>
                {brandName.trim() && cleanDomain(brandDomain) && (
                  <span className="dashboard__tracking-domain">{cleanDomain(brandDomain)}</span>
                )}
              </section>
            )}

            {/* Onboarding banner — shown only before the first scan has run
              * (and never when the empty state is really a load failure).
              *
              * This is the FIRST THING anyone sees on a fresh install: the app ships no sample data, so an
              * empty dashboard is the expected initial state rather than a
              * fault. The copy has to say so plainly — an unexplained blank
              * dashboard reads as a broken app. */}
            {!latestScores && !loading && !loadError && (
              <section className="onboarding-banner">
                <div className="onboarding-banner__icon">🚀</div>
                <div className="onboarding-banner__body">
                  <h2 className="onboarding-banner__title">Welcome to Palomar Monitor</h2>
                  {isDviAdmin ? (
                    <>
                      <p className="onboarding-banner__text">
                        This dashboard is empty because Palomar Monitor has not scanned your brand yet — that
                        is expected on a new install. Palomar Monitor reports on data gathered by its
                        scanner, so there is nothing to show until the first scan completes.
                        Three steps to start it:
                      </p>
                      <ol className="onboarding-banner__steps">
                        <li><strong>Add your team</strong> — in ServiceNow, grant the <code>x_2352902_palmon.user</code> role to viewers and <code>x_2352902_palmon.admin</code> to anyone who changes settings.</li>
                        <li><strong>Add keywords</strong> — go to the Keywords tab and add the search terms you want to track.</li>
                        <li><strong>Connect the scanner</strong> — open Scan Settings and set your brand domain and connect the scanner.</li>
                      </ol>
                      <p className="onboarding-banner__text">
                        Your first scan starts automatically as soon as the scanner is connected and at
                        least one keyword is active — you do not need to trigger it. Scores and
                        citations appear here on their own, typically within a few minutes. After that,
                        Palomar Monitor rescans every week.
                      </p>
                      <p className="onboarding-banner__docs">
                        Need help, or want us to run a scan for you? Contact{' '}
                        <a href="mailto:reporting@97thfloor.com">reporting@97thfloor.com</a>.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="onboarding-banner__text">
                        Your Palomar Monitor dashboard is almost ready. Palomar Monitor reports on data gathered by its
                        scanner, and no scan has run yet — ask your administrator to
                        finish connecting the scanner in Scan Settings. Visibility data appears here
                        automatically once the first scan completes.
                      </p>
                      <p className="onboarding-banner__docs">
                        Questions? Contact <a href="mailto:reporting@97thfloor.com">reporting@97thfloor.com</a>.
                      </p>
                    </>
                  )}
                </div>
              </section>
            )}
            {/* Score Displays Row — click any score to expand its composition breakdown */}
            <section className="dashboard__scores">
              <button
                className={`score-display-btn ${activeComposition === 'both' ? 'is-active' : ''}`}
                onClick={() => handleScoreClick('both')}
                aria-expanded={activeComposition === 'both'}
                title="Click to see score breakdown"
              >
                <ScoreDisplay
                  score={latestScores ? value(latestScores.overall_score) : '--'}
                  label="Overall Score"
                  size="large"
                  trend={latestScores ? value(latestScores.trend) : null}
                  color="#e53e2e"
                  activeColor={activeComposition === 'both' ? '#e53e2e' : null}
                />
              </button>
              <button
                className={`score-display-btn ${activeComposition === 'aio' ? 'is-active' : ''}`}
                onClick={() => handleScoreClick('aio')}
                aria-expanded={activeComposition === 'aio'}
                title="Click to see AIO breakdown"
              >
                <ScoreDisplay
                  score={latestScores ? value(latestScores.aio_score) : '--'}
                  label="AIO Score"
                  size="large"
                  color="#dc7906"
                  activeColor={activeComposition === 'aio' ? '#dc7906' : null}
                />
              </button>
              <button
                className={`score-display-btn ${activeComposition === 'seo' ? 'is-active' : ''}`}
                onClick={() => handleScoreClick('seo')}
                aria-expanded={activeComposition === 'seo'}
                title="Click to see SEO breakdown"
              >
                <ScoreDisplay
                  score={latestScores ? value(latestScores.seo_score) : '--'}
                  label="SEO Score"
                  size="large"
                  color="#ecaa17"
                  activeColor={activeComposition === 'seo' ? '#ecaa17' : null}
                />
              </button>
            </section>

            {/* Score composition panel — expands below scores on click */}
            {activeComposition && (
              <ScoreCompositionPanel
                citations={citations}
                keywords={keywords}
                show={activeComposition}
                latestScore={latestScores}
              />
            )}

            {/* Chart + AIO Highlights — 1/3 panel left, 2/3 chart right */}
            <section className="dashboard__chart-row">
              <div className="dashboard__aio-highlights">
                <h2 className="dashboard__section-title">AIO Highlights</h2>
                <div className="aio-highlight">
                  <div className="aio-highlight__label">Total Citations</div>
                  <div className="aio-highlight__value" style={{ color: '#dc7906' }}>
                    {aioHighlights.totalCitations}
                  </div>
                </div>
                <div className="aio-highlight">
                  <div className="aio-highlight__label">Top Engine</div>
                  <div className="aio-highlight__value" style={{ color: '#dc7906' }}>
                    {aioHighlights.topEngine}
                  </div>
                </div>
                <div className="aio-highlight">
                  <div className="aio-highlight__label">Most Cited URL</div>
                  <div className="aio-highlight__value aio-highlight__value--url" style={{ color: '#dc7906' }}>
                    {aioHighlights.topUrl}
                  </div>
                </div>
                <div className="aio-highlight">
                  <div className="aio-highlight__label">Keywords with AIO</div>
                  <div className="aio-highlight__value" style={{ color: '#dc7906' }}>
                    {aioHighlights.keywordsWithAio}
                    <span className="aio-highlight__sub">
                      {' '}
                      / {aioHighlights.totalKeywords}
                    </span>
                  </div>
                </div>
              </div>
              <div className="dashboard__chart">
                <ScoreChart scoreHistory={scoreHistory} scanMode={scanMode} baselineReset={baselineReset} />
              </div>
            </section>

            {/* Data Tables Row */}
            <section className="dashboard__tables">
              <div className="dashboard__table-container">
                <h2 className="dashboard__section-title">Top Keywords by Priority</h2>
                <div className="dashboard__keywords-table">
                  {keywords.length > 0 ? (
                    <table className="keywords-table">
                      <thead>
                        <tr>
                          <th scope="col">Keyword</th>
                          <th scope="col">Rank</th>
                          <th scope="col">Priority</th>
                          <th scope="col">Volume</th>
                          <th scope="col">AIO</th>
                        </tr>
                      </thead>
                      <tbody>
                        {keywords.slice(0, 10).map((keyword, index) => (
                          <tr key={value(keyword.id)}>
                            <td className="keyword-text">{display(keyword.keyword)}</td>
                            <td>{display(keyword.rank_position) || '—'}</td>
                            <td>
                              <span className={`priority-badge priority-${value(keyword.priority)}`}>
                                {display(keyword.priority)}
                              </span>
                            </td>
                            <td>{display(keyword.monthly_volume)}</td>
                            <td>
                              <span className={`aio-status ${value(keyword.aio_presence) === 'true' ? 'present' : 'absent'}`}>
                                {value(keyword.aio_presence) === 'true' ? '✓' : '✗'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="empty-state">No keywords found</div>
                  )}
                </div>
              </div>

              <div className="dashboard__table-container">
                <h2 className="dashboard__section-title">Open Recommendations</h2>
                <div className="dashboard__tasks-list">
                  {tasks.filter(t => value(t.state) === 'open').length > 0 ? (
                    <div className="tasks-list">
                      {tasks.filter(t => value(t.state) === 'open').map((task, index) => (
                        <div key={value(task.id)} className="task-item">
                          <div className="task-header">
                            <span
                              className="task-type"
                              style={{
                                backgroundColor: value(task.task_type) === 'seo_optimization' ? 'rgba(90,112,72,0.20)'
                                  : value(task.task_type) === 'ai_optimization' ? 'rgba(229,62,46,0.14)'
                                  : value(task.task_type) === 'content_update' ? 'rgba(220,121,6,0.14)'
                                  : value(task.task_type) === 'keyword_research' ? 'rgba(236,170,23,0.20)'
                                  : 'rgba(10,23,23,0.08)',
                                color: value(task.task_type) === 'seo_optimization' ? '#5a7048'
                                  : value(task.task_type) === 'ai_optimization' ? '#c73628'
                                  : value(task.task_type) === 'content_update' ? '#a85a06'
                                  : value(task.task_type) === 'keyword_research' ? '#8a6410'
                                  : '#2b3c40',
                              }}
                            >
                              {display(task.task_type)}
                            </span>
                            <span className={`impact-badge impact-${value(task.impact_estimate)}`}>
                              {display(task.impact_estimate)}
                            </span>
                          </div>
                          <div className="task-recommendation">
                            {display(task.recommendation)}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state">No open tasks</div>
                  )}
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'keywords' && (
          <KeywordsView
            keywords={keywords}
            suggestedKeywords={suggestedKeywords}
            citations={citations}
            competitors={competitors}
            onApprove={handleApproveKeyword}
            onReject={handleRejectKeyword}
            onAdd={guest ? null : handleAddKeyword}
            onDeactivate={guest ? null : handleDeactivateKeyword}
            licenseTier={licenseTier}
            service={guest ? null : service}
            latestScore={latestScores}
            keywordHistory={keywordHistory}
          />
        )}

        {activeTab === 'citations' && (
          <CitationsView citations={citations} competitors={competitors} scoreHistory={scoreHistory} licenseTier={licenseTier} keywords={keywords} brandDomain={brandDomain} brandName={brandName} />
        )}

        {activeTab === 'tasks' && (
          <TasksView
            tasks={tasks}
            users={users}
            onLoadUsers={handleLoadUsers}
            onTaskUpdate={handleTaskUpdate}
            readOnly={guest}
          />
        )}

        {activeTab === 'settings' && isDviAdmin && (
          <SettingsView service={service} licenseTier={licenseTier} />
        )}
      </main>

      <footer className="dashboard__footer">
        <div
          className="dashboard__footer-sky"
          style={{ backgroundImage: `linear-gradient(to bottom, rgba(250,250,245,1) 0%, rgba(250,250,245,0.55) 18%, rgba(250,250,245,0) 55%), url(${SKYLINE_SRC})` }}
        >
          <div className="dashboard__footer-brand">
            <img className="dashboard__footer-logo" src={FOOTER_LOGO_SRC} alt="97th Floor" />
            <span className="dashboard__footer-brand-tag">Elevating People and Brands We Believe In</span>
          </div>
          <div className="dashboard__footer-stripe">
            <span className="dashboard__footer-product">Palomar Monitor</span>
            <span className="dashboard__footer-sep">·</span>
            <span>For help, contact <a href="mailto:reporting@97thfloor.com">reporting@97thfloor.com</a></span>
            <span className="dashboard__footer-sep">·</span>
            <span>© 2026 97th Floor. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
