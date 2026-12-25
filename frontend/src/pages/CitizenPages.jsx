import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Cpu, FilePlus2, MapPin, Sparkles, Upload } from 'lucide-react'
import { api, HYDERABAD_LOCALITIES } from '../api/client'
import HyderabadMap from '../components/HyderabadMap'
import { ConfidenceBadge, PriorityBadge, StatusBadge, formatCode } from '../components/StatusBadge'

export function CitizenDashboard() {
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .get('/complaints/my?size=50')
      .then(({ data }) => setComplaints(data.content || []))
      .finally(() => setLoading(false))
  }, [])

  const openCount = complaints.filter((c) => c.status === 'OPEN').length
  const inProgCount = complaints.filter((c) => c.status === 'IN_PROGRESS').length
  const pendingConfirm = complaints.filter((c) => c.status === 'PENDING_USER_CONFIRMATION')
  const resolvedCount = complaints.filter((c) => c.status === 'RESOLVED').length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Citizen Workspace</h1>
          <p className="text-sm text-slate-600 mt-1">Track your reported Hyderabad civic issues and confirm resolutions.</p>
        </div>
        <Link
          to="/citizen/submit"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
        >
          <FilePlus2 className="w-4 h-4" /> Report New Issue
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Reported', val: complaints.length, accent: 'text-slate-900' },
          { label: 'Open', val: openCount, accent: 'text-slate-700' },
          { label: 'In Progress', val: inProgCount, accent: 'text-sky-700' },
          { label: 'Resolved', val: resolvedCount, accent: 'text-emerald-700' },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">{k.label}</div>
            <div className={`text-2xl font-bold mt-1 font-mono ${k.accent}`}>{k.val}</div>
          </div>
        ))}
      </div>

      {pendingConfirm.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-amber-800 font-semibold text-sm">
            <AlertCircle className="w-4 h-4" />
            {pendingConfirm.length} complaint(s) awaiting your resolution confirmation
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingConfirm.map((c) => (
              <Link
                key={c.id}
                to={`/complaints/${c.id}`}
                className="text-xs font-medium px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 hover:bg-amber-100"
              >
                <span className="font-mono">{c.trackingCode}</span> — {c.title}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Recent Complaints</h2>
          <Link to="/citizen/complaints" className="text-xs font-medium text-teal-700 hover:underline">
            View all
          </Link>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading complaints...</div>
        ) : complaints.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No complaints submitted yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {complaints.slice(0, 6).map((c) => (
              <Link
                key={c.id}
                to={`/complaints/${c.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-teal-700">{c.trackingCode}</span>
                    {c.isSynthetic && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">
                        SYNTHETIC DEMO
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-medium text-slate-900 truncate mt-0.5">{c.title}</div>
                  <div className="text-xs text-slate-500">
                    {c.locality} · {formatCode(c.categoryCode)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={c.priority} />
                  <StatusBadge status={c.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function SubmitComplaintPage() {
  const navigate = useNavigate()
  const [taxonomy, setTaxonomy] = useState([])
  const [form, setForm] = useState({
    title: '',
    description: '',
    categoryCode: '',
    subcategoryCode: '',
    priority: 'MEDIUM',
    locality: 'Madhapur',
    latitude: 17.4483,
    longitude: 78.3915,
    locationPrecision: 'OFFSET_PIN',
  })
  const [imageFile, setImageFile] = useState(null)
  const [mlPreview, setMlPreview] = useState(null)
  const [mlLoading, setMlLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/taxonomy').then(({ data }) => setTaxonomy(data || []))
  }, [])

  const handleLocalityChange = (locName) => {
    const found = HYDERABAD_LOCALITIES.find((l) => l.name === locName)
    setForm((prev) => ({
      ...prev,
      locality: locName,
      latitude: found ? found.lat : prev.latitude,
      longitude: found ? found.lng : prev.longitude,
    }))
  }

  const runMlPreview = async () => {
    if (!form.description.trim() || form.description.trim().length < 10) {
      setError('Enter at least 10 characters in the description to run ML classification.')
      return
    }
    setError('')
    setMlLoading(true)
    try {
      const { data } = await api.post('/intelligence/predict', { text: form.description })
      setMlPreview(data)
      setForm((prev) => ({
        ...prev,
        categoryCode: data.parent_category,
        subcategoryCode: data.subcategory,
        priority: data.suggested_priority || prev.priority,
      }))
    } catch (err) {
      setError(err.response?.data?.error || 'ML service unavailable right now.')
    } finally {
      setMlLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { data } = await api.post('/complaints', form)
      if (imageFile) {
        const fd = new FormData()
        fd.append('file', imageFile)
        await api.post(`/complaints/${data.id}/images`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      }
      navigate(`/complaints/${data.id}`)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit complaint')
    } finally {
      setSubmitting(false)
    }
  }

  const selectedCatObj = taxonomy.find((c) => c.code === form.categoryCode)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Report Civic Issue</h1>
        <p className="text-sm text-slate-600 mt-1">
          Describe the issue and select a Hyderabad location. Our trained NLP model will suggest category, subcategory, and priority.
        </p>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5 bg-white border border-slate-200 rounded-xl p-6">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Issue Title</label>
            <input
              type="text"
              required
              minLength={4}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Deep pothole near Madhapur junction"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">Detailed Description</label>
              <button
                type="button"
                onClick={runMlPreview}
                disabled={mlLoading}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-md hover:bg-teal-100"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {mlLoading ? 'Analyzing...' : 'Classify with ML'}
              </button>
            </div>
            <textarea
              required
              minLength={10}
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the civic problem, nearby landmark, and severity..."
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
            />
          </div>

          {mlPreview && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <Cpu className="w-4 h-4 text-teal-600" />
                  ML Prediction ({mlPreview.model_name} v{mlPreview.model_version})
                </div>
                <ConfidenceBadge tier={mlPreview.confidence_tier} confidence={mlPreview.confidence} />
              </div>
              <div className="grid sm:grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500">Predicted Category:</span>{' '}
                  <strong className="text-slate-900">{formatCode(mlPreview.parent_category)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Subcategory:</span>{' '}
                  <strong className="text-slate-900">{formatCode(mlPreview.subcategory)}</strong>
                </div>
              </div>
              <p className="text-xs text-slate-600">{mlPreview.explanation}</p>
              {mlPreview.review_recommended && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Confidence requires administrator verification. You may adjust the category below if needed.
                </div>
              )}
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category (auto if blank)</label>
              <select
                value={form.categoryCode}
                onChange={(e) => setForm({ ...form, categoryCode: e.target.value, subcategoryCode: '' })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">Auto-detect via ML</option>
                {taxonomy.map((cat) => (
                  <option key={cat.code} value={cat.code}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subcategory</label>
              <select
                value={form.subcategoryCode}
                onChange={(e) => setForm({ ...form, subcategoryCode: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">Auto-detect via ML</option>
                {(selectedCatObj?.subcategories || []).map((sub) => (
                  <option key={sub.code} value={sub.code}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Evidence Photo (optional, PNG/JPEG/WebP)</label>
            <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs text-slate-600">
              <Upload className="w-4 h-4 text-slate-500" />
              <span>{imageFile ? imageFile.name : 'Choose an image file...'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? 'Submitting & Running ML Pipeline...' : 'Submit Civic Complaint'}
          </button>
        </div>

        <div className="lg:col-span-5 space-y-4 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <MapPin className="w-4 h-4 text-teal-600" /> Location &amp; Privacy Mode
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hyderabad Locality</label>
              <select
                value={form.locality}
                onChange={(e) => handleLocalityChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {HYDERABAD_LOCALITIES.map((l) => (
                  <option key={l.name} value={l.name}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Privacy Precision</label>
              <select
                value={form.locationPrecision}
                onChange={(e) => setForm({ ...form, locationPrecision: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="OFFSET_PIN">OFFSET_PIN (~200m mask)</option>
                <option value="EXACT_PIN">EXACT_PIN (public landmark)</option>
                <option value="LOCALITY_ONLY">LOCALITY_ONLY (centroid)</option>
              </select>
            </div>
          </div>

          <HyderabadMap
            interactivePick
            selectedPos={{ lat: form.latitude, lng: form.longitude }}
            onPickPosition={(pos) => setForm((prev) => ({ ...prev, latitude: pos.lat, longitude: pos.lng }))}
            height="320px"
          />

          <div className="text-xs font-mono text-slate-500 flex justify-between">
            <span>Lat: {form.latitude}</span>
            <span>Lng: {form.longitude}</span>
          </div>
          <p className="text-xs text-slate-500">
            Click anywhere on the map to adjust the pin. Public map APIs respect your selected privacy precision mode.
          </p>
        </div>
      </form>
    </div>
  )
}

export function MyComplaintsPage() {
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .get('/complaints/my?size=50')
      .then(({ data }) => setComplaints(data.content || []))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Complaints</h1>
          <p className="text-sm text-slate-600 mt-1">Complete history of your submitted civic complaints.</p>
        </div>
        <Link
          to="/citizen/submit"
          className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
        >
          New Complaint
        </Link>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Tracking</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Category</th>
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
            ) : complaints.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No complaints found.
                </td>
              </tr>
            ) : (
              complaints.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-700">
                    <Link to={`/complaints/${c.id}`} className="hover:underline">
                      {c.trackingCode}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{c.title}</td>
                  <td className="px-4 py-3 text-slate-600">{formatCode(c.categoryCode)}</td>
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
