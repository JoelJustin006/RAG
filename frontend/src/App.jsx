import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ChatProvider } from './context/ChatContext'
import { QuizJobProvider } from './context/QuizJobContext'
import { ToastProvider } from './components/ui/Toast'
import { CameraTransitionProvider } from './context/CameraTransitionContext'
import Layout from './components/layout/Layout'
import Landing from './pages/Landing'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Documents = lazy(() => import('./pages/Documents'))
const DocumentWorkspace = lazy(() => import('./pages/DocumentWorkspace'))
const Chat = lazy(() => import('./pages/Chat'))
const History = lazy(() => import('./pages/History'))
const Collections = lazy(() => import('./pages/Collections'))
const Search = lazy(() => import('./pages/Search'))
const AITools = lazy(() => import('./pages/AITools'))
const Settings = lazy(() => import('./pages/Settings'))

function PageFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-main)] text-sm text-[var(--text-secondary)]">
      Loading workspace...
    </div>
  )
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <PageFallback />
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <ChatProvider>
            <QuizJobProvider>
              <CameraTransitionProvider>
              <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/chat" element={<Chat />} />
                <Route path="/documents" element={<Documents />} />
                <Route path="/documents/:id/viewer" element={<DocumentWorkspace />} />
                <Route path="/history" element={<History />} />
                <Route path="/collections" element={<Collections />} />
                <Route path="/search" element={<Search />} />
                <Route path="/tools" element={<AITools />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
            </Routes>
            </Suspense>
            </CameraTransitionProvider>
            </QuizJobProvider>
          </ChatProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
