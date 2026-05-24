const Order = require('../models/Order');
const socketManager = require('../socket/socketManager');
const logger = require('../utils/logger');

const startChangeStream = () => {
  try {
    logger.info('Initializing MongoDB Change Stream on Orders collection...');
    
    const changeStream = Order.watch([], {
      fullDocument: 'updateLookup'
    });

    changeStream.on('change', (change) => {
      const { operationType } = change;
      
      const supportedOps = ['insert', 'update', 'delete', 'replace'];
      if (!supportedOps.includes(operationType)) {
        return;
      }

      logger.info(`New database change detected [${operationType}]`);

      let data = null;
      if (operationType === 'delete') {
        data = { _id: change.documentKey._id };
      } else {
        data = change.fullDocument;
      }

      const payload = {
        operationType,
        data,
        timestamp: new Date()
      };

      logger.info(`Broadcasting "${operationType}" event for order ID: ${data._id}`);
      socketManager.emitToAll('order-update', payload);
    });

    changeStream.on('error', (error) => {
      logger.error('MongoDB Change Stream encountered an error', error);
      logger.info('Scheduling Change Stream restart in 5 seconds...');
      setTimeout(() => {
        startChangeStream();
      }, 5000);
    });

    logger.info('MongoDB Change Stream listener is active and waiting for database events');
    return changeStream;
  } catch (error) {
    logger.error(
      'Failed to initialize MongoDB Change Stream. IMPORTANT: Change Streams require a MongoDB Replica Set setup to run.',
      error
    );
  }
};

module.exports = {
  startChangeStream
};
