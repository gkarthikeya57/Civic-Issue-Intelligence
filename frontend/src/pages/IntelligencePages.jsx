import React, { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import { AlertTriangle, Cpu, Database, MapPin, ShieldCheck } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import HyderabadMap from '../components/HyderabadMap'
import { formatCode } from '../components/StatusBadge'

export function GeospatialMapPage() {
  const [markers, setMarkers] = useState([])
  const [hotspots, setHotspots] = useState({ clusters: [], locality_summaries: [] })
  const [filters, setFilters] = useState({ category: '', priority: '', locality: '' })
  const [loading, setLoading] = useState(true)

  const load = () => {
    setLoading(true)
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.append(k, v)
    })
    Promise.all([api.get(`/public/map?${params.toString()}`), api.get('/intelligence/analytics')])
      .then(([mapRes, anaRes]) => {
        setMarkers(mapRes.data || [])
        setHotspots(anaRes.data?.hotspots || { clusters: [], locality_summaries: [] })
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Geospatial &amp; Hotspot Intelligence</h1>
          <p className="text-sm text-slate-600 mt-1">
            Privacy-preserving Hyderabad complaint map with DBSCAN spatial hotspot overlays.
          </p>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
        <span>
          <strong>Privacy &amp; Provenance Notice:</strong> Public markers obey citizen precision modes (OFFSET_PIN / LOCALITY_ONLY).
          Demonstration records are explicitly labelled as synthetic Hyderabad scenarios.
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-center">
        <select
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="">All Categories</option>
          <option value="ROADS_AND_FOOTPATHS">Roads &amp; Footpaths</option>
          <option value="SANITATION_AND_WASTE">Sanitation &amp; Waste</option>
          <option value="WATER_SUPPLY">Water Supply</option>
          <option value="DRAINAGE_AND_SEWERAGE">Drainage &amp; Sewerage</option>
          <option value="STREETLIGHTS_AND_ELECTRICAL">Streetlights &amp; Electrical</option>
          <option value="PUBLIC_SPACES_AND_PARKS">Public Spaces &amp; Parks</option>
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
          placeholder="Filter locality..."
          value={filters.locality}
          onChange={(e) => setFilters({ ...filters, locality: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />
        <button
          onClick={load}
          className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
        >
          Apply Filters
        </button>
        <span className="ml-auto text-xs font-mono text-slate-500">
          {loading ? 'Loading...' : `${markers.length} markers · ${hotspots.clusters?.length || 0} DBSCAN clusters`}
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-4">
          <HyderabadMap markers={markers} hotspots={hotspots.clusters || []} height="500px" />
        </div>
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <MapPin className="w-4 h-4 text-teal-600" /> Detected Hotspot Clusters
          </div>
          {!hotspots.sufficient_data ? (
            <div className="text-xs text-slate-500">
              Insufficient coordinate density for statistically meaningful DBSCAN clustering.
            </div>
          ) : (
            <div className="space-y-3">
              {(hotspots.clusters || []).map((c) => (
                <div key={c.cluster_id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>
                      Cluster #{c.cluster_id} · {c.dominant_locality}
                    </span>
                    <span className="font-mono text-teal-700">{c.complaint_count} issues</span>
                  </div>
                  <div className="text-slate-600">Dominant: {formatCode(c.dominant_category)}</div>
                  <div className="text-slate-500">Severity: {c.severity_level}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function ModelEvaluationPage() {
  const [modelData, setModelData] = useState(null)
  const [error, setError] = useState('')
  const [selectedIdx, setSelectedIdx] = useState(0)

  useEffect(() => {
    api
      .get('/intelligence/model')
      .then(({ data }) => setModelData(data))
      .catch((err) => setError(err.response?.data?.error || 'ML service unavailable'))
  }, [])

  if (error) return <div className="p-8 text-center text-sm text-rose-600">{error}</div>
  if (!modelData) return <div className="p-8 text-center text-sm text-slate-500">Loading ML evaluation metrics...</div>

  const { info, evaluation } = modelData
  const comparison = evaluation.model_comparison || []
  const labels = evaluation.labels || []
  const activeModel = comparison[selectedIdx] || comparison[0]

  const chartData = comparison.map((m) => ({
    name: m.model_name.replace('tfidf_', ''),
    Accuracy: Number((m.accuracy * 100).toFixed(1)),
    'Macro-F1': Number((m.macro_f1 * 100).toFixed(1)),
    '5-Fold CV F1': Number((m.cv_5fold_macro_f1_mean * 100).toFixed(1)),
  }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">ML Model Performance &amp; Evaluation Lab</h1>
        <p className="text-sm text-slate-600 mt-1">
          Live metrics loaded directly from <span className="font-mono">model_evaluation_report.json</span> and{' '}
          <span className="font-mono">model_metadata.json</span>.
        </p>
      </div>

      <div className="bg-slate-900 text-slate-100 rounded-xl p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div>
          <div className="text-slate-400">Selected Production Model</div>
          <div className="font-mono text-sm font-semibold text-teal-400 mt-1">{evaluation.selected_model}</div>
        </div>
        <div>
          <div className="text-slate-400">Split Strategy (Zero Leakage)</div>
          <div className="font-mono text-sm font-semibold mt-1">GroupShuffleSplit (0 overlap)</div>
        </div>
        <div>
          <div className="text-slate-400">Test Macro-F1 / Accuracy</div>
          <div className="font-mono text-sm font-semibold mt-1">
            {info.metadata.selected_model_test_metrics.macro_f1} / {info.metadata.selected_model_test_metrics.accuracy}
          </div>
        </div>
        <div>
          <div className="text-slate-400">Subcategory Accuracy</div>
          <div className="font-mono text-sm font-semibold mt-1">{info.metadata.subcategory_test_metrics.accuracy}</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Model Comparison (%)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Accuracy" fill="#0f172a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Macro-F1" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="5-Fold CV F1" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Confusion Matrix</h2>
            <select
              value={selectedIdx}
              onChange={(e) => setSelectedIdx(Number(e.target.value))}
              className="px-2.5 py-1 rounded border border-slate-300 text-xs font-mono bg-white"
            >
              {comparison.map((m, i) => (
                <option key={m.model_name} value={i}>
                  {m.model_name}
                </option>
              ))}
            </select>
          </div>
          {activeModel && (
            <div className="overflow-x-auto">
              <table className="text-[11px] font-mono w-full border-collapse">
                <thead>
                  <tr>
                    <th className="p-1.5 text-left text-slate-500">True \ Pred</th>
                    {labels.map((l) => (
                      <th key={l} className="p-1.5 text-center text-slate-600">
                        {l.slice(0, 6)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeModel.confusion_matrix.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <td className="p-1.5 font-semibold text-slate-700">{labels[rIdx]?.slice(0, 8)}</td>
                      {row.map((val, cIdx) => (
                        <td
                          key={cIdx}
                          className={`p-1.5 text-center border border-slate-100 ${
                            rIdx === cIdx && val > 0
                              ? 'bg-teal-600 text-white font-bold'
                              : val > 0
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-50 text-slate-400'
                          }`}
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {activeModel && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Per-Class Metrics ({activeModel.model_name})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Precision</th>
                  <th className="px-3 py-2">Recall</th>
                  <th className="px-3 py-2">F1</th>
                  <th className="px-3 py-2">Support</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {Object.entries(activeModel.per_class_metrics || {}).map(([cat, m]) => (
                  <tr key={cat}>
                    <td className="px-3 py-2 font-sans font-medium text-slate-900">{formatCode(cat)}</td>
                    <td className="px-3 py-2">{m.precision}</td>
                    <td className="px-3 py-2">{m.recall}</td>
                    <td className="px-3 py-2 font-semibold text-teal-700">{m.f1}</td>
                    <td className="px-3 py-2">{m.support}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export function DatasetAnalyticsPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/intelligence/dataset')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.error || 'Dataset analytics unavailable'))
  }, [])

  if (error) return <div className="p-8 text-center text-sm text-rose-600">{error}</div>
  if (!data) return <div className="p-8 text-center text-sm text-slate-500">Loading dataset analytics...</div>

  const ds = data.dataset || {}
  const dup = data.duplicate_evaluation || {}
  const geo = data.geospatial_baseline || {}

  const distData = Object.entries(ds.parent_category_distribution || {}).map(([k, v]) => ({
    name: formatCode(k),
    samples: v,
  }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dataset Transparency &amp; Duplicate Evaluation</h1>
        <p className="text-sm text-slate-600 mt-1">
          Authoritative counts, synthetic provenance disclosure, duplicate retrieval metrics, and baseline spatial clusters.
        </p>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
        <strong>Synthetic Data Disclosure:</strong> {ds.provenance_disclosure}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Samples', val: ds.total_samples },
          { label: 'Incident Groups', val: ds.total_incident_groups },
          { label: 'Duplicate Eval F1', val: dup.f1 },
          { label: 'Duplicate Recall@5', val: dup.recall_at_k },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">{k.label}</div>
            <div className="text-2xl font-bold font-mono text-slate-900 mt-1">{k.val}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Category Distribution (Synthetic Corpus)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distData} layout="vertical" margin={{ left: 20 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={155} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="samples" fill="#0d9488" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
          <h2 className="text-sm font-semibold text-slate-900">Duplicate &amp; Spatial Summary</h2>
          <div className="space-y-2 text-slate-700">
            <div className="flex justify-between">
              <span>Duplicate Precision / Recall:</span>
              <span className="font-mono font-semibold">
                {dup.precision} / {dup.recall}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Retrieval Coverage:</span>
              <span className="font-mono font-semibold">{dup.candidate_retrieval_coverage}</span>
            </div>
            <div className="flex justify-between">
              <span>Baseline DBSCAN Clusters:</span>
              <span className="font-mono font-semibold">{geo.cluster_count}</span>
            </div>
            <div className="flex justify-between">
              <span>Mean Text Words:</span>
              <span className="font-mono font-semibold">{ds.text_statistics?.word_count_mean}</span>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-600">{dup.limitation_note}</div>
        </div>
      </div>
    </div>
  )
}

export function ProfilePage() {
  const { user, updateLocalUser } = useAuth()
  const [profile, setProfile] = useState({ fullName: user?.fullName || '', phone: '' })
  const [msg, setMsg] = useState('')

  useEffect(() => {
    api.get('/profile').then(({ data }) => {
      setProfile({ fullName: data.fullName, phone: data.phone || '' })
    })
  }, [])

  const save = async (e) => {
    e.preventDefault()
    const { data } = await api.put('/profile', profile)
    updateLocalUser({ fullName: data.fullName })
    setMsg('Profile updated successfully.')
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Profile &amp; Account Settings</h1>
        <p className="text-sm text-slate-600 mt-1">Manage your account details.</p>
      </div>
      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>}
      <form onSubmit={save} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
          <input
            type="email"
            disabled
            value={user?.email || ''}
            className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
          <input
            type="text"
            required
            value={profile.fullName}
            onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
          <input
            type="text"
            value={profile.phone}
            onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium">
          Save Changes
        </button>
      </form>
    </div>
  )
}
