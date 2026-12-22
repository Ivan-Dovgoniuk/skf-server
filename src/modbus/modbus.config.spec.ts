import { modbusConfig } from './modbus.config';

describe('modbusConfig', () => {
  it('keeps HTTP-only mode without a gateway', () => {
    expect(modbusConfig({})).toBeUndefined();
  });

  it('parses distinct unit IDs and defaults', () => {
    expect(
      modbusConfig({ MODBUS_HOST: 'gateway', MODBUS_UNIT_IDS: '1, 12,1' }),
    ).toEqual({
      host: 'gateway',
      unitIds: [1, 12],
      port: 502,
      timeout: 2000,
      pollMs: 3000,
      profile: 'basic',
    });
  });

  it.each([
    ['MODBUS_UNIT_IDS', '0'],
    ['MODBUS_UNIT_IDS', '248'],
    ['MODBUS_UNIT_IDS', '1,'],
    ['MODBUS_PORT', '65536'],
    ['MODBUS_TIMEOUT_MS', '0'],
    ['MODBUS_POLL_MS', '-1'],
    ['MODBUS_PROFILE', 'unknown'],
  ])('rejects invalid %s=%s', (key, value) => {
    expect(() =>
      modbusConfig({ MODBUS_HOST: 'gateway', [key]: value }),
    ).toThrow(key);
  });
});
