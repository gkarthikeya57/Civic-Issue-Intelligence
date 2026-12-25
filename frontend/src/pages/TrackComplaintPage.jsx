import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { api } from '../api/client'
import { PriorityBadge, StatusBadge, formatCode } from '../components/StatusBadge'

export default function TrackComplaintPage() {
  const { code: routeCode } = useParams()
  const [code, setCode] = useState(routeCode || '')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const lookup = async (targetCode) => {
    if (!targetCode?.trim()) return
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get(`/public/track/${encodeURIComponent(targetCode.trim())}`)
      setResult(data)
    } catch (err) {
      setResult(null)
      setError(err.response?.data?.error || 'Tracking code not found')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (routeCode) lookup(routeCode)
  }, [routeCode])

  return (
    <div className="max-w-3xl mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Track Civic Complaint</h1>
          <p className="text-sm text-slate-600 mt-1">Public privacy-preserving status &amp; audit timeline lookup.</p>
        </div>
        <Link to="/" className="text-xs font-medium text-teal-700 hover:underline">
          Home
        </Link>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          lookup(code)
        }}
        className="flex gap-2 bg-white p-4 rounded-xl border border-slate-200"
      >
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Enter tracking code (e.g., CII-2026-SYN001)"
          className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-teal-600"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium inline-flex items-center gap-1.5"
        >
          <Search className="w-4 h-4" /> {loading ? 'Searching...' : 'Track'}
        </button>
      </form>

      {error && <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      {result && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="font-mono text-xs text-teal-700 font-semibold">{result.trackingCode}</div>
              <h2 className="text-lg font-semibold text-slate-900 mt-1">{result.title}</h2>
              <div className="text-xs text-slate-500 mt-1">
                {result.locality} · {formatCode(result.categoryCode)} / {formatCode(result.subcategoryCode)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <PriorityBadge priority={result.priority} />
              <StatusBadge status={result.status} />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">Audit Timeline</h3>
            <div className="space-y-3">
              {result.statusHistory?.map((h) => (
                <div key={h.id} className="flex items-start gap-3 text-sm">
                  <div className="w-2 h-2 rounded-full bg-teal-600 mt-2 shrink-0" />
                  <div>
                    <div className="font-medium text-slate-800">
                      {h.previousStatus ? `${formatCode(h.previousStatus)} → ` : ''}
                      {formatCode(h.newStatus)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {h.reason} · {new Date(h.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
