export const TRANSITION_STATES = {
    HOME_IDLE: 'HOME_IDLE',
    ZOOMING_IN: 'ZOOMING_IN',
    VIDEO_TRANSITION: 'VIDEO_TRANSITION',
    DASHBOARD_REVEAL: 'DASHBOARD_REVEAL',
    DASHBOARD_ACTIVE: 'DASHBOARD_ACTIVE',
}

/**
 * Optional custom camera-dive video asset path (relative to frontend/public).
 * If missing or unreadable, the Framer Motion zoom transition handles the
 * complete cinematic entrance automatically.
 */
export const TRANSITION_VIDEO_PATH = '/videos/rag-camera-dive.mp4'

export async function probeTransitionVideo(url = TRANSITION_VIDEO_PATH) {
    try {
        const res = await fetch(url, { method: 'HEAD' })
        const contentType = res.headers.get('content-type') || ''
        if (!res.ok || contentType.includes('text/html')) {
            return false
        }
        return true
    } catch {
        return false
    }
}
