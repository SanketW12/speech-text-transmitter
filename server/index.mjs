import { createServer } from 'node:http';
import { Server } from 'socket.io';

const port = Number(process.env.PORT) || Number(process.env.SOCKET_PORT) || 3001;

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Socket.IO server');
});
const allowedOrigins = [
  'https://speech-text-transmit.netlify.app',
  'http://localhost:5173',
  'http://localhost:5174',
];

const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS blocked for origin: ${origin}`));
    },
  },
});

io.on('connection', (socket) => {
  console.log(`[socket] connected: ${socket.id}`);

  socket.on('transcripts', (payload) => {
    console.log('[transcripts]', JSON.stringify(payload));
    io.emit('transcripts', payload);
  });

  socket.on('disconnect', () => {
    console.log(`[socket] disconnected: ${socket.id}`);
  });
});

httpServer.listen(port, () => {
  console.log(`Socket.IO server listening on http://localhost:${port}`);
});
