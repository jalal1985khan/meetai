import { HttpError } from "@/lib/api"

export type ElevenLabsTranscriptionResult = {
  text: string
  languageCode?: string
  languageProbability?: number
  words?: Array<{
    text: string
    start: number
    end: number
    speaker_id?: string
    type: string
  }>
  transcriptionId?: string
}

export async function transcribeWithElevenLabs(
  audioBuffer: Buffer,
  mimeType = "audio/webm",
  diarize = false
): Promise<ElevenLabsTranscriptionResult> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
  if (
    !apiKey &&
    process.env.OPENAI_API_KEY &&
    process.env.OPENAI_BASE_URL?.replace(/\/$/, "") ===
      "https://openrouter.ai/api/v1"
  ) {
    const format = mimeType.includes("wav")
      ? "wav"
      : mimeType.includes("mp4")
        ? "mp4"
        : mimeType.includes("ogg")
          ? "ogg"
          : "webm"
    const response = await fetch(
      "https://openrouter.ai/api/v1/audio/transcriptions",
      {
        method: "POST",
        signal: AbortSignal.timeout(40000),
        headers: {
          Authorization: "Bearer " + process.env.OPENAI_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "elevenlabs/scribe-v2",
          input_audio: { data: audioBuffer.toString("base64"), format },
          diarize,
          response_format: "verbose_json",
        }),
      }
    )
    if (!response.ok) {
      throw new HttpError(
        502,
        `Speech service failed (${response.status}). Check your OPENAI_API_KEY and billing.`
      )
    }
    const data = (await response.json()) as {
      text: string
      language?: string
      words?: Array<{
        word: string
        start: number
        end: number
        speaker?: number
      }>
    }
    return {
      text: data.text.trim(),
      languageCode: data.language,
      words: data.words?.map((w) => ({
        text: w.word,
        start: w.start,
        end: w.end,
        type: "word",
        speaker_id:
          w.speaker == null ? undefined : "speaker_" + (w.speaker + 1),
      })),
    }
  }
  if (!apiKey) {
    throw new HttpError(
      503,
      "ELEVENLABS_API_KEY is not configured on the server."
    )
  }

  const formData = new FormData()
  // Determine file extension from mimeType
  const ext = mimeType.includes("wav")
    ? "wav"
    : mimeType.includes("mp4") || mimeType.includes("m4a")
      ? "m4a"
      : mimeType.includes("ogg")
        ? "ogg"
        : "webm"

  const blob = new Blob([new Uint8Array(audioBuffer)], { type: mimeType })
  formData.append("file", blob, `audio.${ext}`)
  formData.append("model_id", process.env.ELEVENLABS_MODEL || "scribe_v3")
  if (diarize) formData.set("diarize", "true")
  formData.append("tag_audio_events", "true")

  const response = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    signal: AbortSignal.timeout(40000),
    headers: {
      "xi-api-key": apiKey,
    },
    body: formData,
  })

  if (!response.ok) {
    const errorText = (await response.text()).slice(0, 200)
    throw new HttpError(
      502,
      `ElevenLabs STT failed (${response.status}): ${errorText || "Check API key and ELEVENLABS_MODEL."}`
    )
  }

  const data = (await response.json()) as {
    text: string
    language_code?: string
    language_probability?: number
    words?: Array<{
      text: string
      start: number
      end: number
      type: string
    }>
    transcription_id?: string
  }

  return {
    text: data.text?.trim() ?? "",
    languageCode: data.language_code,
    languageProbability: data.language_probability,
    words: data.words,
    transcriptionId: data.transcription_id,
  }
}
