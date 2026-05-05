import { env, dumpSafe } from './config/env.js';
import { logger } from './utils/logger.js';
import { createApp } from './app.js';

const app = createApp();

const server = app.listen(env.PORT, env.HOST, () => {
  logger.info({ env: dumpSafe() }, `🚀 Server listening on http://${env.HOST}:${env.PORT}${env.API_PREFIX}`);
});

const shutdown = (signal) => {
  logger.info({ signal }, 'Shutting down...');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
