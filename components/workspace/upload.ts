import { api } from "./shared"
export async function upload(
  input: File,
  progress: (message: string) => void,
  options?: { language?: string; template?: string }
) {
  if (input.size > 100000000) throw Error("Choose a recording under 100 MB.")
  const audio = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(
    await input.arrayBuffer()
  )
  if (audio.duration > 3600)
    throw Error("Choose a recording of up to one hour.")
  const { meeting } = await api("", {
    meetUrl: "https://recording.invalid/import",
    sourceMode: "manual_import",
    ...(options?.language ? { language: options.language } : {}),
    ...(options?.template ? { template: options.template } : {}),
  })
  const path = "/" + meeting.id
  await api(path + "/start", { consented: true })
  let hasError = false
  let primaryError: unknown
  try {
    await api(path, { title: input.name.slice(0, 120) }, "PATCH")
    const start = Date.now()
    let samples: Float32Array
    if (audio.numberOfChannels <= 1) {
      samples =
        audio.numberOfChannels === 1
          ? audio.getChannelData(0)
          : new Float32Array(0)
    } else {
      samples = new Float32Array(audio.length)
      for (let ch = 0; ch < audio.numberOfChannels; ch++) {
        const channel = audio.getChannelData(ch)
        for (let idx = 0; idx < audio.length; idx++) {
          samples[idx] += channel[idx]
        }
      }
      for (let idx = 0; idx < audio.length; idx++) {
        samples[idx] /= audio.numberOfChannels
      }
    }
    for (let i = 0; i < samples.length; i += 480000) {
      const chunk = samples.subarray(i, i + 480000)
      progress("Transcribing " + Math.round((i / samples.length) * 100) + "%")
      if (!chunk.some((v) => Math.abs(v) > 0.0001)) continue
      const buf = new ArrayBuffer(44 + 2 * chunk.length),
        v = new DataView(buf)
      for (const [at, str] of [
        [0, "RIFF"],
        [8, "WAVEfmt "],
        [36, "data"],
      ] as const)
        for (let n = 0; n < str.length; n++)
          v.setUint8(at + n, str.charCodeAt(n))
      for (const [at, x] of [
        [4, buf.byteLength - 8],
        [16, 16],
        [24, 16000],
        [28, 32000],
        [40, chunk.length * 2],
      ] as const)
        v.setUint32(at, x, true)
      for (const [at, x] of [
        [20, 1],
        [22, 1],
        [32, 2],
        [34, 16],
      ] as const)
        v.setUint16(at, x, true)
      chunk.forEach((x, n) =>
        v.setInt16(44 + n * 2, Math.max(-1, Math.min(1, x)) * 32767, true)
      )
      const form = new FormData()
      form.set("file", new Blob([buf], { type: "audio/wav" }), "clip.wav")
      form.set("tab", "1")
      form.set("startAt", new Date(start + i / 16).toISOString())
      form.set("endAt", new Date(start + (i + chunk.length) / 16).toISOString())
      await api(path + "/transcribe-audio", form)
    }
  } catch (error) {
    hasError = true
    primaryError = error
  } finally {
    try {
      await api(path + "/stop", {})
    } catch (stopError) {
      if (!hasError) {
        hasError = true
        primaryError = stopError
      }
    }
  }
  if (hasError) throw primaryError
  location.assign("/meetings/" + meeting.id)
}
