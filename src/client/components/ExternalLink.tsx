import React, { useState, useRef, useEffect } from 'react';
import './ExternalLink.css';

/**
 * A link that leaves Palomar Monitor, with a confirmation first.
 *
 * The URLs in the AI Visibility tab are `cited_url` values: they arrive from
 * ChatGPT, Claude and Google as part of a model's answer. Nobody at 97th Floor
 * chose them and nobody reviewed them, so a customer must not be sent straight
 * out to one with no interstitial.
 *
 * So the destination host is shown before anything opens. `rel` keeps
 * noopener/noreferrer/nofollow: the confirmation governs intent, not the
 * browser-level protections, and both are wanted.
 *
 * KEYBOARD AND POINTER COMPLETENESS. Two things a first pass gets wrong here,
 * and both matter more than they look:
 *
 *  - `onClick` does not fire for a middle-click, so an anchor that keeps a live
 *    `href` and gates only `onClick` opens the AI-supplied URL with no
 *    confirmation at all. `onAuxClick` closes that. Right-click → "Open link in
 *    new tab" remains a bypass and cannot be intercepted; the `href` is kept
 *    anyway because removing it would cost the link its keyboard focus, its
 *    status-bar preview and its screen-reader role, which is a worse trade.
 *
 *  - `aria-modal="true"` is a promise to assistive technology that the rest of
 *    the page is inert. Escape closes, focus moves into the dialog and cycles
 *    inside it, and focus returns to the link afterwards.
 *
 * Focus lands on Cancel, not on "Open link". This dialog exists to interrupt a
 * navigation to a URL nobody here vetted, so the quiet default is to stay.
 */
export default function ExternalLink({
  href,
  children,
  className,
  style,
}: {
  href: string
  children: any
  className?: string
  style?: any
}) {
  const [confirming, setConfirming] = useState(false);
  const linkRef = useRef(null);
  const cancelRef = useRef(null);
  const dialogRef = useRef(null);

  let host = href;
  try {
    host = new URL(href).hostname;
  } catch {
    // A malformed URL should not break the row it sits in. Show the raw value
    // and let the customer decide — it is visible either way.
  }

  function close() {
    setConfirming(false);
    // Back to the link that opened this, not to the top of the document. A
    // keyboard user who cancels has lost their place in a long citation table
    // otherwise.
    if (linkRef.current) linkRef.current.focus();
  }

  function open() {
    setConfirming(false);
    window.open(href, '_blank', 'noopener,noreferrer');
  }

  useEffect(() => {
    if (!confirming) return;
    if (cancelRef.current) cancelRef.current.focus();

    function onKeyDown(e: any) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab') return;
      // Keep Tab inside the dialog, which is what aria-modal claims. Only the
      // two buttons are focusable, so the cycle is short enough to write out.
      const focusable = dialogRef.current
        ? dialogRef.current.querySelectorAll('button')
        : [];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [confirming]);

  return (
    <>
      <a
        ref={linkRef}
        href={href}
        className={className}
        style={style}
        rel="noopener noreferrer nofollow"
        onClick={(e: any) => {
          e.preventDefault();
          setConfirming(true);
        }}
        // Middle-click does not raise onClick. Without this the confirmation is
        // skipped entirely and the AI-supplied URL opens directly.
        onAuxClick={(e: any) => {
          e.preventDefault();
          setConfirming(true);
        }}
      >
        {children}
      </a>

      {confirming && (
        <div
          className="extlink__backdrop"
          onClick={close}
        >
          <div
            ref={dialogRef}
            className="extlink__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="extlink-title"
            onClick={(e: any) => e.stopPropagation()}
          >
            <h2 className="extlink__title" id="extlink-title">Leave Palomar Monitor?</h2>
            <p className="extlink__body">
              This link opens a third-party website in a new tab:
            </p>
            <p className="extlink__host">{host}</p>
            <p className="extlink__note">
              Palomar Monitor does not control this site. Links on the AI Visibility tab
              are the sources an AI engine cited in its answer.
            </p>
            <div className="extlink__actions">
              <button
                ref={cancelRef}
                type="button"
                className="extlink__btn extlink__btn--cancel"
                onClick={close}
              >
                Cancel
              </button>
              <button
                type="button"
                className="extlink__btn extlink__btn--go"
                onClick={open}
              >
                Open link
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
