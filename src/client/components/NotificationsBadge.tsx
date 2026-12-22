import React, { useState, useRef, useEffect, useMemo } from 'react';
import { display, value } from '../utils/fields';
import './NotificationsBadge.css';

/**
 * NotificationsBadge — bell-icon dropdown in the dashboard header.
 *
 * Surfaces the same kind of in-app alerts you'd expect from any platform
 * notification feed: a small badge next to the bell shows how many
 * "things needing attention" exist; clicking the bell expands a panel
 * listing them.
 *
 * Definition of "needs attention" for v1: any task with state=open AND
 * impact_estimate=high. This mirrors what the high-impact email
 * notification already broadcasts — same trigger, same audience, just
 * surfaced visually inside the app instead of (or in addition to) email.
 *
 * Click a notification item to jump to the Tasks tab — the parent
 * component handles the navigation via the onTaskClick callback.
 */
export default function NotificationsBadge({ tasks, onTaskClick }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Compute notifications from the existing task list — no extra fetch
  const notifications = useMemo(() => {
    return tasks
      .filter(
        (t) =>
          value(t.state) === 'open' &&
          value(t.impact_estimate) === 'high'
      )
      .sort((a, b) => {
        // Newest first
        const aDate = value(a.created_at) || '';
        const bDate = value(b.created_at) || '';
        return bDate.localeCompare(aDate);
      });
  }, [tasks]);

  const count = notifications.length;

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(e) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () =>
      document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    function handleEscape(e) {
      if (e.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen]);

  const handleItemClick = (task) => {
    setIsOpen(false);
    if (onTaskClick) onTaskClick(task);
  };

  return (
    <div className="notifications-badge" ref={containerRef}>
      <button
        className={`notifications-badge__btn ${isOpen ? 'is-open' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Notifications: ${count} ${count === 1 ? 'item' : 'items'}`}
        aria-expanded={isOpen}
      >
        <svg
          className="notifications-badge__icon"
          viewBox="0 0 24 24"
          fill="currentColor"
          xmlns="http://www.w3.org/2000/svg"
          // Decorative: the button above already carries the count in its
          // aria-label, so announcing the bell as well is duplication.
          aria-hidden="true"
        >
          <path d="M12 22a2.5 2.5 0 0 0 2.45-2H9.55A2.5 2.5 0 0 0 12 22zM19 17v-5.5a7 7 0 0 0-5-6.7V4a2 2 0 1 0-4 0v.8a7 7 0 0 0-5 6.7V17l-2 2v1h18v-1l-2-2z" />
        </svg>
        {count > 0 && (
          <span className="notifications-badge__count">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="notifications-badge__panel" role="menu">
          <div className="notifications-badge__panel-header">
            <h3 className="notifications-badge__panel-title">
              High-Impact Recommendations
            </h3>
            <span className="notifications-badge__panel-count">
              {count}
            </span>
          </div>
          <div className="notifications-badge__panel-body">
            {count === 0 ? (
              <div className="notifications-badge__empty">
                All caught up — no high-impact recommendations need attention.
              </div>
            ) : (
              <ul className="notifications-badge__list">
                {notifications.map((t) => {
                  const taskType = value(t.task_type);
                  return (
                    <li
                      key={value(t.id)}
                      className="notifications-badge__item"
                      onClick={() => handleItemClick(t)}
                      role="menuitem"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        // Keyboard users must be able to activate items too
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleItemClick(t);
                        }
                      }}
                    >
                      <div className="notifications-badge__item-header">
                        <span
                          className={`notifications-badge__type task-type--${taskType}`}
                        >
                          {display(t.task_type)}
                        </span>
                        <span className="notifications-badge__impact">
                          High Impact
                        </span>
                      </div>
                      <div className="notifications-badge__item-body">
                        {display(t.recommendation)}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {count > 0 && (
            <div className="notifications-badge__panel-footer">
              Click any recommendation to view in the Recommendations tab
            </div>
          )}
        </div>
      )}
    </div>
  );
}
