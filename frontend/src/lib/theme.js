const THEME_KEY = 'rag_theme'

export function getSavedTheme() {
    return localStorage.getItem(THEME_KEY) || 'system'
}

export function isDarkActive(theme = getSavedTheme()) {
    const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
    return theme === 'dark' || (theme === 'system' && prefersDark)
}

export function applyTheme(theme) {
    const mode = theme || 'system'
    localStorage.setItem(THEME_KEY, mode)

    const root = document.documentElement
    const dark = isDarkActive(mode)
    if (dark) {
        root.classList.add('dark')
    } else {
        root.classList.remove('dark')
    }
    window.dispatchEvent(new CustomEvent('rag-theme-change', { detail: { theme: mode, isDark: dark } }))
}

export function initThemeListener() {
    if (typeof window === 'undefined' || !window.matchMedia) return () => {}
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
        if (getSavedTheme() === 'system') {
            applyTheme('system')
        }
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
}
