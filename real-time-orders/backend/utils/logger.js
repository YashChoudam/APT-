const logger = {
  info: (message) => {
    const timestamp = new Date().toISOString();
    console.log(`[INFO] [${timestamp}] ${message}`);
  },
  error: (message, error = null) => {
    const timestamp = new Date().toISOString();
    if (error) {
      console.error(`[ERROR] [${timestamp}] ${message}:`, error.message || error);
      if (error.stack) {
        console.error(error.stack);
      }
    } else {
      console.error(`[ERROR] [${timestamp}] ${message}`);
    }
  },
  warn: (message) => {
    const timestamp = new Date().toISOString();
    console.warn(`[WARN] [${timestamp}] ${message}`);
  },
  debug: (message) => {
    if (process.env.NODE_ENV !== 'production') {
      const timestamp = new Date().toISOString();
      console.log(`[DEBUG] [${timestamp}] ${message}`);
    }
  }
};

module.exports = logger;
