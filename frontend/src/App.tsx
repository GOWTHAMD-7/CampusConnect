import { Suspense, lazy } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Showcase from './pages/Showcase'
import Login from './pages/Login'

const StudentDashboard = lazy(() => import('./pages/StudentDashboard'))
const TeacherDashboard = lazy(() => import('./pages/TeacherDashboard'))
const SocialMedia = lazy(() => import('./pages/SocialMedia'))
const StudentAchievements = lazy(() => import('./pages/StudentAchievements'))
const ContentUpload = lazy(() => import('./pages/ContentUpload'))
const StudentSegmentation = lazy(() => import('./pages/StudentSegmentation'))
const AlertManagement = lazy(() => import('./pages/AlertManagement'))
const ResumeChecker = lazy(() => import('./pages/ResumeChecker'))
const VoiceInterview = lazy(() => import('./pages/VoiceInterview'))
const TeacherComingSoon = lazy(() => import('./pages/TeacherComingSoon'))

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
      Loading workspace...
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Showcase />} />
            <Route path="/login" element={<Login />} />

            <Route
              path="/student"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/social-media"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <SocialMedia />
                </ProtectedRoute>
              }
            />
            <Route
              path="/content-upload"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <ContentUpload />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resume-bot"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <ResumeChecker />
                </ProtectedRoute>
              }
            />
            <Route
              path="/voice-interview"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <VoiceInterview />
                </ProtectedRoute>
              }
            />

            <Route
              path="/teacher"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student-achievements"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <StudentAchievements />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student-segmentation"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <StudentSegmentation />
                </ProtectedRoute>
              }
            />
            <Route
              path="/alert-management"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <AlertManagement />
                </ProtectedRoute>
              }
            />

            <Route
              path="/teacher-coming-soon"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'TEACHER']}>
                  <TeacherComingSoon />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Router>
    </AuthProvider>
  )
}

export default App
