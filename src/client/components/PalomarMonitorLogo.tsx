import React from 'react'

// The wordmark is live text in the brand font, so renaming the product never needs
// a new image.
export default function PalomarMonitorLogo({ height = 32, className = '' }: { height?: number; className?: string }) {
  return (
    <div
      className={className}
      style={{
        fontFamily: 'var(--snx-font-display)',
        fontSize: height * 0.8,
        fontWeight: 300,
        letterSpacing: '0.12em',
        lineHeight: `${height}px`,
        textAlign: 'center',
        textTransform: 'uppercase',
        color: 'var(--snx-color-accent)',
      }}
    >
      Palomar Monitor
    </div>
  )
}
