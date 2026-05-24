require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');

const logger = require('./backend/utils/logger');
const connectDB = require('./backend/config/db');
const socketManager = require('./backend/socket/socketManager');
const changeStreamService = require('./backend/services/changeStreamService');
const orderRoutes = require('./backend/routes/orderRoutes');
const errorHandler = require('./backend/middleware/errorHandler');

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  logger.info(`Incoming Request: ${req.method} ${req.url}`);
  next();
});

app.use(express.static(path.join(__dirname, 'frontend')));

app.use('/', orderRoutes);

app.get('*', (req, res, next) => {
  if (req.url.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    socketManager.init(server);
    changeStreamService.startChangeStream();
    server.listen(PORT, () => {
      logger.info(`Server started and listening on port ${PORT}`);
      logger.info(`Dashboard is available at http://localhost:${PORT}`);
    });
  } catch (error) {
    logger.error('Failed to initialize server application bootstrap', error);
    process.exit(1);
  }
};

startServer();
