import React, { useRef, useEffect } from 'react'

// A SUMMARY of the privacy policy, shown in-app at the point of collection.
//
// The CANONICAL policy is src/fluent/ui-pages/privacy.html. This modal must never contradict it. It deliberately states only stable
// facts and links out for the rest, because PRIVACY.md warns that multiple
// copies of a document a regulator could hold you to is a drift risk -- and
// on 2026-08-25 this file was found to have drifted three ways: it promised
// emailed reports that no code sends, referred to CRM tooling that does not
// exist, and described marketing as opt-IN when the app implements soft
// opt-in with a refusal control. The third contradicted the consent control
// rendered directly beside it.
//
// If you change the policy, change privacy.html first, then reconcile here.
//
// ACCESSIBILITY. `aria-modal="true"` is a promise to assistive technology that
// the rest of the page is inert. This component declared it for a long time
// while implementing none of it -- no Escape, no focus management, no trap --
// which is the same defect PR #31 fixed in ExternalLink and never carried
// across to here. A screen reader was told the page was unavailable while the
// user's focus was still sitting in it.
//
// ExternalLink is the reference implementation; this mirrors it. The one
// difference is focus restoration: ExternalLink owns its trigger and can hold a
// ref to it, whereas this modal is opened from elsewhere, so it captures
// whatever had focus at open and restores that on close.
export function PrivacyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef(null)
  const closeRef = useRef(null)
  const openerRef = useRef(null)

  // NOTE: every hook must sit ABOVE the `if (!open) return null` below.
  // Hooks after a conditional return break the rules of hooks and React will
  // throw once this component is opened and closed more than once.
  useEffect(() => {
    if (!open) return

    // Remember where focus came from so it can go back there on close.
    openerRef.current = document.activeElement
    if (closeRef.current) closeRef.current.focus()

    function onKeyDown(e: any) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab') return
      // Keep Tab inside the dialog, which is what aria-modal claims. Links in
      // the policy body are focusable too, so the cycle is collected live
      // rather than assumed to be just the buttons.
      const focusable = dialogRef.current
        ? dialogRef.current.querySelectorAll('a[href], button')
        : []
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      // Returning focus to the control that opened the modal, rather than
      // dropping the user at the top of the document.
      if (openerRef.current && openerRef.current.focus) openerRef.current.focus()
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(35,31,32,0.55)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-modal-title"
        onClick={e => e.stopPropagation()}
        style={{
          background: '#ffffff', color: '#231f20',
          maxWidth: 640, width: '100%', maxHeight: '85vh', overflowY: 'auto',
          borderRadius: 8, padding: '28px 32px', boxShadow: '0 12px 40px rgba(0,0,0,0.25)',
          fontSize: '0.9rem', lineHeight: 1.5,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <h2 id="privacy-modal-title" style={{ margin: 0, fontSize: '1.25rem' }}>Privacy Policy</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{ border: 'none', background: 'transparent', fontSize: '1.4rem', cursor: 'pointer', lineHeight: 1, color: 'inherit' }}
          >×</button>
        </div>
        <p style={{ color: '#6b6b6b', marginTop: 4 }}>
          Palomar Monitor by 97th Floor · Contact: <a href="mailto:reporting@97thfloor.com">reporting@97thfloor.com</a>
        </p>

        <h3>What we collect</h3>
        <ul>
          <li><strong>Business contact info you provide</strong> at Connect Scanner: your name, work email, and marketing opt-in choice (email is pre-filled from your Palomar Monitor account; you may edit it).</li>
          <li><strong>Configuration data:</strong> your brand domain, target site URL, competitors, and tracked keywords.</li>
          <li><strong>Scan results</strong> Palomar Monitor generates about your SEO and AI-search visibility.</li>
        </ul>

        <h3>Why we use it</h3>
        <ul>
          <li><strong>To deliver the service:</strong> run scans, operate your account, and provide support. Your reports and alerts appear on the Palomar Monitor dashboard — we do not email them.</li>
          <li><strong>Marketing, unless you refuse:</strong> because you gave these details while setting up a paid service, we may send product updates and search-visibility guidance about our own similar services. You can decline at the point of collection, opt out in <strong>Scan Settings</strong>, or reply to any message. We never market unrelated products or market on anyone else&rsquo;s behalf.</li>
        </ul>
        <p>We do not sell your personal data.</p>

        <h3>Where it goes</h3>
        <ul>
          <li>This Palomar Monitor server, on a virtual machine hosted by Amazon Web Services.</li>
          <li>Data providers <strong>DataForSEO, Anthropic, and Google PageSpeed Insights</strong> receive scan inputs but <strong>not</strong> your contact information.</li>
        </ul>

        <h3>Retention &amp; your rights</h3>
        <p>We keep your data while your account is active and delete it on offboarding or on a verified request. You may access, correct, or delete your data and opt out of marketing at any time. We honor GDPR and CCPA/CPRA requests — email <a href="mailto:reporting@97thfloor.com">reporting@97thfloor.com</a> from your corporate address.</p>

        <p style={{ marginTop: 16 }}>
          This is a summary. Read the full policy at{' '}
          <a href="/x_2352902_palmon_privacy.do" target="_blank" rel="noopener noreferrer nofollow">App Privacy Policy</a>.
        </p>
        <p style={{ color: '#6b6b6b', marginTop: 8 }}>Last updated: 2026-08-25.</p>

        <div style={{ textAlign: 'right', marginTop: 8 }}>
          <button
            type="button"
            onClick={onClose}
            style={{ padding: '8px 18px', borderRadius: 6, border: 'none', background: '#e53e2e', color: '#fff', cursor: 'pointer', fontWeight: 600 }}
          >Close</button>
        </div>
      </div>
    </div>
  )
}
