import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

function attachMaxTtsMiddleware(middlewares: Connect.Server) {
  middlewares.use('/api/tts', async (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end('Method Not Allowed');
      return;
    }

    try {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as {
        text?: string;
        voice?: string;
        rate?: number;
        pitch?: number;
      };

      const text = (body.text ?? '').trim();
      if (!text) {
        res.statusCode = 400;
        res.end('Missing text');
        return;
      }

      const voice = body.voice || 'en-US-AndrewMultilingualNeural';
      const ratePct = Math.round(((body.rate ?? 1) - 1) * 100);
      const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;
      const pitchHz = Math.round(((body.pitch ?? 1) - 1) * 35);
      const pitchStr = `${pitchHz >= 0 ? '+' : ''}${pitchHz}Hz`;

      const tts = new MsEdgeTTS();
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, {
        rate: rateStr,
        pitch: pitchStr,
      });

      const audioChunks: Buffer[] = [];
      await new Promise<void>((resolve, reject) => {
        audioStream.on('data', (d: Buffer) => audioChunks.push(d));
        audioStream.on('end', () => resolve());
        audioStream.on('error', (err: Error) => reject(err));
      });

      const mp3Buffer = Buffer.concat(audioChunks);
      tts.close();

      res.statusCode = 200;
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(mp3Buffer.length));
      res.end(mp3Buffer);
    } catch (err) {
      res.statusCode = 500;
      res.end(err instanceof Error ? err.message : 'TTS error');
    }
  });
}

function maxNeuralTtsPlugin(): Plugin {
  return {
    name: 'max-neural-tts-middleware',
    configureServer(server) {
      attachMaxTtsMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMaxTtsMiddleware(server.middlewares);
    },
  };
}

const ollamaProxy = {
  '/api/ollama': {
    target: 'http://127.0.0.1:11434',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/ollama/, ''),
  },
};

export default defineConfig({
  plugins: [react(), maxNeuralTtsPlugin()],
  server: {
    port: 5173,
    strictPort: false,
    proxy: ollamaProxy,
  },
  preview: {
    port: 4173,
    strictPort: false,
    proxy: ollamaProxy,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          charts: ['recharts'],
          supabase: ['@supabase/supabase-js'],
          genai: ['@google/genai'],
        },
      },
    },
  },
});
