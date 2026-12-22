import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import type { App } from 'supertest/types';
import { configureApp } from '../src/configure-app';
import { DataController } from '../src/data/data.controller';
import { DataService } from '../src/data/data.service';

describe('Data API (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture = await Test.createTestingModule({
      controllers: [DataController],
      providers: [DataService],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('stores JSON and supports retrieval and clearing', async () => {
    const data = { voltageL1: { value: 230, unit: 'V' } };
    await request(app.getHttpServer())
      .post('/api')
      .set('X-Data-ID', 'device-1')
      .send(data)
      .expect(200, {
        message: 'Data received successfully',
        id: 'device-1',
        received: data,
      });

    const stored = await request(app.getHttpServer())
      .get('/api/by-id/device-1')
      .expect(200);
    const { timestamp } = stored.body as { timestamp: string };
    expect(typeof timestamp).toBe('string');
    expect(stored.body).toEqual({ timestamp, data });
    await request(app.getHttpServer())
      .get('/api/all')
      .expect(200, [{ id: 'device-1', timestamp, data }]);
    await request(app.getHttpServer()).delete('/api').expect(200);
    await request(app.getHttpServer()).get('/api/all').expect(200, []);
    await request(app.getHttpServer()).get('/api/by-id/device-1').expect(404);
  });

  it('decodes the legacy packed binary payload', async () => {
    const payload = Buffer.alloc(58);
    for (let offset = 0; offset < 54; offset += 2) {
      payload.writeUInt16BE(2300, offset);
    }
    payload.writeUInt32BE(123456, 54);
    const response = await request(app.getHttpServer())
      .post('/api')
      .set('X-Data-ID', 'binary')
      .set('Content-Type', 'application/octet-stream')
      .send(payload)
      .expect(200);

    const { received } = response.body as { received: Record<string, unknown> };
    expect(Object.keys(received)).toHaveLength(28);
    expect(received.voltageL1).toEqual({ value: 230, unit: 'V' });
    expect(received.currentL1).toEqual({ value: 2.3, unit: 'A' });
    expect(received.frequencyL1).toEqual({
      value: 23,
      unit: 'Hz',
    });
    expect(received.totalImportEnergy).toEqual({
      value: 123456,
      unit: 'Wh',
    });
  });

  it('rejects missing IDs, unsupported types and short binary data', async () => {
    await request(app.getHttpServer()).post('/api').send({}).expect(400);
    await request(app.getHttpServer())
      .post('/api')
      .set('X-Data-ID', 'device-1')
      .set('Content-Type', 'text/plain')
      .send('test')
      .expect(415);
    await request(app.getHttpServer())
      .post('/api')
      .set('X-Data-ID', 'device-1')
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from([1]))
      .expect(400);
  });
});
