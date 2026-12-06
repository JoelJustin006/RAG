# Phosphor-Style Pre-Rendered Transition Media Assets

Place the four frame-matched pre-rendered assets in this directory (`frontend/public/media/`) to enable the full 4–6 second camera-dive transition:

1. `hero-loop.mp4`
   - Seamless looping hero background/preview video (`muted`, `autoplay`, `loop`, `playsinline`, no audio).
   - Opening frame must match the first frame of `workspace-dive.mp4`.

2. `workspace-dive.mp4`
   - 4–6 second forward camera push into the RAG Assistant AI Workspace preview, passing through the screen with a restrained violet (`#9B87FF`) / cyan (`#43D9E8`) digital streak near the end (`muted`, no audio).
   - First frame must match `hero-loop.mp4`.
   - Final frame must match `workspace-match.webp`.

3. `workspace-match.webp`
   - Still image matching the exact final frame of `workspace-dive.mp4` and the opening frame of `workspace-return.mp4`.
   - Used as the visual bridge while mounting `/dashboard` (or `/register`).

4. `workspace-return.mp4`
   - Separately rendered reverse camera pull-back (do not rely on negative `playbackRate`).
   - First frame must match `workspace-match.webp`.
   - Final frame must match `hero-loop.mp4`.
