import { Outlet, Link } from 'react-router-dom'
import Sidebar from './Sidebar'
import { Menu, Settings as SettingsIcon } from 'lucide-react'
import { useState } from 'react'
import ThemeSwitcher from '../ui/ThemeSwitcher'

export default function Layout() {
    const [mobileOpen, setMobileOpen] = useState(false)

    return (
        <div className="relative flex min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] overflow-hidden">
            <div className="pointer-events-none fixed inset-0 aurora-gradient-bg opacity-65" />

            <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

            <main className="relative z-10 flex-1 flex flex-col h-screen overflow-hidden min-w-0">
                <header className="h-16 aurora-glass border-x-0 border-t-0 rounded-none flex items-center justify-between md:justify-end px-4 md:px-6 shrink-0">
                    <button
                        onClick={() => setMobileOpen(true)}
                        className="md:hidden p-2 rounded-xl hover:bg-[var(--surface-secondary)] text-[var(--text-secondary)]"
                        aria-label="Open menu"
                    >
                        <Menu size={20} />
                    </button>

                    <div className="flex items-center gap-2.5">
                        <ThemeSwitcher compact />
                        <Link
                            to="/settings"
                            className="btn-floating p-2 rounded-xl aurora-glass text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            title="Settings"
                        >
                            <SettingsIcon size={18} />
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
