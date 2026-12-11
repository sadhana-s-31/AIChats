# Custom Voice Reference Clips (`tts_server/voices/`)

Drop clean `.wav` voice reference clips here to register custom voices for Kyutai's **Pocket TTS** (`pocket-tts`) local server, or upload them via the **Settings & Language → Local Pocket TTS** UI / `POST http://localhost:8005/api/voices/upload`.

## Recommended Audio Guidelines
- Format: `.wav` (16-bit PCM mono or stereo; 24 kHz or 44.1 kHz recommended)
- Duration: 5–30 seconds of clean, clear speech with minimal background noise
- Naming: `<voice_id>.wav` (for example `narrator.wav` registers `voice_id = "narrator"`)

Pre-generated `.safetensors` voice embeddings cached by the server are stored in `tts_server/voices/cache/` for fast startup and repeated synthesis.
