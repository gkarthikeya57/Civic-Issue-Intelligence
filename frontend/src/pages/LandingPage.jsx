import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Cpu, GitCompare, MapPin, Search, ShieldCheck } from 'lucide-react'

export default function LandingPage() {
  const [trackCode, setTrackCode] = useState('')
  const navigate = useNavigate()

  const handleTrack = (e) => {
    e.preventDefault()
    if (trackCode.trim()) {
      navigate(`/track/${encodeURIComponent(trackCode.trim())}`)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center font-bold text-sm">CI</div>
            <span className="font-semibold tracking-tight">Civic Issue Intelligence</span>
          </div>
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/intelligence/map" className="text-slate-300 hover:text-white hidden sm:inline">
              Live Map
            </Link>
            <Link to="/intelligence/model" className="text-slate-300 hover:text-white hidden sm:inline">
              ML Lab
            </Link>
            <Link to="/track" className="text-slate-300 hover:text-white">
              Track
            </Link>
            <Link to="/login" className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium">
              Sign In
            </Link>
            <Link to="/register" className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-medium">
              Report Issue
            </Link>
          </nav>
        </div>
      </header>

      <section className="bg-slate-950 text-white pt-16 pb-20 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-300 text-xs font-medium">
              Hyderabad Urban Infrastructure · ML-First Civic Platform
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
              Intelligent civic complaint triage, duplicate detection, and spatial analytics.
            </h1>
            <p className="text-slate-300 text-lg max-w-2xl leading-relaxed">
              Citizens report urban issues across Hyderabad with privacy-aware location pins. Trained NLP pipelines classify
              complaints with calibrated confidence, flag potential duplicates, and surface DBSCAN geographic hotspots.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-medium text-sm"
              >
                Open Workspace <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/intelligence/model"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm border border-slate-700"
              >
                Inspect ML Evaluation
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-white">Public Complaint Tracker</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Enter a tracking code (e.g., <span className="font-mono text-teal-300">CII-2026-SYN001</span>) to view
                  audited lifecycle status.
                </p>
              </div>
              <form onSubmit={handleTrack} className="flex gap-2">
                <input
                  type="text"
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  placeholder="CII-2026-SYN001"
                  className="flex-1 px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 font-mono"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium inline-flex items-center gap-1.5"
                >
                  <Search className="w-4 h-4" /> Track
                </button>
              </form>
              <div className="pt-3 border-t border-slate-800 text-xs text-slate-400">
                Note: Demonstration records are explicitly labelled as synthetic Hyderabad scenarios.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Cpu,
              title: 'Incident-Aware NLP',
              desc: 'TF-IDF word + char n-grams with Linear SVM & Logistic Regression, evaluated via GroupShuffleSplit to prevent leakage.',
            },
            {
              icon: GitCompare,
              title: 'Hybrid Duplicate Matching',
              desc: 'Combines Haversine geographic proximity with TF-IDF cosine similarity and category compatibility for human review.',
            },
            {
              icon: MapPin,
              title: 'DBSCAN Spatial Hotspots',
              desc: 'Identifies recurring infrastructure clusters across Hyderabad while enforcing EXACT, OFFSET, and LOCALITY privacy modes.',
            },
            {
              icon: ShieldCheck,
              title: 'Audited Lifecycle',
              desc: 'Strict OPEN -> IN_PROGRESS -> PENDING_USER_CONFIRMATION -> RESOLVED workflow with citizen confirmation and audit logs.',
            },
          ].map((f) => {
            const Icon = f.icon
            return (
              <div key={f.title} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-slate-900">{f.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
