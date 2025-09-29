import express from 'express';
import { WebSocketServer } from 'ws';
import { WebSocket } from 'ws';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Serve static files
app.use(express.static('dist'));

const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

// Create WebSocket server
const wss = new WebSocketServer({
  server,
  path: '/realtime'
});

wss.on('connection', (clientWs) => {

  let openaiWs = null;
  const apiKey = process.env.VITE_OPENAI_API_KEY;

  if (!apiKey) {
    clientWs.close(1008, 'No API key configured');
    return;
  }

  if (!apiKey.startsWith('sk-') || apiKey.length < 20) {
    clientWs.close(1008, 'Invalid API key format');
    return;
  }

  try {
    const model = 'gpt-4o-realtime-preview-2024-10-01';
    const url = `wss://api.openai.com/v1/realtime?model=${model}`;

    openaiWs = new WebSocket(url, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'OpenAI-Beta': 'realtime=v1',
        'User-Agent': 'burger-spot-voice-assistant/1.0'
      },
      handshakeTimeout: 10000,
      perMessageDeflate: false
    });

    const connectionTimeout = setTimeout(() => {
      if (openaiWs.readyState === WebSocket.CONNECTING) {
        openaiWs.terminate();
        clientWs.send(JSON.stringify({
          type: 'error',
          error: {
            message: 'Connection timeout',
            details: 'Failed to connect to OpenAI within 10 seconds'
          }
        }));
      }
    }, 10000);

    openaiWs.on('open', () => {
      clearTimeout(connectionTimeout);
      clientWs.send(JSON.stringify({
        type: 'proxy.connected',
        message: 'Connected to OpenAI via proxy'
      }));
    });

    openaiWs.on('message', (data) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(data.toString());
      }
    });

    openaiWs.on('error', (error) => {
      clientWs.send(JSON.stringify({
        type: 'error',
        error: {
          message: 'OpenAI connection error',
          details: error.message,
          code: error.code
        }
      }));
    });

    openaiWs.on('close', (code, reason) => {
      clearTimeout(connectionTimeout);
      const closeReasons = {
        1000: 'Normal Closure',
        1001: 'Going Away',
        1002: 'Protocol Error',
        1003: 'Unsupported Data',
        1005: 'No Status Received',
        1006: 'Abnormal Closure',
        1007: 'Invalid frame payload data',
        1008: 'Policy Violation',
        1009: 'Message Too Big',
        1010: 'Mandatory Extension',
        1011: 'Internal Server Error',
        1015: 'TLS handshake error'
      };

      const closeReason = closeReasons[code] || 'Unknown';
      console.log(`Close code meaning: ${closeReason}`);

      // Send detailed close information to client
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({
          type: 'connection.closed',
          code: code,
          reason: closeReason,
          details: reason ? reason.toString() : 'No additional details'
        }));
      }

      clientWs.close();
    });

  } catch (error) {
    console.error('Failed to connect to OpenAI:', error);
    clientWs.close(1011, 'Failed to connect to OpenAI');
    return;
  }

  // Handle messages from client
  clientWs.on('message', (data) => {
    // Forward messages from client to OpenAI
    if (openaiWs && openaiWs.readyState === WebSocket.OPEN) {
      openaiWs.send(data.toString());
    }
  });

  clientWs.on('close', () => {
    console.log('Client disconnected');
    if (openaiWs) {
      openaiWs.close();
    }
  });

  clientWs.on('error', (error) => {
  });
});