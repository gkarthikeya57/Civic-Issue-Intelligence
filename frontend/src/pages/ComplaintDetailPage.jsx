import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, Cpu, GitCompare, History, ShieldAlert, XCircle } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import HyderabadMap from '../components/HyderabadMap'
import { ConfidenceBadge, PriorityBadge, StatusBadge, formatCode } from '../components/StatusBadge'

export default function ComplaintDetailPage() {
  const { id } = useParams()
  const { isAdmin } = useAuth()
  const [complaint, setComplaint] = useState(null)
  const [taxonomy, setTaxonomy] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reason, setReason] = useState('')
  const [resolutionNote, setResolutionNote] = useState('')
  const [overrideCat, setOverrideCat] = useState('')
  const [overrideSub, setOverrideSub] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const [{ data }, taxRes] = await Promise.all([api.get(`/complaints/${id}`), api.get('/taxonomy')])
      setComplaint(data)
      setTaxonomy(taxRes.data || [])
      setOverrideCat(data.categoryCode)
      setOverrideSub(data.subcategoryCode)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load complaint')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [id])

  const handleCitizenAction = async (action) => {
    setError('')
    try {
      const { data } = await api.post(`/complaints/${id}/action`, { action, reason })
      setComplaint(data)
      setReason('')
    } catch (err) {
      setError(err.response?.data?.error || 'Action failed')
    }
  }

  const handleAdminStatus = async (status) => {
    setError('')
    try {
      const { data } = await api.patch(`/admin/complaints/${id}/status`, {
        status,
        reason: reason || `Status transitioned to ${status}`,
        resolutionNote,
      })
      setComplaint(data)
      setReason('')
    } catch (err) {
      setError(err.response?.data?.error || 'Status update failed')
    }
  }

  const handleCategoryOverride = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const { data } = await api.patch(`/admin/complaints/${id}/category`, {
        categoryCode: overrideCat,
        subcategoryCode: overrideSub,
        reason: reason || 'Administrator category verification',
      })
      setComplaint(data)
    } catch (err) {
      setError(err.response?.data?.error || 'Category override failed')
    }
  }

  if (loading) return <div className="p-8 text-center text-sm text-slate-500">Loading complaint details...</div>
  if (!complaint) return <div className="p-8 text-center text-sm text-rose-600">{error || 'Not found'}</div>

  const selectedCatObj = taxonomy.find((c) => c.code === overrideCat)

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-teal-700">{complaint.trackingCode}</span>
              {complaint.isSynthetic && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">
                  SYNTHETIC DEMO DATA
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">{complaint.title}</h1>
            <div className="text-xs text-slate-500 mt-1">
              {complaint.locality} · {formatCode(complaint.categoryCode)} / {formatCode(complaint.subcategoryCode)} · Precision:{' '}
              <span className="font-mono">{complaint.locationPrecision}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <PriorityBadge priority={complaint.priority} />
            <StatusBadge status={complaint.status} />
          </div>
        </div>

        <p className="text-sm text-slate-700 mt-4 leading-relaxed">{complaint.description}</p>

        {complaint.resolutionNote && (
          <div className="mt-4 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
            <strong>Resolution Note:</strong> {complaint.resolutionNote}
          </div>
        )}
      </div>

      {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          {/* ML Prediction Panel */}
          {complaint.mlPrediction && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Cpu className="w-4 h-4 text-teal-600" />
                  ML Classification Record
                </div>
                <ConfidenceBadge
                  tier={complaint.mlPrediction.confidenceTier}
                  confidence={complaint.mlPrediction.confidence}
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                <div>
                  <span className="text-slate-500">Model:</span>{' '}
                  <span className="font-mono font-medium">{complaint.mlPrediction.modelName}</span>
                </div>
                <div>
                  <span className="text-slate-500">Version:</span>{' '}
                  <span className="font-mono font-medium">v{complaint.mlPrediction.modelVersion}</span>
                </div>
                <div>
                  <span className="text-slate-500">Predicted Category:</span>{' '}
                  <strong>{formatCode(complaint.mlPrediction.predictedCategory)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Predicted Subcategory:</span>{' '}
                  <strong>{formatCode(complaint.mlPrediction.predictedSubcategory)}</strong>
                </div>
              </div>
              <p className="text-xs text-slate-600">{complaint.mlPrediction.explanation}</p>
            </div>
          )}

          {/* Citizen Lifecycle Controls */}
          {!isAdmin && (complaint.status === 'OPEN' || complaint.status === 'PENDING_USER_CONFIRMATION') && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900">Citizen Actions</h2>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Optional comment or reason..."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                {complaint.status === 'PENDING_USER_CONFIRMATION' && (
                  <>
                    <button
                      onClick={() => handleCitizenAction('CONFIRM_RESOLUTION')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Confirm Resolution
                    </button>
                    <button
                      onClick={() => handleCitizenAction('REJECT_RESOLUTION')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium"
                    >
                      <XCircle className="w-4 h-4" /> Reject &amp; Reopen
                    </button>
                  </>
                )}
                {complaint.status === 'OPEN' && (
                  <button
                    onClick={() => handleCitizenAction('CANCEL')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium"
                  >
                    Cancel Complaint
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Admin Lifecycle & Category Controls */}
          {isAdmin && complaint.status !== 'RESOLVED' && complaint.status !== 'CANCELLED' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldAlert className="w-4 h-4 text-teal-600" /> Administrator Workflow Controls
              </div>
              <div className="space-y-3">
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Audit reason for status change..."
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
                {complaint.status === 'IN_PROGRESS' && (
                  <input
                    type="text"
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Resolution note for citizen confirmation..."
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  {complaint.status === 'OPEN' && (
                    <button
                      onClick={() => handleAdminStatus('IN_PROGRESS')}
                      className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
                    >
                      Move to In Progress
                    </button>
                  )}
                  {complaint.status === 'IN_PROGRESS' && (
                    <button
                      onClick={() => handleAdminStatus('PENDING_USER_CONFIRMATION')}
                      className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
                    >
                      Request Citizen Confirmation
                    </button>
                  )}
                  <button
                    onClick={() => handleAdminStatus('CANCELLED')}
                    className="px-4 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-sm font-medium"
                  >
                    Cancel (Requires Reason)
                  </button>
                </div>
              </div>

              <form onSubmit={handleCategoryOverride} className="pt-4 border-t border-slate-100 space-y-3">
                <div className="text-xs font-semibold text-slate-700">Verify / Override Category</div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <select
                    value={overrideCat}
                    onChange={(e) => setOverrideCat(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {taxonomy.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={overrideSub}
                    onChange={(e) => setOverrideSub(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {(selectedCatObj?.subcategories || []).map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
                >
                  Save Category Override
                </button>
              </form>
            </div>
          )}

          {/* Duplicate Candidates */}
          {complaint.duplicateCandidates?.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <GitCompare className="w-4 h-4 text-teal-600" /> Potential Duplicate Candidates
              </div>
              <div className="space-y-2">
                {complaint.duplicateCandidates.map((d) => (
                  <div key={d.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between gap-3">
                    <div>
                      <span className="font-mono font-semibold text-teal-700">{d.candidateTrackingCode}</span> —{' '}
                      <span className="font-medium text-slate-900">{d.candidateTitle}</span>
                      <div className="text-slate-500 mt-0.5">{d.explanation}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-semibold text-slate-900">{Math.round(d.similarityScore * 100)}% match</div>
                      <div className="text-slate-500">{d.reviewStatus}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Location Pin</h2>
            <HyderabadMap
              markers={[
                {
                  id: complaint.id,
                  trackingCode: complaint.trackingCode,
                  categoryCode: complaint.categoryCode,
                  subcategoryCode: complaint.subcategoryCode,
                  priority: complaint.priority,
                  status: complaint.status,
                  locality: complaint.locality,
                  latitude: complaint.publicLatitude,
                  longitude: complaint.publicLongitude,
                  locationPrecision: complaint.locationPrecision,
                  isSynthetic: complaint.isSynthetic,
                },
              ]}
              center={[complaint.publicLatitude || 17.425, complaint.publicLongitude || 78.435]}
              zoom={13}
              height="240px"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <History className="w-4 h-4 text-teal-600" /> Auditable Status History
            </div>
            <div className="space-y-3">
              {complaint.statusHistory?.map((h) => (
                <div key={h.id} className="flex items-start gap-3 text-xs">
                  <div className="w-2 h-2 rounded-full bg-teal-600 mt-1.5 shrink-0" />
                  <div>
                    <div className="font-medium text-slate-900">
                      {h.previousStatus ? `${formatCode(h.previousStatus)} → ` : ''}
                      {formatCode(h.newStatus)}
                    </div>
                    <div className="text-slate-600">{h.reason}</div>
                    <div className="text-slate-400 mt-0.5">
                      {h.actorName} ({h.actorRole}) · {new Date(h.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
