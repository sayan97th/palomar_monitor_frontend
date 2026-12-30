import React, { useMemo, useState } from 'react';
import { display, value } from '../utils/fields';
import UserPicker from './UserPicker';
import './TasksView.css';

const STATE_ORDER = ['open', 'in_progress', 'resolved'];
const STATE_LABELS = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
};

const IMPACT_ORDER = ['high', 'medium', 'low'];
const IMPACT_LABELS = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const TYPE_ORDER = [
  'seo_optimization',
  'content_update',
  'keyword_research',
  'technical_audit',
  'ai_optimization',
];
const TYPE_LABELS = {
  seo_optimization: 'SEO Optimization',
  content_update: 'Content Update',
  keyword_research: 'Keyword Research',
  technical_audit: 'Technical Audit',
  ai_optimization: 'AI Optimization',
};

export default function TasksView({
  tasks,
  users = [],
  onLoadUsers,
  onTaskUpdate,
  readOnly = false,
}) {
  const [stateFilter, setStateFilter] = useState('open'); // default to "open" — the actionable view
  const [impactFilter, setImpactFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [pickerOpenForTaskId, setPickerOpenForTaskId] = useState(null);
  const [pendingUpdate, setPendingUpdate] = useState({}); // { [recordId]: true } during in-flight PATCH

  const openPicker = async (taskRecordId) => {
    // Load users on first open if parent hasn't yet
    if (onLoadUsers && (!users || users.length === 0)) {
      await onLoadUsers();
    }
    setPickerOpenForTaskId(taskRecordId);
  };

  const handleStateChange = async (task, newState) => {
    const recordId = value(task.id);
    setPendingUpdate((p) => ({ ...p, [recordId]: true }));
    try {
      await onTaskUpdate(recordId, { state: newState });
    } finally {
      setPendingUpdate((p) => {
        const next = { ...p };
        delete next[recordId];
        return next;
      });
    }
  };

  const handleAssigneeChange = async (task, user) => {
    const recordId = value(task.id);
    setPickerOpenForTaskId(null);
    setPendingUpdate((p) => ({ ...p, [recordId]: true }));
    try {
      // user is null for unassign, or the full user record otherwise
      await onTaskUpdate(recordId, {
        assigned_to: user ? value(user.id) : '',
        assigned_to_display: user ? display(user.name) : '',
      });
    } finally {
      setPendingUpdate((p) => {
        const next = { ...p };
        delete next[recordId];
        return next;
      });
    }
  };

  // Stats — recomputed only when the underlying task list changes
  const stats = useMemo(() => {
    const total = tasks.length;
    const byState = STATE_ORDER.reduce((acc, key) => {
      acc[key] = tasks.filter((t) => value(t.state) === key).length;
      return acc;
    }, {} as Record<string, number>);
    const byImpact = IMPACT_ORDER.reduce((acc, key) => {
      acc[key] = tasks.filter((t) => value(t.impact_estimate) === key).length;
      return acc;
    }, {} as Record<string, number>);
    const byType = TYPE_ORDER.reduce((acc, key) => {
      acc[key] = tasks.filter((t) => value(t.task_type) === key).length;
      return acc;
    }, {} as Record<string, number>);

    // High-impact open count is the headline "do something" number
    const highImpactOpen = tasks.filter(
      (t) => value(t.state) === 'open' && value(t.impact_estimate) === 'high'
    ).length;

    return { total, byState, byImpact, byType, highImpactOpen };
  }, [tasks]);

  // Apply all three filters
  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (stateFilter !== 'all' && value(t.state) !== stateFilter) return false;
      if (impactFilter !== 'all' && value(t.impact_estimate) !== impactFilter) return false;
      if (typeFilter !== 'all' && value(t.task_type) !== typeFilter) return false;
      return true;
    });
  }, [tasks, stateFilter, impactFilter, typeFilter]);

  if (!tasks || tasks.length === 0) {
    return <div className="empty-state">No tasks recorded yet</div>;
  }

  return (
    <div className="tasks-view">
      {/* Summary stats — clickable to set the state filter */}
      <section className="tasks-stats">
        <button
          className={`tasks-stat ${stateFilter === 'open' && impactFilter === 'all' ? 'is-active' : ''}`}
          onClick={() => {
            // Toggle: if already open-only, clear back to all
            const isCurrent = stateFilter === 'open' && impactFilter === 'all';
            setStateFilter(isCurrent ? 'all' : 'open');
            setImpactFilter('all');
          }}
          type="button"
        >
          <div className="tasks-stat__value">{stats.byState.open}</div>
          <div className="tasks-stat__label">Open</div>
        </button>
        <button
          className={`tasks-stat ${stateFilter === 'in_progress' ? 'is-active' : ''}`}
          onClick={() => {
            const isCurrent = stateFilter === 'in_progress';
            setStateFilter(isCurrent ? 'all' : 'in_progress');
          }}
          type="button"
        >
          <div className="tasks-stat__value">{stats.byState.in_progress}</div>
          <div className="tasks-stat__label">In Progress</div>
        </button>
        <button
          className={`tasks-stat ${stateFilter === 'resolved' ? 'is-active' : ''}`}
          onClick={() => {
            const isCurrent = stateFilter === 'resolved';
            setStateFilter(isCurrent ? 'all' : 'resolved');
          }}
          type="button"
        >
          <div className="tasks-stat__value">{stats.byState.resolved}</div>
          <div className="tasks-stat__label">Resolved</div>
        </button>
        {(() => {
          // Tier the high-impact open count so the card communicates urgency:
          //   0-5   = "ok" (green)
          //   6-15  = "warning" (amber)
          //   16+   = "critical" (red)
          // When zero, swap the label for a positive "all clear" message.
          const hi = stats.highImpactOpen;
          const tier =
            hi === 0
              ? 'tier-clear'
              : hi <= 5
              ? 'tier-ok'
              : hi <= 15
              ? 'tier-warning'
              : 'tier-critical';
          const label =
            hi === 0
              ? 'All Clear — No urgent tasks'
              : 'High-Impact Open';
          const isActive =
            stateFilter === 'open' && impactFilter === 'high';
          return (
            <button
              className={`tasks-stat tasks-stat--highlight ${isActive ? 'is-active' : ''}`}
              style={{
                borderColor: isActive ? '#c73628' : undefined,
                backgroundColor: isActive ? 'rgba(229,62,46,0.10)' : undefined,
                boxShadow: isActive ? '0 0 0 2px #c73628' : 'none',
              }}
              onClick={() => {
                const isCurrent =
                  stateFilter === 'open' && impactFilter === 'high';
                if (isCurrent) {
                  setStateFilter('all');
                  setImpactFilter('all');
                } else {
                  setStateFilter('open');
                  setImpactFilter('high');
                }
              }}
              type="button"
              disabled={hi === 0}
              title={hi === 0 ? 'No high-impact tasks to filter' : undefined}
            >
              <div className="tasks-stat__value" style={{ color: hi === 0 ? 'var(--snx-color-text-secondary)' : '#e53e2e' }}>{hi}</div>
              <div className="tasks-stat__label">{label}</div>
            </button>
          );
        })()}
      </section>

      {/* Filter bar — state filter handled by the clickable stat cards above */}
      <section className="tasks-filters">
        <div className="tasks-filter-group">
          <span className="tasks-filter__label">Impact:</span>
          <button
            className={`tasks-filter__btn ${impactFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setImpactFilter('all')}
          >
            All
          </button>
          {IMPACT_ORDER.map((key) => (
            <button
              key={key}
              className={`tasks-filter__btn ${impactFilter === key ? 'is-active' : ''}`}
              onClick={() => setImpactFilter(key)}
            >
              {IMPACT_LABELS[key]} ({stats.byImpact[key]})
            </button>
          ))}
        </div>

        <div className="tasks-filter-group">
          <span className="tasks-filter__label">Type:</span>
          <button
            className={`tasks-filter__btn ${typeFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setTypeFilter('all')}
          >
            All
          </button>
          {TYPE_ORDER.map((key) => (
            <button
              key={key}
              className={`tasks-filter__btn ${typeFilter === key ? 'is-active' : ''}`}
              onClick={() => setTypeFilter(key)}
            >
              {TYPE_LABELS[key]} ({stats.byType[key]})
            </button>
          ))}
        </div>
      </section>

      {/* Task cards */}
      <section className="tasks-grid">
        {filtered.length === 0 ? (
          <div className="empty-state">No tasks match these filters</div>
        ) : (
          filtered.map((t) => {
            const state = value(t.state);
            const impact = value(t.impact_estimate);
            const type = value(t.task_type);
            const taskRecordId = value(t.id);
            const assigneeRecordId = value(t.assigned_to);
            const assigneeName = display(t.assigned_to);
            const isPending = !!pendingUpdate[taskRecordId];
            const isPickerOpen = pickerOpenForTaskId === taskRecordId;

            return (
              <article
                key={taskRecordId}
                className={`task-card task-card--${state} ${
                  isPending ? 'is-pending' : ''
                }`}
              >
                <header className="task-card__header">
                  <span
                    className="task-type"
                    style={{
                      backgroundColor: type === 'seo_optimization' ? 'rgba(90,112,72,0.20)'
                        : type === 'ai_optimization' ? 'rgba(229,62,46,0.14)'
                        : type === 'content_update' ? 'rgba(220,121,6,0.14)'
                        : type === 'keyword_research' ? 'rgba(236,170,23,0.20)'
                        : 'rgba(10,23,23,0.08)',
                      color: type === 'seo_optimization' ? '#5a7048'
                        : type === 'ai_optimization' ? '#c73628'
                        : type === 'content_update' ? '#a85a06'
                        : type === 'keyword_research' ? '#8a6410'
                        : '#2b3c40',
                    }}
                  >
                    {display(t.task_type) || TYPE_LABELS[type] || '—'}
                  </span>
                  <div className="task-card__header-right">
                    <span className={`impact-badge impact-${impact}`}>
                      {IMPACT_LABELS[impact] || display(t.impact_estimate) || '—'} impact
                    </span>
                    <span className={`state-badge state-${state}`}>
                      {STATE_LABELS[state] || display(t.state) || '—'}
                    </span>
                  </div>
                </header>
                <div className="task-card__body">
                  {display(t.recommendation) || (
                    <span className="muted">No recommendation provided</span>
                  )}
                </div>

                {/* Assignee and actions. A visitor without a session cannot change tasks,
                  * and is not told who they are assigned to. */}
                {!readOnly && (<>
                <div className="task-card__assignee">
                  <span className="task-card__assignee-label">
                    Assigned to:
                  </span>
                  <span className="task-card__assignee-name">
                    {assigneeName || (
                      <span className="task-card__assignee-empty">
                        Unassigned
                      </span>
                    )}
                  </span>
                  <div className="task-card__assignee-action">
                    <button
                      className="task-card__btn task-card__btn--small"
                      onClick={() => openPicker(taskRecordId)}
                      disabled={isPending}
                    >
                      {assigneeName ? 'Change' : 'Assign'}
                    </button>
                    {isPickerOpen && (
                      <UserPicker
                        users={users}
                        currentRecordId={assigneeRecordId}
                        onSelect={(u) => handleAssigneeChange(t, u)}
                        onClose={() => setPickerOpenForTaskId(null)}
                      />
                    )}
                  </div>
                </div>

                {/* Action buttons — vary by current state */}
                <div className="task-card__actions">
                  {state === 'open' && (
                    <>
                      <button
                        className="task-card__btn task-card__btn--primary"
                        onClick={() => handleStateChange(t, 'in_progress')}
                        disabled={isPending}
                      >
                        Start
                      </button>
                      <button
                        className="task-card__btn"
                        onClick={() => handleStateChange(t, 'resolved')}
                        disabled={isPending}
                      >
                        Resolve
                      </button>
                    </>
                  )}
                  {state === 'in_progress' && (
                    <>
                      <button
                        className="task-card__btn task-card__btn--primary"
                        onClick={() => handleStateChange(t, 'resolved')}
                        disabled={isPending}
                      >
                        Resolve
                      </button>
                      <button
                        className="task-card__btn"
                        onClick={() => handleStateChange(t, 'open')}
                        disabled={isPending}
                      >
                        Reopen
                      </button>
                    </>
                  )}
                  {state === 'resolved' && (
                    <button
                      className="task-card__btn"
                      onClick={() => handleStateChange(t, 'open')}
                      disabled={isPending}
                    >
                      Reopen
                    </button>
                  )}
                </div>
                </>)}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
