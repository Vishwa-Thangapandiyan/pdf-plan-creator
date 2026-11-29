import express from 'express';
import { healthRouter } from './routes/health.js';
import { notFound, errorHandler } from './middleware/errors.js';

// Builds the Express app without starting it. server.js starts it on a port; the tests
// hand it to Supertest instead. `db` is passed in, so a test can use the test database
// (or a fake one) without changing any code here.
export function createApp({ db }) {
  const app = express();

  app.disable('x-powered-by'); // don't advertise the framework in every response
  app.use(express.json({ limit: '1mb' })); // read JSON request bodies into req.body

  app.use('/api', healthRouter({ db }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
