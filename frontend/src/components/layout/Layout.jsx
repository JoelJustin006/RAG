import { Outlet, Link } from 'react-router-dom'
import Sidebar from './Sidebar'
import { Moon, Sun, Menu, Settings as SettingsIcon } from 'lucide-react'
import { useState, useEffect } from 'react'
import { applyTheme, isDarkActive } from '../../lib/theme'

export default function Layout() {
    const [mobileOpen, setMobileOpen] = useState(false)
    const [isDark, setIsDark] = useState(() => isDarkActive())

    useEffect(() => {
        const onThemeChange = (e) => {
            setIsDark(Boolean(e.detail?.isDark))
        }
        window.addEventListener('rag-theme-change', onThemeChange)
        return () => window.removeEventListener('rag-theme-change', onThemeChange)
    }, [])

    const toggleTheme = () => {
        const next = isDark ? 'light' : 'dark'
        applyTheme(next)
    }

    return (
        <div className="flex min-h-screen bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-zinc-100">
            <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

            <main className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
                <header className="h-16 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between md:justify-end px-4 md:px-6 bg-white dark:bg-zinc-950 shrink-0">
                    <button
                        onClick={() => setMobileOpen(true)}
                        className="md:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300"
                        aria-label="Open menu"
                    >
                        <Menu size={20} />
                    </button>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={toggleTheme}
                            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 transition-colors"
                            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                        >
                            {isDark ? <Sun size={19} /> : <Moon size={19} />}
                        </button>
                        <Link
                            to="/settings"
                            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 transition-colors"
                            title="Settings"
                        >
                            <SettingsIcon size={19} />
                        </Link>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
                    <Outlet />
                </div>
            </main>
        </div>
    )
}
