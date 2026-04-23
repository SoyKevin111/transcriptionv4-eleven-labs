import { useRef, useState } from 'react'

interface Segment {
  speaker: string
  text: string
  start: number
  end: number
}

interface TranscriptionLine {
  speaker: string
  text: string
}

const CHUNK_MS = Number(import.meta.env.VITE_CHUNK_MS) || 3000

export default function App() {
  const [recording, setRecording] = useState(false)
  const [lines, setLines] = useState<TranscriptionLine[]>([])
  const [error, setError] = useState<string | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const activeRef = useRef(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  async function sendBlob(blob: Blob) {
    if (blob.size < 1000) return
    const form = new FormData()
    form.append('audio', blob, 'chunk.webm')
    try {
      const res = await fetch('/api/transcribe', { method: 'POST', body: form })
      if (!res.ok) return
      const data: { segments: Segment[] } = await res.json()
      if (!data.segments?.length) return
      setLines(prev => {
        const next = [...prev]
        for (const seg of data.segments) {
          const last = next[next.length - 1]
          if (last && last.speaker === seg.speaker) {
            next[next.length - 1] = { ...last, text: last.text + ' ' + seg.text }
          } else {
            next.push({ speaker: seg.speaker, text: seg.text })
          }
        }
        return next
      })
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    } catch {
      // silent — keep recording even if one chunk fails
    }
  }

  function startChunk(stream: MediaStream) {
    if (!activeRef.current) return
    const chunks: Blob[] = []
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm'

    const recorder = new MediaRecorder(stream, { mimeType })
    recorderRef.current = recorder

    recorder.ondataavailable = e => {
      if (e.data.size > 0) chunks.push(e.data)
    }

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType })
      sendBlob(blob)
      if (activeRef.current) startChunk(stream)
    }

    recorder.start()
    setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop()
    }, CHUNK_MS)
  }

  async function toggleRecording() {
    if (recording) {
      activeRef.current = false
      recorderRef.current?.stop()
      streamRef.current?.getTracks().forEach(t => t.stop())
      streamRef.current = null
      setRecording(false)
      return
    }

    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      activeRef.current = true
      setRecording(true)
      startChunk(stream)
    } catch {
      setError('Micrófono no disponible')
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col items-center p-6 gap-4">
      <h1 className="text-2xl font-semibold tracking-tight mt-4">Transcripción</h1>

      <div className="flex gap-3">
        <button
          onClick={toggleRecording}
          className={`px-6 py-2.5 rounded-lg font-medium transition-colors ${
            recording
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : 'bg-indigo-600 hover:bg-indigo-700 text-white'
          }`}
        >
          {recording ? 'Detener grabación' : 'Iniciar transcripción'}
        </button>

        <button
          onClick={() => setLines([])}
          className="px-6 py-2.5 rounded-lg font-medium bg-gray-700 hover:bg-gray-600 text-gray-100 transition-colors"
        >
          Clear
        </button>
      </div>

      {recording && (
        <span className="flex items-center gap-2 text-sm text-red-400">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          Grabando…
        </span>
      )}

      {error && <p className="text-red-400 text-sm">{error}</p>}

      <div className="w-full max-w-2xl flex-1 bg-gray-900 rounded-xl p-4 overflow-y-auto min-h-64 max-h-[60vh] space-y-2">
        {lines.length === 0 ? (
          <p className="text-gray-500 text-sm text-center mt-8">
            La transcripción aparecerá aquí…
          </p>
        ) : (
          lines.map((line, i) => (
            <div key={i} className="flex gap-2 text-sm leading-relaxed">
              <span className="text-indigo-400 font-mono shrink-0 w-24 text-right">{line.speaker}</span>
              <span className="text-gray-100">{line.text}</span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
