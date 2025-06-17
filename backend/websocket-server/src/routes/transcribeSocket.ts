import WebSocket from 'ws';
import { createTranscribeStream } from '../services/awsTranscribeStream';
import { StartStreamTranscriptionCommandOutput } from '@aws-sdk/client-transcribe-streaming';

export function handleTranscribeSocket(ws: WebSocket) {
  const { audioStream, result } = createTranscribeStream();

  result
    .then(async (response: StartStreamTranscriptionCommandOutput) => {
      for await (const event of response.TranscriptResultStream ?? []) {
        const transcriptEvent = event.TranscriptEvent;
        const results = transcriptEvent?.Transcript?.Results ?? [];

        for (const result of results) {
          if (result.Alternatives && result.Alternatives.length > 0 && !result.IsPartial) {
            const transcript = result.Alternatives[0].Transcript;
            if (transcript) {
              ws.send(JSON.stringify({ transcript }));
            }
          }
        }
      }
    })
    .catch((err: unknown) => {
      console.error('Error in transcription stream:', err);
      ws.close();
    });

  ws.on('message', (data) => {
    if (Buffer.isBuffer(data)) {
      audioStream.write(data);
    }
  });

  ws.on('close', () => {
    audioStream.end();
  });
}
