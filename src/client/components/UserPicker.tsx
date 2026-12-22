import React, { useState, useRef, useEffect, useMemo } from 'react';
import { display, value } from '../utils/fields';
import './UserPicker.css';

/**
 * UserPicker — a dropdown for selecting a user (or unassigning).
 *
 * Used by the Tasks tab to let users reassign tasks inline. Anchored
 * absolute beneath the "Change" button on each task card.
 *
 * Filters users client-side by name (the users API returns id + name
 * only). The API also accepts ?q= for server-side name search — wire it up
 * as a typeahead if an install outgrows the 100-user fetch.
 */
export default function UserPicker({ users, currentRecordId, onSelect, onClose }) {
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-focus the search input when picker opens
  useEffect(() => {
    if (inputRef.current) inputRef.current.focus();
  }, []);

  // Click outside closes
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  // Escape closes
  useEffect(() => {
    function handleEscape(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return users;
    // The users API returns id + name only (email/login are withheld to
    // avoid leaking PII to read-only viewers), so filter on name.
    return users.filter((u) => {
      const name = String(display(u.name) || '').toLowerCase();
      return name.includes(q);
    });
  }, [users, search]);

  return (
    <div className="user-picker" ref={containerRef} role="dialog">
      <div className="user-picker__search-wrap">
        <input
          ref={inputRef}
          type="text"
          className="user-picker__search"
          placeholder="Search users…"
          aria-label="Search users"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="user-picker__list" role="listbox" aria-label="Users">
        {/* Unassign option — always at top. Real buttons so keyboard users
          * can Tab to and activate every option, not just mouse users. */}
        <button
          type="button"
          role="option"
          aria-selected={!currentRecordId}
          className={`user-picker__item user-picker__item--unassign ${
            !currentRecordId ? 'is-current' : ''
          }`}
          onClick={() => onSelect(null)}
        >
          <span className="user-picker__name">(Unassign)</span>
        </button>

        {filtered.length === 0 && search ? (
          <div className="user-picker__empty">No users match "{search}"</div>
        ) : (
          filtered.map((u) => {
            const recordId = value(u.id);
            const isCurrent = recordId === currentRecordId;
            return (
              <button
                type="button"
                role="option"
                aria-selected={isCurrent}
                key={recordId}
                className={`user-picker__item ${isCurrent ? 'is-current' : ''}`}
                onClick={() => onSelect(u)}
              >
                <span className="user-picker__name">
                  {display(u.name)}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
