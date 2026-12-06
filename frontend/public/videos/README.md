# Optional Camera-Dive Video Asset

Place an optional 2–4 second pre-rendered camera-dive video at:

`frontend/public/videos/rag-camera-dive.mp4`

### Requirements
- **Duration**: ~2–4 seconds (`muted`, no audio, H.264 `.mp4`).
- **Opening frame**: Matches the RAG Assistant homepage focal preview composition.
- **Movement**: Continuous forward camera push through the dashboard preview.
- **Final frame**: Matches the initial viewport of `/dashboard` (background `#050505`, Black Aurora layout, scale, lighting).

When this file is absent, the application automatically uses the verified Framer Motion (`motion/react`) camera zoom-in transition.
