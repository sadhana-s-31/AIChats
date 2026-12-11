/**
 * AI Circle — Local Kyutai Pocket TTS Client Utility
 * Connects to http://localhost:8005 for local CPU/GPU TTS synthesis and custom .wav voice prompts.
 */
(function (global) {
    const DEFAULT_BASE_URL = global.AIC_POCKET_TTS_URL || "http://localhost:8005";

    async function parseErrorDetail(resp, fallbackMsg) {
        const data = await resp.json().catch(() => null);
        if (data?.detail) return String(data.detail);
        if (data?.error) return String(data.error);
        return fallbackMsg;
    }

    async function checkHealth() {
        const resp = await fetch(`${DEFAULT_BASE_URL}/api/health`);
        if (!resp.ok) {
            throw new Error(await parseErrorDetail(resp, "Local Pocket TTS server is unavailable."));
        }
        return resp.json();
    }

    async function listVoices() {
        const resp = await fetch(`${DEFAULT_BASE_URL}/api/voices`);
        if (!resp.ok) {
            throw new Error(await parseErrorDetail(resp, "Could not fetch local Pocket TTS voices."));
        }
        return resp.json();
    }

    async function synthesize(text, voiceId = "alba", signal = null) {
        const resp = await fetch(`${DEFAULT_BASE_URL}/api/tts`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, voice_id: voiceId || "alba" }),
            ...(signal ? { signal } : {}),
        });
        if (!resp.ok) {
            throw new Error(await parseErrorDetail(resp, "Local Pocket TTS speech synthesis failed."));
        }
        return resp.blob();
    }

    async function uploadVoiceSample(voiceId, fileBlob, filename = "sample.wav") {
        const formData = new FormData();
        formData.append("voice_id", voiceId);
        formData.append("file", fileBlob, filename);

        const resp = await fetch(`${DEFAULT_BASE_URL}/api/voices/upload`, {
            method: "POST",
            body: formData,
        });
        if (!resp.ok) {
            throw new Error(await parseErrorDetail(resp, "Could not upload custom .wav voice sample."));
        }
        return resp.json();
    }

    async function deleteVoice(voiceId) {
        const resp = await fetch(`${DEFAULT_BASE_URL}/api/voices/${encodeURIComponent(voiceId)}`, {
            method: "DELETE",
        });
        if (!resp.ok) {
            throw new Error(await parseErrorDetail(resp, "Could not delete custom Pocket TTS voice."));
        }
        return resp.json();
    }

    function encodeAudioBufferToWav(audioBuffer) {
        const numSamples = audioBuffer.length;
        const numChannels = Math.max(1, audioBuffer.numberOfChannels || 1);
        const sampleRate = audioBuffer.sampleRate || 24000;
        const dataBytes = numSamples * 2;
        const buffer = new ArrayBuffer(44 + dataBytes);
        const view = new DataView(buffer);

        const writeAscii = (offset, str) => {
            for (let i = 0; i < str.length; i += 1) {
                view.setUint8(offset + i, str.charCodeAt(i));
            }
        };

        writeAscii(0, "RIFF");
        view.setUint32(4, 36 + dataBytes, true);
        writeAscii(8, "WAVE");
        writeAscii(12, "fmt ");
        view.setUint32(16, 16, true); // PCM chunk size
        view.setUint16(20, 1, true); // PCM format
        view.setUint16(22, 1, true); // mono
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * 2, true); // byte rate
        view.setUint16(32, 2, true); // block align
        view.setUint16(34, 16, true); // bits per sample
        writeAscii(36, "data");
        view.setUint32(40, dataBytes, true);

        const channels = [];
        for (let ch = 0; ch < numChannels; ch += 1) {
            channels.push(audioBuffer.getChannelData(ch));
        }

        let offset = 44;
        for (let i = 0; i < numSamples; i += 1) {
            let sample = 0;
            for (let ch = 0; ch < numChannels; ch += 1) {
                sample += channels[ch][i] || 0;
            }
            sample /= numChannels;
            const clamped = Math.max(-1, Math.min(1, sample));
            view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
            offset += 2;
        }

        return new Blob([buffer], { type: "audio/wav" });
    }

    async function blobToWavBlob(audioBlob) {
        if (!audioBlob) {
            throw new Error("No audio sample provided.");
        }
        if (typeof audioBlob.slice === "function" && typeof audioBlob.arrayBuffer === "function") {
            const headBuf = await audioBlob.slice(0, 12).arrayBuffer();
            if (headBuf.byteLength >= 12) {
                const head = new Uint8Array(headBuf);
                const riff = String.fromCharCode(head[0], head[1], head[2], head[3]);
                const wave = String.fromCharCode(head[8], head[9], head[10], head[11]);
                if (riff === "RIFF" && wave === "WAVE") {
                    return audioBlob.type === "audio/wav" ? audioBlob : new Blob([audioBlob], { type: "audio/wav" });
                }
            }
        }

        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (typeof AudioCtx !== "function" || typeof audioBlob.arrayBuffer !== "function") {
            throw new Error("WAV conversion is unavailable in this browser. Please upload a .wav file instead.");
        }

        const ctx = new AudioCtx();
        try {
            const rawBuf = await audioBlob.arrayBuffer();
            const audioBuffer = await ctx.decodeAudioData(rawBuf);
            return encodeAudioBufferToWav(audioBuffer);
        } catch (err) {
            throw new Error("Could not convert recorded audio to .wav. Please try again or upload a .wav file.");
        } finally {
            if (typeof ctx.close === "function") {
                await ctx.close().catch(() => {});
            }
        }
    }

    function createAudioPlayerFromBlob(wavBlob) {
        const objectUrl = URL.createObjectURL(wavBlob);
        const audio = new Audio(objectUrl);
        return {
            audio,
            objectUrl,
            revoke: () => URL.revokeObjectURL(objectUrl),
        };
    }

    global.AICirclePocketTTS = {
        BASE_URL: DEFAULT_BASE_URL,
        checkHealth,
        listVoices,
        synthesize,
        uploadVoiceSample,
        deleteVoice,
        encodeAudioBufferToWav,
        blobToWavBlob,
        createAudioPlayerFromBlob,
    };
})(window);
