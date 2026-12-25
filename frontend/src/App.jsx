import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import AppLayout from './components/AppLayout'
import LandingPage from './pages/LandingPage'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import TrackComplaintPage from './pages/TrackComplaintPage'
import { CitizenDashboard, MyComplaintsPage, SubmitComplaintPage } from './pages/CitizenPages'
import ComplaintDetailPage from './pages/ComplaintDetailPage'
import { AdminComplaintsPage, AdminDashboard, DuplicateReviewPage } from './pages/AdminPages'
import {
  DatasetAnalyticsPage,
  GeospatialMapPage,
  ModelEvaluationPage,
  ProfilePage,
} from './pages/IntelligencePages'

function RequireAuth({ children, adminOnly = false }) {
  const { user, isAdmin } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (adminOnly && !isAdmin) return <Navigate to="/citizen/dashboard" replace />
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route element={<AppLayout />}>
            <Route path="/track" element={<TrackComplaintPage />} />
            <Route path="/track/:code" element={<TrackComplaintPage />} />

            <Route
              path="/citizen/dashboard"
              element={
                <RequireAuth>
                  <CitizenDashboard />
                </RequireAuth>
              }
            />
            <Route
              path="/citizen/submit"
              element={
                <RequireAuth>
                  <SubmitComplaintPage />
                </RequireAuth>
              }
            />
            <Route
              path="/citizen/complaints"
              element={
                <RequireAuth>
                  <MyComplaintsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/complaints/:id"
              element={
                <RequireAuth>
                  <ComplaintDetailPage />
                </RequireAuth>
              }
            />

            <Route
              path="/admin/dashboard"
              element={
                <RequireAuth adminOnly>
                  <AdminDashboard />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/complaints"
              element={
                <RequireAuth adminOnly>
                  <AdminComplaintsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/duplicates"
              element={
                <RequireAuth adminOnly>
                  <DuplicateReviewPage />
                </RequireAuth>
              }
            />

            <Route path="/intelligence/map" element={<GeospatialMapPage />} />
            <Route path="/intelligence/model" element={<ModelEvaluationPage />} />
            <Route path="/intelligence/dataset" element={<DatasetAnalyticsPage />} />

            <Route
              path="/profile"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
