import { Router } from 'express';
import multer from 'multer';
import { transcribeAudio } from '../services/elevenlabs.js';

export const transcriptionRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

transcriptionRouter.post('/transcribe', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No audio file provided' });
      return;
    }

    const result = await transcribeAudio(req.file.buffer, req.file.mimetype);

    res.json(result);
  } catch (error: any) {
    const msg = error?.response?.data ?? error?.message ?? String(error);
    console.error('Transcription error:', JSON.stringify(msg));
    res.status(500).json({ error: 'Transcription failed' });
  }
});