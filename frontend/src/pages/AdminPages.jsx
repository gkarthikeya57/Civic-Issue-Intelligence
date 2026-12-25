import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { Check, GitCompare, Search, ShieldCheck, X } from 'lucide-react'
import { api } from '../api/client'
import { ConfidenceBadge, PriorityBadge, StatusBadge, formatCode } from '../components/StatusBadge'

export function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .get('/intelligence/analytics')
      .then(({ data }) => setAnalytics(data))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="p-8 text-center text-sm text-slate-500">Loading administrator overview...</div>
  if (!analytics) return <div className="p-8 text-center text-sm text-rose-600">Failed to load analytics</div>

  const catData = Object.entries(analytics.by_category || {}).map(([name, value]) => ({
    name: formatCode(name),
    value,
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Administrator Command Center</h1>
          <p className="text-sm text-slate-600 mt-1">
            Live civic complaint triage, ML review queue, duplicate detection, and spatial hotspots.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/admin/complaints"
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium"
          >
            Manage Queue
          </Link>
          <Link
            to="/admin/duplicates"
            className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
          >
            Review Duplicates ({analytics.pending_duplicate_reviews || 0})
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Complaints', val: analytics.total_complaints || 0 },
          { label: 'Open Triage', val: analytics.by_status?.OPEN || 0 },
          { label: 'ML Review Flagged', val: analytics.ml_review_recommended_count || 0 },
          { label: 'Pending Duplicates', val: analytics.pending_duplicate_reviews || 0 },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">{k.label}</div>
            <div className="text-2xl font-bold text-slate-900 font-mono mt-1">{k.val}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Complaints by Civic Category</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={catData} layout="vertical" margin={{ left: 20, right: 20 }}>
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {catData.map((_, idx) => (
                    <Cell key={idx} fill={idx % 2 === 0 ? '#0d9488' : '#0f172a'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Top Localities</h2>
            <Link to="/intelligence/map" className="text-xs font-medium text-teal-700 hover:underline">
              Open Map
            </Link>
          </div>
          <div className="space-y-2.5">
            {Object.entries(analytics.by_locality || {})
              .sort((a, b) => b[1] - a[1])
              .slice(0, 7)
              .map(([loc, cnt]) => (
                <div key={loc} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{loc}</span>
                  <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                    {cnt}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function AdminComplaintsPage() {
  const [data, setData] = useState({ content: [], totalPages: 0, number: 0 })
  const [filters, setFilters] = useState({ status: '', category: '', priority: '', locality: '', q: '' })
  const [loading, setLoading] = useState(true)

  const load = (page = 0) => {
    setLoading(true)
    const params = new URLSearchParams({ page, size: 15 })
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.append(k, v)
    })
    api
      .get(`/admin/complaints?${params.toString()}`)
      .then((res) => setData(res.data))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load(0)
  }, [])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Complaint Management &amp; ML Triage</h1>
          <p className="text-sm text-slate-600 mt-1">Search, filter, inspect ML confidence, and manage lifecycle states.</p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          load(0)
        }}
        className="bg-white border border-slate-200 rounded-xl p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
        <input
          type="text"
          placeholder="Search tracking or text..."
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm lg:col-span-2"
        />
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="OPEN">OPEN</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="PENDING_USER_CONFIRMATION">PENDING_USER_CONFIRMATION</option>
          <option value="RESOLVED">RESOLVED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
        <select
          value={filters.priority}
          onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="">All Priorities</option>
          <option value="LOW">LOW</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="HIGH">HIGH</option>
          <option value="CRITICAL">CRITICAL</option>
        </select>
        <input
          type="text"
          placeholder="Locality..."
          value={filters.locality}
          onChange={(e) => setFilters({ ...filters, locality: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
        >
          <Search className="w-4 h-4" /> Filter
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Tracking</th>
              <th className="px-4 py-3">Issue</th>
              <th className="px-4 py-3">ML Confidence</th>
              <th className="px-4 py-3">Locality</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : data.content.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No matching complaints.
                </td>
              </tr>
            ) : (
              data.content.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-700">
                    <Link to={`/complaints/${c.id}`} className="hover:underline">
                      {c.trackingCode}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{c.title}</div>
                    <div className="text-xs text-slate-500">{formatCode(c.categoryCode)}</div>
                  </td>
                  <td className="px-4 py-3">
                    {c.mlPrediction ? (
                      <ConfidenceBadge
                        tier={c.mlPrediction.confidenceTier}
                        confidence={c.mlPrediction.confidence}
                      />
                    ) : (
                      <span className="text-xs text-slate-400">N/A</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c.locality}</td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={c.priority} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function DuplicateReviewPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')

  const load = () => {
    setLoading(true)
    const url = filter ? `/admin/duplicates?reviewStatus=${filter}` : '/admin/duplicates'
    api
      .get(url)
      .then(({ data }) => setItems(data || []))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [filter])

  const decide = async (id, decision) => {
    await api.post(`/admin/duplicates/${id}/review`, { decision })
    load()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Duplicate Candidate Review</h1>
          <p className="text-sm text-slate-600 mt-1">
            Human-in-the-loop review of hybrid geo + TF-IDF duplicate candidates. Complaints are never auto-merged.
          </p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="">All Candidates</option>
          <option value="PENDING">Pending Review</option>
          <option value="CONFIRMED_DUPLICATE">Confirmed Duplicate</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading candidates...</div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No duplicate candidates found for this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((d) => (
            <div key={d.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <GitCompare className="w-4 h-4 text-teal-600" />
                  <Link to={`/complaints/${d.sourceComplaintId}`} className="font-mono text-teal-700 hover:underline">
                    {d.sourceTrackingCode}
                  </Link>
                  <span className="text-slate-400">&harr;</span>
                  <Link to={`/complaints/${d.candidateComplaintId}`} className="font-mono text-teal-700 hover:underline">
                    {d.candidateTrackingCode}
                  </Link>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-semibold px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                    {Math.round(d.similarityScore * 100)}% combined score
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
                    {d.reviewStatus}
                  </span>
                </div>
              </div>

              <div className="text-sm text-slate-700">
                Candidate: <strong>{d.candidateTitle}</strong> ({d.candidateLocality} · {formatCode(d.candidateCategory)})
              </div>
              <div className="text-xs text-slate-500">{d.explanation}</div>

              {d.reviewStatus === 'PENDING' && (
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => decide(d.id, 'CONFIRMED_DUPLICATE')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                  >
                    <Check className="w-3.5 h-3.5" /> Confirm Duplicate
                  </button>
                  <button
                    onClick={() => decide(d.id, 'REJECTED')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-medium"
                  >
                    <X className="w-3.5 h-3.5" /> Reject Match
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
