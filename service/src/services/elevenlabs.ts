import axios from 'axios';
import FormData from 'form-data';
import dotenv from 'dotenv';

dotenv.config();

interface Segment {
  speaker: string;
  text: string;
  start: number;
  end: number;
}

interface TranscriptionResult {
  segments: Segment[];
  language: string;
}

export async function transcribeAudio(
  audioBuffer: Buffer,
  mimetype: string
): Promise<TranscriptionResult> {
  const apiKey = process.env.ELEVENLABS_API_KEY;

  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY not set');
  }

  const formData = new FormData();
  formData.append('file', audioBuffer, {
    filename: 'audio.mp4',
    contentType: mimetype,
    knownLength: audioBuffer.length
  });
  formData.append('model_id', 'scribe_v1');
  formData.append('diarize', 'true');
  formData.append('num_speakers', '2');
  formData.append('timestamps_granularity', 'word');
  formData.append('tag_audio_events', 'false');

  const response = await axios.post(
    'https://api.elevenlabs.io/v1/speech-to-text',
    formData,
    {
      headers: {
        'xi-api-key': apiKey,
        ...formData.getHeaders()
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
      timeout: 120000
    }
  );

  const data = response.data;

  const words: any[] = (data.words || []).filter((w: any) => w.type === 'word' && w.speaker_id);

  const segments: Segment[] = [];
  for (const word of words) {
    const last = segments[segments.length - 1];
    if (last && last.speaker === word.speaker_id) {
      last.text += ' ' + word.text;
      last.end = word.end;
    } else {
      segments.push({
        speaker: word.speaker_id,
        text: word.text,
        start: word.start,
        end: word.end
      });
    }
  }

  return {
    segments,
    language: data.language_code || 'unknown'
  };
}
