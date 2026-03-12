'use strict';

const fs = require('fs');
const { PORT, UPLOADS_DIR } = require('./config');
const app = require('./app');

// Ensure uploads directory exists before starting the server
async function bootstrap() {
  try {
    await fs.promises.access(UPLOADS_DIR);
  } catch {
    await fs.promises.mkdir(UPLOADS_DIR, { recursive: true });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FileShare running on port ${PORT}`);
  });
}

bootstrap();
