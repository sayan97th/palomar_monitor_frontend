import React from 'react';
import './AiDisclaimer.css';

/**
 * The notice that must appear wherever this app shows AI-generated content.
 *
 * Palomar Monitor shows AI output in one place that matters: the citation detail panel
 * quotes what ChatGPT, Claude or Google actually said about the brand. That
 * text is a verbatim third-party model response, and a customer reading a quote about their own product
 * needs to know a model wrote it, not a person.
 *
 * `variant="inline"` sits next to the quoted content and is the ONLY variant in
 * use. A `variant="banner"` was briefly rendered at the top of the AI Visibility
 * view as well and was removed (Calvin, 2026-09-04): the notice belongs against
 * the quote it describes, not floating above a table of counts. The banner
 * styling is kept because the option is still sound for a future view that
 * shows model output above the fold.
 */
export default function AiDisclaimer({ variant = 'inline' }: { variant?: 'inline' | 'banner' }) {
  return (
    <p className={`ai-disclaimer ai-disclaimer--${variant}`} role="note">
      <span className="ai-disclaimer__icon" aria-hidden="true">✦</span>
      This content is generated using Artificial Intelligence (AI). Please
      review it thoroughly for accuracy and relevance.
    </p>
  );
}
