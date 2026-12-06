import { useState, useEffect } from 'react'

const THEME_KEY = 'rag_theme'

export function getSavedTheme() {
    try {
        return localStorage.getItem(THEME_KEY) || 'system'
    } catch {
        return 'system'
    }
}

export function isDarkActive(theme = getSavedTheme()) {
    const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
    return theme === 'dark' || (theme === 'system' && prefersDark)
}

export function applyTheme(theme) {
    const mode = theme === 'light' || theme === 'dark' || theme === 'system' ? theme : 'system'
    try {
        localStorage.setItem(THEME_KEY, mode)
    } catch {
        // ignore storage quota/privacy mode errors
    }

    const root = document.documentElement
    const dark = isDarkActive(mode)
    if (dark) {
        root.classList.add('dark')
    } else {
        root.classList.remove('dark')
    }
    root.style.colorScheme = dark ? 'dark' : 'light'
    window.dispatchEvent(new CustomEvent('rag-theme-change', { detail: { theme: mode, isDark: dark } }))
}

export function initThemeListener() {
    if (typeof window === 'undefined' || !window.matchMedia) return () => {}
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onMediaChange = () => {
        if (getSavedTheme() === 'system') {
            applyTheme('system')
        }
    }
    const onStorageChange = (e) => {
        if (e.key === THEME_KEY) {
            applyTheme(e.newValue || 'system')
        }
    }
    media.addEventListener('change', onMediaChange)
    window.addEventListener('storage', onStorageChange)
    return () => {
        media.removeEventListener('change', onMediaChange)
        window.removeEventListener('storage', onStorageChange)
    }
}

export function useIsDark() {
    const [dark, setDark] = useState(() => isDarkActive())
    useEffect(() => {
        const sync = () => setDark(isDarkActive())
        window.addEventListener('rag-theme-change', sync)
        return () => window.removeEventListener('rag-theme-change', sync)
    }, [])
    return dark
}
