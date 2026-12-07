const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')

export const API_BASE_URL = rawBaseUrl

export function buildApiUrl(path) {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`
    return API_BASE_URL ? `${API_BASE_URL}${normalizedPath}` : normalizedPath
}
