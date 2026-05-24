const { Server } = require('socket.io');
const logger = require('../utils/logger');

let io = null;
let connectedClientsCount = 0;

const init = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      credentials: true
    }
  });

  logger.info('Socket.IO server initialized successfully');

  io.on('connection', (socket) => {
    connectedClientsCount++;
    logger.info(`Client connected: ${socket.id}`);
    logger.info(`Current connected clients: ${connectedClientsCount}`);

    io.emit('client-count', connectedClientsCount);
    socket.emit('connection-status', { connected: true, socketId: socket.id });

    socket.on('disconnect', () => {
      connectedClientsCount = Math.max(0, connectedClientsCount - 1);
      logger.info(`Client disconnected: ${socket.id}`);
      logger.info(`Current connected clients: ${connectedClientsCount}`);
      
      io.emit('client-count', connectedClientsCount);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.IO has not been initialized. Please call init(server) first.');
  }
  return io;
};

const emitToAll = (event, payload) => {
  if (io) {
    io.emit(event, payload);
  } else {
    logger.error(`Cannot emit event "${event}". Socket.IO is not initialized.`);
  }
};

module.exports = {
  init,
  getIO,
  emitToAll
};
