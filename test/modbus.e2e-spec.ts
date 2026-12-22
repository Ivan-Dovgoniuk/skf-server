import { Test } from '@nestjs/testing';
import { once } from 'node:events';
import { AddressInfo, createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import * as request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { DataService } from '../src/data/data.service';

async function waitUntil(condition: () => boolean) {
  const end = Date.now() + 3000;
  while (!condition()) {
    if (Date.now() >= end) throw new Error('Timed out waiting for Modbus');
    await delay(10);
  }
}

it('reads two units, keeps the last complete sample on disconnect and reconnects', async () => {
  const requests: number[][] = [];
  let connections = 0;
  let cycle = 0;
  let resume = false;
  const gateway = createServer((socket) => {
    connections++;
    socket.on('error', () => undefined);
    let pending = Buffer.alloc(0);
    socket.on('data', (chunk: Buffer) => {
      pending = Buffer.concat([pending, chunk]);
      while (pending.length >= 12) {
        const frame = pending.subarray(0, 12);
        pending = pending.subarray(12);
        const unit = frame[6];
        const address = frame.readUInt16BE(8);
        const count = frame.readUInt16BE(10);
        requests.push([unit, frame[7], address, count]);
        if (unit === 1 && address === 4000) cycle++;
        if (unit === 1 && address === 4140 && cycle > 1 && !resume) {
          socket.destroy();
          return;
        }

        const response = Buffer.alloc(9 + count * 2);
        frame.copy(response, 0, 0, 8);
        response.writeUInt16BE(3 + count * 2, 4);
        response[8] = count * 2;
        if (address === 4000 && count === 54) {
          response.writeUInt16BE((cycle === 1 ? 2300 : 2400) + unit, 9);
          response.writeUInt16BE(1, 9 + 104);
          response.writeUInt16BE(10, 9 + 106);
        }
        socket.write(response);
      }
    });
  });

  gateway.listen(0, '127.0.0.1');
  await once(gateway, 'listening');
  const env = process.env;
  process.env = {
    ...env,
    MODBUS_HOST: '127.0.0.1',
    MODBUS_PORT: String((gateway.address() as AddressInfo).port),
    MODBUS_UNIT_IDS: '1,7',
    MODBUS_POLL_MS: '50',
    MODBUS_TIMEOUT_MS: '150',
    MODBUS_PROFILE: 'basic',
  };
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  const data = app.get(DataService);
  try {
    await app.init();
    await waitUntil(() => !!data.getById('7'));
    expect(requests.slice(0, 6)).toEqual([
      [1, 3, 4000, 54],
      [1, 3, 4140, 8],
      [1, 3, 4222, 4],
      [7, 3, 4000, 54],
      [7, 3, 4140, 8],
      [7, 3, 4222, 4],
    ]);
    const first = data.getById('1');
    await waitUntil(() => connections >= 2 && requests.length >= 11);
    expect(data.getById('1')).toBe(first);
    const http = request(app.getHttpServer() as App);
    const old = await http.get('/api/by-id/1').expect(200);
    expect(old.body).toMatchObject({ data: { voltageL1: { value: 230.1 } } });
    resume = true;
    await waitUntil(() => data.getById('1') !== first);
    const updated = await http.get('/api/by-id/1').expect(200);
    expect(updated.body).toMatchObject({
      data: { voltageL1: { value: 240.1 } },
    });
  } finally {
    process.env = env;
    await app.close();
    gateway.close();
    await once(gateway, 'close');
  }
});
