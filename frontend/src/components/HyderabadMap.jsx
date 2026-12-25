import React, { useEffect, useRef } from 'react'
import L from 'leaflet'
import { formatCode } from './StatusBadge'

const CATEGORY_COLORS = {
  ROADS_AND_FOOTPATHS: '#0d9488',
  SANITATION_AND_WASTE: '#d97706',
  WATER_SUPPLY: '#0284c7',
  DRAINAGE_AND_SEWERAGE: '#7c3aed',
  STREETLIGHTS_AND_ELECTRICAL: '#ea580c',
  PUBLIC_SPACES_AND_PARKS: '#16a34a',
  OTHER_CIVIC_ISSUE: '#64748b',
}

export default function HyderabadMap({
  markers = [],
  hotspots = [],
  interactivePick = false,
  selectedPos = null,
  onPickPosition = null,
  height = '440px',
  center = [17.425, 78.435],
  zoom = 12,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerGroupRef = useRef(null)
  const pickMarkerRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    layerGroupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !interactivePick || !onPickPosition) return

    const handleClick = (e) => {
      onPickPosition({ lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) })
    }
    map.on('click', handleClick)
    return () => {
      map.off('click', handleClick)
    }
  }, [interactivePick, onPickPosition])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (pickMarkerRef.current) {
      pickMarkerRef.current.remove()
      pickMarkerRef.current = null
    }
    if (selectedPos?.lat && selectedPos?.lng) {
      pickMarkerRef.current = L.circleMarker([selectedPos.lat, selectedPos.lng], {
        radius: 9,
        color: '#0f172a',
        weight: 2.5,
        fillColor: '#0d9488',
        fillOpacity: 0.9,
      }).addTo(map)
      map.setView([selectedPos.lat, selectedPos.lng], Math.max(map.getZoom(), 13), { animate: true })
    }
  }, [selectedPos])

  useEffect(() => {
    const group = layerGroupRef.current
    if (!group) return
    group.clearLayers()

    // Draw DBSCAN hotspot circles first
    hotspots.forEach((h) => {
      L.circle([h.centroid_lat, h.centroid_lng], {
        radius: h.radius_meters || 2000,
        color: h.severity_level === 'HIGH' ? '#e11d48' : '#d97706',
        weight: 1.5,
        fillColor: h.severity_level === 'HIGH' ? '#fb7185' : '#fbbf24',
        fillOpacity: 0.14,
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.4">
            <strong>Hotspot Cluster #${h.cluster_id}</strong> (${h.severity_level})<br/>
            Locality: ${h.dominant_locality}<br/>
            Complaints: ${h.complaint_count}<br/>
            Dominant: ${formatCode(h.dominant_category)}
          </div>`
        )
        .addTo(group)
    })

    // Draw privacy-safe complaint markers
    markers.forEach((m) => {
      if (m.latitude == null || m.longitude == null) return
      const color = CATEGORY_COLORS[m.categoryCode] || '#64748b'
      L.circleMarker([m.latitude, m.longitude], {
        radius: 7,
        color: '#ffffff',
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.92,
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45">
            <div style="font-family:monospace;font-weight:600;color:#0f172a">${m.trackingCode}</div>
            <div><strong>${formatCode(m.categoryCode)}</strong> · ${formatCode(m.subcategoryCode)}</div>
            <div>Locality: ${m.locality} · Precision: ${m.locationPrecision}</div>
            <div>Status: ${formatCode(m.status)} · Priority: ${m.priority}</div>
            ${m.isSynthetic ? '<div style="color:#b45309;margin-top:2px">Synthetic Demo Record</div>' : ''}
          </div>`
        )
        .addTo(group)
    })
  }, [markers, hotspots])

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full rounded-lg border border-slate-200 overflow-hidden bg-slate-100"
    />
  )
}
