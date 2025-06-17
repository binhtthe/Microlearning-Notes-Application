console.log('Server starting...');

import express from 'express';
import { WebSocketServer } from 'ws';
import http from 'http';
import { handleTranscribeSocket } from './routes/transcribeSocket';

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws/transcribe' });

wss.on('connection', handleTranscribeSocket);

// Add health check route for ALB
app.get('/', (req, res) => {
  res.status(200).send('OK');
});

const port = process.env.PORT || 5000;
server.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});