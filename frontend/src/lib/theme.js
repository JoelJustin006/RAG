const THEME_KEY = 'rag_theme'

export function getSavedTheme() {
    return localStorage.getItem(THEME_KEY) || 'system'
}

export function applyTheme(theme) {
    const mode = theme || 'system'
    localStorage.setItem(THEME_KEY, mode)

    const root = document.documentElement
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    const shouldBeDark = mode === 'dark' || (mode === 'system' && prefersDark)

    if (shouldBeDark) {
        root.classList.add('dark')
    } else {
        root.classList.remove('dark')
    }
}
