import React from 'react'

const STATUS_STYLES = {
  OPEN: 'bg-slate-100 text-slate-700 border-slate-200',
  IN_PROGRESS: 'bg-sky-50 text-sky-700 border-sky-200',
  PENDING_USER_CONFIRMATION: 'bg-amber-50 text-amber-700 border-amber-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
}

const PRIORITY_STYLES = {
  LOW: 'bg-slate-100 text-slate-600 border-slate-200',
  MEDIUM: 'bg-teal-50 text-teal-700 border-teal-200',
  HIGH: 'bg-amber-50 text-amber-700 border-amber-200',
  CRITICAL: 'bg-rose-50 text-rose-700 border-rose-200',
}

const TIER_STYLES = {
  HIGH_CONFIDENCE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MEDIUM_CONFIDENCE_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
  LOW_CONFIDENCE_FALLBACK: 'bg-rose-50 text-rose-700 border-rose-200',
}

export function formatCode(code) {
  if (!code) return '—'
  return code
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export function StatusBadge({ status }) {
  const cls = STATUS_STYLES[status] || STATUS_STYLES.OPEN
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {formatCode(status)}
    </span>
  )
}

export function PriorityBadge({ priority }) {
  const cls = PRIORITY_STYLES[priority] || PRIORITY_STYLES.MEDIUM
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${cls}`}>
      {priority}
    </span>
  )
}

export function ConfidenceBadge({ tier, confidence }) {
  const cls = TIER_STYLES[tier] || TIER_STYLES.MEDIUM_CONFIDENCE_REVIEW
  const pct = confidence != null ? `${Math.round(confidence * 100)}%` : ''
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      <span className="font-mono">{pct}</span>
      <span>{formatCode(tier)}</span>
    </span>
  )
}
