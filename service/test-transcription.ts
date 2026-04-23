import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import FormData from 'form-data';
import dotenv from 'dotenv';

dotenv.config();
const PORT = process.env.PORT || '3009';
const API_URL = `http://localhost:${PORT}/api/transcribe`;
const AUDIO_FILES = [
  path.resolve('../MH.mp4'),
  path.resolve('../MMD.mp4'),
  path.resolve('../MMF.mp4')
];

const MIME_TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.webm': 'audio/webm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4'
};

const CHUNK_DURATION_SECONDS = 3;

async function transcribeFile(filePath: string): Promise<void> {
  console.log(`\n=== Testing file: ${path.basename(filePath)} ===`);

  const fileBuffer = fs.readFileSync(filePath);
  const stat = fs.statSync(filePath);

  console.log(`File size: ${stat.size} bytes`);

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  const formData = new FormData();
  formData.append('audio', fileBuffer, {
    filename: path.basename(filePath),
    contentType
  });

  console.log('Sending transcription request...');
  const startTime = Date.now();

  try {
    const response = await axios.post(API_URL, formData, {
      headers: formData.getHeaders(),
      timeout: 60000
    });

    const elapsed = Date.now() - startTime;
    console.log(`Response time: ${elapsed}ms`);

    const result = response.data;
    console.log(`Language detected: ${result.language}`);
    console.log(`Total segments: ${result.segments.length}`);

    result.segments.forEach((segment: any, index: number) => {
      console.log(`  [${index + 1}] ${segment.speaker}: "${segment.text}" (${segment.start.toFixed(2)}s - ${segment.end.toFixed(2)}s)`);
    });

  } catch (error: any) {
    console.error(`Error: ${error.message}`);
    if (error.response) {
      console.error('Response data:', error.response.data);
    }
  }
}

async function runTests() {
  console.log('=== Transcription Service Test ===');
  console.log(`Testing ${AUDIO_FILES.length} audio files...`);

  for (const file of AUDIO_FILES) {
    await transcribeFile(file);
  }

  console.log('\n=== All tests completed ===');
}

runTests();