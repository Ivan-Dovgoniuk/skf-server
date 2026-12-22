import { INestApplication } from '@nestjs/common';
import { raw } from 'body-parser';

export function configureApp(app: INestApplication) {
  app.use('/api', raw({ type: 'application/octet-stream', limit: '1mb' }));
}
