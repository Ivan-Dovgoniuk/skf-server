function integer(name: string, value: string, max: number): number {
  const n = Number(value);
  if (!/^\d+$/.test(value) || n < 1 || n > max) {
    throw new Error(`${name} must be an integer from 1 to ${max}`);
  }
  return n;
}

export function modbusConfig(env: NodeJS.ProcessEnv) {
  const host = env.MODBUS_HOST?.trim();
  if (!host) return;

  const unitIds = (env.MODBUS_UNIT_IDS ?? '1')
    .split(',')
    .map((id) => integer('MODBUS_UNIT_IDS', id.trim(), 247));
  const profile = env.MODBUS_PROFILE ?? 'basic';
  if (profile !== 'basic' && profile !== 'transformer') {
    throw new Error('MODBUS_PROFILE must be basic or transformer');
  }
  return {
    host,
    port: integer('MODBUS_PORT', env.MODBUS_PORT ?? '502', 65535),
    unitIds: [...new Set(unitIds)],
    pollMs: integer('MODBUS_POLL_MS', env.MODBUS_POLL_MS ?? '3000', 2147483647),
    timeout: integer(
      'MODBUS_TIMEOUT_MS',
      env.MODBUS_TIMEOUT_MS ?? '2000',
      2147483647,
    ),
    profile,
  } as const;
}

export type ModbusConfig = NonNullable<ReturnType<typeof modbusConfig>>;
