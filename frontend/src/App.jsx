import { lazy, Suspense, Component } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ChatProvider } from './context/ChatContext'
import { AIToolsJobProvider } from './context/AIToolsJobContext'
import { ToastProvider } from './components/ui/Toast'
import { CameraTransitionProvider } from './context/CameraTransitionContext'
import AuthRouteShell from './components/auth/AuthRouteShell'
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

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-main)] text-[var(--text-primary)] p-6 text-center space-y-3">
          <h2 className="text-lg font-semibold">Something went wrong loading this view</h2>
          <p className="text-xs text-[var(--text-secondary)] max-w-md">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-full bg-[var(--accent-primary)] text-white text-xs font-medium cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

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
            <AIToolsJobProvider>
              <CameraTransitionProvider>
                <RouteErrorBoundary>
                  <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route element={<AuthRouteShell />}>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
              </Route>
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
                </RouteErrorBoundary>
              </CameraTransitionProvider>
            </AIToolsJobProvider>
          </ChatProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
