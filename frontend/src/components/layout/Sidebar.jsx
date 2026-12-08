import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
    LayoutDashboard, MessageSquare, FileText, FolderOpen,
    Search, History, Sparkles, Settings, Menu, X, LogOut
} from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import StatusBadge from '../ui/StatusBadge'

const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'AI Chat', path: '/chat', icon: MessageSquare },
    { label: 'Documents', path: '/documents', icon: FileText },
    { label: 'Collections', path: '/collections', icon: FolderOpen },
    { label: 'Search', path: '/search', icon: Search },
    { label: 'History', path: '/history', icon: History },
    { label: 'AI Tools', path: '/tools', icon: Sparkles },
    { label: 'Settings', path: '/settings', icon: Settings },
]

export default function Sidebar({ mobileOpen = false, onCloseMobile }) {
    const [isCollapsed, setIsCollapsed] = useState(false)
    const [providerState, setProviderState] = useState({ status: 'checking', provider: null })
    const location = useLocation()
    const navigate = useNavigate()
    const { isAuthenticated, user, logout } = useAuth()

    useEffect(() => {
        if (!isAuthenticated) return
        const checkStatus = async () => {
            try {
                const { data } = await api.get('/ollama/status')
                setProviderState({
                    status: data?.status === 'ok' ? 'ok' : 'error',
                    provider: data?.provider || null,
                })
            } catch (err) {
                setProviderState({
                    status: 'error',
                    provider: err.response?.data?.provider || null,
                })
            }
        }
        checkStatus()
        const interval = setInterval(checkStatus, 15000)
        return () => clearInterval(interval)
    }, [isAuthenticated])

    const providerLabel =
        providerState.provider === 'gemini'
            ? 'Gemini'
            : providerState.provider === 'ollama'
                ? 'Ollama'
                : 'AI'

    const handleLogout = async () => {
        if (onCloseMobile) onCloseMobile()
        await logout()
        navigate('/login', { replace: true })
    }

    const content = (
        <aside className={`${isCollapsed ? 'w-20' : 'w-64'} aurora-glass border-y-0 border-l-0 rounded-none transition-all duration-300 flex flex-col h-full`}>
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between h-16">
                <Link
                    to="/"
                    onClick={onCloseMobile}
                    title="Go to Homepage"
                    className="font-bold text-base tracking-tight flex items-center gap-2.5 hover:opacity-85 transition-opacity cursor-pointer min-w-0"
                >
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#695CE7] via-[#648CFF] to-[#42D6E8] flex items-center justify-center text-white shadow-[0_4px_16px_-2px_rgba(139,124,255,0.5)] shrink-0">
                        <Sparkles size={15} />
                    </div>
                    {!isCollapsed && <span className="truncate">RAG Assistant</span>}
                </Link>
                <button
                    onClick={() => (mobileOpen && onCloseMobile ? onCloseMobile() : setIsCollapsed(!isCollapsed))}
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-2 rounded-lg hover:bg-[var(--surface-secondary)]/80 transition-colors shrink-0 cursor-pointer"
                    aria-label="Toggle sidebar"
                >
                    {mobileOpen ? <X size={18} /> : isCollapsed ? <Menu size={18} /> : <X size={18} />}
                </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                    const isActive =
                        location.pathname === item.path ||
                        (item.path === '/chat' && location.pathname.startsWith('/chat')) ||
                        (item.path === '/documents' && location.pathname.startsWith('/documents'))
                    const Icon = item.icon
                    return (
                        <Link
                            key={item.path}
                            to={item.path}
                            onClick={onCloseMobile}
                            className={`motion-minimal-row flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium border ${
                                isActive
                                    ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] border-[var(--accent-primary)]/30 shadow-[0_0_20px_-6px_rgba(155,135,255,0.45)]'
                                    : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]/70 hover:text-[var(--text-primary)]'
                            } ${isCollapsed ? 'justify-center' : ''}`}
                            title={isCollapsed ? item.label : undefined}
                        >
                            <Icon size={18} className="shrink-0" />
                            {!isCollapsed && <span>{item.label}</span>}
                        </Link>
                    )
                })}
            </nav>

            <div className="p-3 border-t border-[var(--border-subtle)] space-y-2">
                {user && !isCollapsed && (
                    <div className="px-3.5 py-2.5 rounded-2xl bg-[var(--surface-secondary)]/70 border border-[var(--border-subtle)]">
                        <p className="text-xs font-semibold truncate text-[var(--text-primary)]">{user.full_name}</p>
                        <p className="text-[11px] truncate text-[var(--text-muted)]">{user.email}</p>
                    </div>
                )}

                <div className={`flex items-center px-2 py-1 ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
                    {isCollapsed ? (
                        <span
                            className={`w-2.5 h-2.5 rounded-full ${
                                providerState.status === 'ok'
                                    ? 'bg-emerald-500'
                                    : providerState.status === 'error'
                                        ? 'bg-rose-500'
                                        : 'bg-amber-400 animate-pulse'
                            }`}
                            title={`${providerLabel}: ${providerState.status}`}
                        />
                    ) : (
                        <StatusBadge
                            tone={providerState.status === 'ok' ? 'ok' : providerState.status === 'error' ? 'error' : 'warning'}
                            pulse={providerState.status === 'checking'}
                            className="w-full justify-center py-1.5"
                        >
                            {providerLabel}: {providerState.status === 'ok' ? 'Connected' : providerState.status === 'error' ? 'Offline' : 'Checking...'}
                        </StatusBadge>
                    )}
                </div>

                <button
                    onClick={handleLogout}
                    title="Log out"
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer ${isCollapsed ? 'justify-center' : ''}`}
                >
                    <LogOut size={16} className="shrink-0" />
                    {!isCollapsed && <span>Log out</span>}
                </button>
            </div>
        </aside>
    )

    return (
        <>
            <div className="hidden md:block h-screen sticky top-0 shrink-0">{content}</div>
            {mobileOpen && (
                <div className="fixed inset-0 z-50 md:hidden flex">
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onCloseMobile} />
                    <div className="relative z-10 h-full">{content}</div>
                </div>
            )}
        </>
    )
}
