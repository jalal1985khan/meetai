"use client"
import { useEffect, useState, useRef, type MutableRefObject } from "react"
import { Button } from "@/components/ui/button"
import type { Participant, TranscriptSegment } from "@prisma/client"

// Decode the completed recording locally so background timer throttling cannot
// make an audible clip appear silent. Unknown codecs still reach the provider.
async function silent(data: Blob) {
  try {
    const decoder = new OfflineAudioContext(1, 1, 16000)
    const audio = await decoder.decodeAudioData(await data.arrayBuffer())
    for (let i = 0; i < audio.numberOfChannels; i++) {
      if (audio.getChannelData(i).some((sample) => Math.abs(sample) > 0.0001))
        return false
    }
    return true
  } catch {
    return false
  }
}

export function TabAudio({
  id,
  finishRef,
  receive,
}: {
  id: string
  finishRef: MutableRefObject<null | (() => Promise<void>)>
  receive: (segments: TranscriptSegment[], participants: Participant[]) => void
}) {
  const [sharing, setSharing] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const [error, setError] = useState("")
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      void finishRef.current?.()
    }
  }, [finishRef])
  async function start() {
    setError("")
    setQuiet(false)
    setSharing(true)
    let stream: MediaStream | undefined
    let monitor: AudioContext | undefined
    let meterTimer: number | undefined
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      })
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const tracks = stream.getAudioTracks()
      if (!tracks.length)
        throw new Error("Choose the meeting tab and enable Share tab audio.")
      const recorder = new MediaRecorder(new MediaStream(tracks))
      const source = stream
      monitor = new AudioContext()
      const meter = monitor.createAnalyser()
      meter.fftSize = 8192
      monitor.createMediaStreamSource(new MediaStream(tracks)).connect(meter)
      const frames = new Float32Array(meter.fftSize)
      let heard = false
      let checks = 0
      meterTimer = window.setInterval(() => {
        if (heard || monitor?.state !== "running") return
        meter.getFloatTimeDomainData(frames)
        checks++
        heard = frames.some((sample) => Math.abs(sample) > 0.0001)
      }, 100)
      let ending = false
      let timer: number
      let queue = Promise.resolve()
      let done: () => void
      const finished = new Promise<void>((resolve) => {
        done = resolve
      })
      const stop = () => {
        if (!ending) {
          ending = true
          clearInterval(meterTimer)
          void monitor?.close()
          clearTimeout(timer)
          if (recorder.state !== "inactive") recorder.stop()
          source.getTracks().forEach((t) => t.stop())
        }
        return finished
      }
      finishRef.current = stop
      source.getTracks().forEach((t) => (t.onended = stop))
      let startAt = new Date()
      function record() {
        startAt = new Date()
        checks = 0
        heard = false
        recorder.start()
        timer = window.setTimeout(() => {
          if (recorder.state === "recording") recorder.stop()
        }, 15000)
      }
      recorder.ondataavailable = ({ data }) => {
        const duration = Date.now() - startAt.getTime()
        if (!data.size || (!heard && checks >= Math.max(2, duration / 125))) {
          setQuiet(true)
          return
        }
        const form = new FormData()
        form.set("file", data, "meeting.webm")
        form.set("tab", "1")
        form.set("startAt", startAt.toISOString())
        form.set("endAt", new Date().toISOString())
        queue = queue
          .then(async () => {
            if (await silent(data)) {
              setQuiet(true)
              return
            }
            setQuiet(false)
            const res = await fetch(
              "/api/meetings/" + id + "/transcribe-audio",
              { method: "POST", body: form, signal: AbortSignal.timeout(45000) }
            )
            if (!res.ok) throw new Error()
            const result = await res.json()
            if (result.segments) receive(result.segments, result.participants)
          })
          .catch(() => {
            setError(
              "A tab audio clip could not be transcribed. Check speech service access, usage limits and the connection."
            )
            void stop()
          })
      }
      recorder.onstop = () => {
        clearTimeout(timer)
        if (!ending && source.active) {
          record()
          return
        }
        void stop()
        void queue.finally(() => {
          finishRef.current = null
          setSharing(false)
          done()
        })
      }
      record()
    } catch (e) {
      clearInterval(meterTimer)
      void monitor?.close()
      stream?.getTracks().forEach((t) => t.stop())
      finishRef.current = null
      setSharing(false)
      setError(e instanceof Error ? e.message : "Cannot share tab audio.")
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 p-4 text-sm">
      <Button
        onClick={() => (sharing ? void finishRef.current?.() : void start())}
        variant="outline"
      >
        {sharing ? "Stop sharing tab audio" : "Share meeting tab audio"}
      </Button>
      Remote voices via ElevenLabs · Speaker numbers restart per clip. Start
      microphone separately for your voice.
      {quiet && sharing && (
        <p role="status">
          No sound detected. Check that the meeting tab is playing audio and
          that tab audio is shared.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
