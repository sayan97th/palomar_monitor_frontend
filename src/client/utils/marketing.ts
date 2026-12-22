/**
 * Palomar Monitor — marketing contact notice.
 *
 * Palomar Monitor relies on the "soft opt-in" basis rather than an opt-in checkbox:
 * contact details are collected in the course of provisioning a commercial
 * service, and we market only our own similar (search-visibility) services.
 * That basis requires two things, both of which the UI must deliver:
 *
 *   1. A clear opportunity to REFUSE at the point of collection — hence the
 *      unticked "rather not hear from us" control rather than an opt-in tick.
 *   2. A simple opt-out in every subsequent message — handled by the sending
 *      system, not here.
 *
 * The version string is stored alongside the customer's choice so we can
 * evidence exactly what wording someone was shown and when. Because of that,
 * the text and the version MUST change together — bump the version on any
 * wording change, however small, or the audit record becomes a lie.
 *
 * The stored field remains `marketing_opt_in` and still means "may we market
 * to this contact". Under this model it is TRUE unless the person refuses.
 */

/** Bump whenever MARKETING_NOTICE_TEXT changes. Stored on the customer record. */
export const MARKETING_NOTICE_VERSION = 'soft-optin-2026-08-20'

/** The notice shown beside the refusal control. Keep in step with the version. */
export const MARKETING_NOTICE_TEXT =
    'From time to time we’ll send product updates and search-visibility guidance ' +
    'from 97th Floor. You can unsubscribe from any message.'

/** Label on the refusal control itself. */
export const MARKETING_REFUSAL_LABEL =
    'I’d rather not receive these'
