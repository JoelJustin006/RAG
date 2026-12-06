import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ChatProvider } from './context/ChatContext'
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
    <div className="flex items-center justify-center py-20 text-sm text-slate-500">
      Loading workspace...
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ChatProvider>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route element={<Layout />}>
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
      </ChatProvider>
    </BrowserRouter>
  )
}
