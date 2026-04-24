# TranscriptionV4 — System Report

## Estructura

```
transcriptionv4/
├── service/          # Backend Express (Node + TypeScript)
│   ├── src/
│   │   ├── index.ts                  # Servidor Express, puerto 3009
│   │   ├── routes/transcription.ts   # POST /api/transcribe
│   │   └── services/elevenlabs.ts    # Integración ElevenLabs Scribe v1
│   ├── test-transcription.ts         # Test con MH.mp4, MMD.mp4, MMF.mp4
│   ├── .env                          # ELEVENLABS_API_KEY, PORT
│   └── .env.example
└── client/           # Frontend Vite + React 19 + Tailwind 3
    └── src/
        └── App.tsx   # UI grabación + transcripción en vivo
```

## Flujo del sistema

```
Micrófono → MediaRecorder (browser, grabación continua)
         → stop() del usuario → Blob WebM único en ondataavailable
         → POST /api/transcribe (Vite proxy → service:3009)
         → Express + Multer (campo: audio)
         → ElevenLabs POST /v1/speech-to-text
         → words[] agrupados por speaker_id consecutivo
         → { segments: [{speaker, text, start, end}], language }
         → renderizado en UI
```

## Service — `service/`

### Endpoint

```
POST /api/transcribe
Content-Type: multipart/form-data
Campo: audio (audio buffer)
```

### Respuesta

```json
{
  "segments": [
    { "speaker": "speaker_0", "text": "...", "start": 0.0, "end": 2.5 },
    { "speaker": "speaker_1", "text": "...", "start": 2.5, "end": 5.1 }
  ],
  "language": "eng"
}
```

### ElevenLabs (elevenlabs.ts)

- Modelo: `scribe_v1`
- Diarización: `diarize=true`, `num_speakers=2`
- Language: auto-detect (campo omitido → ElevenLabs detecta)
- Soporta ES + EN sin configuración adicional
- Respuesta procesa `words[]` → agrupa por `speaker_id` consecutivo → `segments[]`

### Scripts

```bash
npm run dev    # tsx src/index.ts (puerto 3009)
npm run build  # tsc → dist/
npm start      # node dist/index.js
npm test       # envía 3 mp4 al endpoint local
```

## Client — `client/`

### Lógica de grabación (App.tsx)

- `getUserMedia({ audio: true })` al iniciar
- `MediaRecorder` con `audio/webm;codecs=opus`, `recorder.start()` sin intervalo
- Usuario pulsa "Detener" → `recorder.stop()` → `ondataavailable` dispara con Blob único completo → `POST /api/transcribe`
- Sin acumulación de chunks — un solo Blob por grabación
- Segmentos renderizados en pantalla por speaker
- Speakers consecutivos iguales se concatenan (sin duplicar labels)
- Botón "Clear" limpia estado
- Stop: para recorder, libera stream de micrófono

### Proxy Vite

```
/api/* → http://localhost:3009
```

Frontend corre en `http://localhost:5173`.

### Scripts

```bash
npm run dev    # Vite dev server (puerto 5173)
npm run build  # build producción → dist/
```

## Correr sistema completo

```bash
# Terminal 1 — backend
cd service && npm run dev

# Terminal 2 — frontend
cd client && npm run dev
```

Abrir `http://localhost:5173`.

## Variables de entorno

| Variable             | Descripción                                    |
|----------------------|------------------------------------------------|
| `ELEVENLABS_API_KEY` | API key ElevenLabs                             |
| `PORT`               | Puerto service (default 3009)                  |
| `VITE_SERVICE_PORT`  | Puerto al que apunta proxy Vite (default 3009) |

## Formatos de audio soportados

El backend **no valida ni convierte** el formato — pasa el buffer y mimetype directamente a ElevenLabs. ElevenLabs soporta:

| Formato | MIME type      |
|---------|----------------|
| WebM    | `audio/webm`   |
| WAV     | `audio/wav`    |
| MP3     | `audio/mpeg`   |
| MP4     | `video/mp4`    |
| OGG     | `audio/ogg`    |
| M4A     | `audio/mp4`    |

### Frontend (browser)

`MediaRecorder` solo genera `audio/webm;codecs=opus` o `audio/webm` nativamente. No produce WAV. Si se necesita WAV desde browser, requiere librería externa de encoding.

### Archivos externos (test o integración)

Cualquier formato de la tabla funciona. El test (`test-transcription.ts`) detecta el mimetype automáticamente por extensión del archivo — agregar un `.wav` al array `AUDIO_FILES` funciona sin cambios adicionales.
