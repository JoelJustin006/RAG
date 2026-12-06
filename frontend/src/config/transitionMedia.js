export const TRANSITION_STATES = {
    HERO_IDLE: 'HERO_IDLE',
    DIVE_PLAYING: 'DIVE_PLAYING',
    WORKSPACE_BRIDGE: 'WORKSPACE_BRIDGE',
    WORKSPACE_ACTIVE: 'WORKSPACE_ACTIVE',
    RETURN_PLAYING: 'RETURN_PLAYING',
}

/**
 * Expected local pre-rendered media assets for the Phosphor-style camera dive.
 * Place rendered files in frontend/public/media/ to activate pre-rendered playback.
 * When any asset is absent, the transition engine falls back to a short fade
 * without substituting a CSS scale animation.
 */
export const TRANSITION_MEDIA = {
    heroLoop: '/media/hero-loop.mp4',
    diveVideo: '/media/workspace-dive.mp4',
    workspaceMatchFrame: '/media/workspace-match.webp',
    returnVideo: '/media/workspace-return.mp4',
}

async function assetExists(url) {
    try {
        const res = await fetch(url, { method: 'HEAD' })
        const contentType = res.headers.get('content-type') || ''
        // Vite dev server returns 200 text/html for missing public files (SPA fallback)
        if (!res.ok || contentType.includes('text/html')) {
            return false
        }
        return true
    } catch {
        return false
    }
}

export async function probeTransitionMedia() {
    const [heroLoop, diveVideo, workspaceMatchFrame, returnVideo] = await Promise.all([
        assetExists(TRANSITION_MEDIA.heroLoop),
        assetExists(TRANSITION_MEDIA.diveVideo),
        assetExists(TRANSITION_MEDIA.workspaceMatchFrame),
        assetExists(TRANSITION_MEDIA.returnVideo),
    ])

    return {
        heroLoop,
        diveVideo,
        workspaceMatchFrame,
        returnVideo,
        canPlayDive: diveVideo && workspaceMatchFrame,
        canPlayReturn: returnVideo,
    }
}
