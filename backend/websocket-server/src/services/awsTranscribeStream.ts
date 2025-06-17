import {
    TranscribeStreamingClient,
    StartStreamTranscriptionCommand,
    StartStreamTranscriptionCommandOutput,
  } from '@aws-sdk/client-transcribe-streaming';
  import { PassThrough } from 'stream';
  //import { defaultProvider } from '@aws-sdk/credential-provider-node';
  
  export function createTranscribeStream(): {
    audioStream: PassThrough;
    result: Promise<StartStreamTranscriptionCommandOutput>;
  } {
    const audioStream = new PassThrough();
  
    const client = new TranscribeStreamingClient({
      region: 'ap-southeast-1',
      //credentials: defaultProvider(),
    });
  
    const command = new StartStreamTranscriptionCommand({
      LanguageCode: 'vi-VN',
      MediaEncoding: 'pcm',
      MediaSampleRateHertz: 16000,
      AudioStream: (async function* () {
        for await (const chunk of audioStream) {
          yield { AudioEvent: { AudioChunk: chunk } };
        }
      })(),
    });
  
    const result = client.send(command);
  
    return { audioStream, result };
  }
  