import express from 'express';
import cors from 'cors';
import { transcriptionRouter } from './routes/transcription.js';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api', transcriptionRouter);

app.listen(PORT, () => {
  console.log(`Transcription service running on port ${PORT}`);
});