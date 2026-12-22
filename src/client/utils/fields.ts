export const display = (field) => field?.display_value || ''
export const value = (field) => field?.value || ''

// Resolve the label for the tracked brand. Prefers the friendly brand name
// (e.g. "97th Floor"); falls back to the cleaned brand domain (strips
// scheme/www/path → "97thfloor.com"); final fallback is "Your brand" when
// nothing is configured yet. Shared by the Overview header and the AI
// Visibility citations table so the brand reads consistently everywhere.
export const brandLabel = (brandName?: string, brandDomain?: string): string => {
  const name = (brandName || '').trim()
  if (name) return name
  let d = (brandDomain || '').trim().toLowerCase()
  if (!d) return 'Your brand'
  if (d.includes('://')) d = d.split('://', 2)[1]
  d = d.split('/')[0]
  if (d.startsWith('www.')) d = d.slice(4)
  return d || 'Your brand'
}

// Cleaned brand domain only (no name preference, no "Your brand" fallback).
// Used where the domain should appear as a secondary line beneath the name.
export const cleanDomain = (brandDomain?: string): string => {
  let d = (brandDomain || '').trim().toLowerCase()
  if (!d) return ''
  if (d.includes('://')) d = d.split('://', 2)[1]
  d = d.split('/')[0]
  if (d.startsWith('www.')) d = d.slice(4)
  return d
}
