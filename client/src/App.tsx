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

const CHUNK_MS = Number(import.meta.env.VITE_CHUNK_MS) || 10000

export default function App() {
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [lines, setLines] = useState<TranscriptionLine[]>([])
  const [error, setError] = useState<string | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const allChunksRef = useRef<Blob[]>([])
  const mimeTypeRef = useRef<string>('audio/webm')
  const bottomRef = useRef<HTMLDivElement>(null)

  async function sendFinal() {
    if (allChunksRef.current.length === 0) return
    setTranscribing(true)

    const blob = new Blob(allChunksRef.current, { type: mimeTypeRef.current })
    const form = new FormData()
    form.append('audio', blob, 'recording.webm')

    try {
      const res = await fetch('/api/transcribe', { method: 'POST', body: form })
      if (!res.ok) { setTranscribing(false); return }
      const data: { segments: Segment[] } = await res.json()
      if (!data.segments?.length) { setTranscribing(false); return }

      const newLines: TranscriptionLine[] = []
      for (const seg of data.segments) {
        const last = newLines[newLines.length - 1]
        if (last && last.speaker === seg.speaker) {
          last.text += ' ' + seg.text
        } else {
          newLines.push({ speaker: seg.speaker, text: seg.text })
        }
      }
      setLines(newLines)
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    } catch {
      setError('Error al transcribir')
    }

    setTranscribing(false)
  }

  async function toggleRecording() {
    if (recording) {
      recorderRef.current?.stop()
      streamRef.current?.getTracks().forEach(t => t.stop())
      streamRef.current = null
      setRecording(false)
      return
    }

    setError(null)
    allChunksRef.current = []

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm'
      mimeTypeRef.current = mimeType

      const recorder = new MediaRecorder(stream, { mimeType })
      recorderRef.current = recorder

      recorder.ondataavailable = e => {
        if (e.data.size > 0) allChunksRef.current.push(e.data)
      }

      recorder.onstop = () => sendFinal()

      recorder.start(CHUNK_MS)
      setRecording(true)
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
          disabled={transcribing}
          className={`px-6 py-2.5 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${recording
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
        >
          {recording ? 'Detener grabación' : 'Iniciar transcripción'}
        </button>

        <button
          onClick={() => { setLines([]); allChunksRef.current = [] }}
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

      {transcribing && (
        <span className="flex items-center gap-2 text-sm text-indigo-400">
          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
          Transcribiendo…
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
