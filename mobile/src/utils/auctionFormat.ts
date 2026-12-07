export function formatPoints(value: number | null | undefined) {
  const n = Number(value ?? 0)
  return `${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n)} pts`
}

export function formatBirthDate(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function yesNo(value: string | null | undefined) {
  if (value === 'true' || value === 'Yes' || value === 'yes') return 'Yes'
  if (value === 'false' || value === 'No' || value === 'no') return 'No'
  return value?.trim() || '—'
}

export function truncateText(value: string | null | undefined, max = 120) {
  const text = (value || '').trim()
  if (!text) return ''
  if (text.length <= max) return text
  return `${text.slice(0, max - 1)}…`
}
