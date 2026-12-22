import { decodeRegisters } from './register.map';

describe('TPM-04SH', () => {
  const measurements = Buffer.alloc(108);
  const power = Buffer.alloc(16);
  const energy = Buffer.alloc(8);
  measurements.writeUInt16BE(1151, 0);
  measurements.writeUInt16BE(65000, 24);
  measurements.writeUInt16BE(1234, 48);
  measurements.writeUInt16BE(4998, 80);
  measurements.writeInt16BE(-922, 86);
  measurements.writeInt16BE(-887, 98);
  measurements.writeUInt16BE(145, 100);
  measurements.writeUInt16BE(50, 104);
  measurements.writeUInt16BE(20, 106);
  power.writeInt32BE(-1234567, 0);
  power.writeInt32BE(2345678, 12);
  energy.writeBigUInt64BE(9876543210n);

  it('indexes by address, applies ratios and decodes signed and multi-word fields', () => {
    const data = decodeRegisters(measurements, power, energy, 'basic');
    expect(Object.keys(data)).toHaveLength(28);
    expect(data).toMatchObject({
      voltageL1: { value: 230.2, unit: 'V' },
      currentL1: { value: 61.7, unit: 'A' },
      frequencyL1: { value: 49.98 },
      pfL1: { value: -0.922 },
      cosPhiL3: { value: -0.887 },
      unbalanceVoltage: { value: 0.145 },
      activePowerL1: { value: -1234.567 },
      totalActivePower: { value: 2345.678 },
      totalImportEnergy: { value: 9876543210, unit: 'Wh' },
    });
  });

  it('supports the alternative scaling and preserves large counters in JSON', () => {
    const data = decodeRegisters(
      measurements,
      power,
      Buffer.alloc(8, 255),
      'transformer',
    );
    expect(data.activePowerL1.value).toBe(-123456700);
    expect(data.unbalanceVoltage.value).toBe(1.45);
    expect(data.totalImportEnergy.value).toBe('18446744073709551615');
  });

  it('rejects invalid ratios or incomplete readings', () => {
    expect(() =>
      decodeRegisters(Buffer.alloc(108), power, energy, 'basic'),
    ).toThrow(/ratios/);
    expect(() =>
      decodeRegisters(measurements, power, Buffer.alloc(6), 'basic'),
    ).toThrow();
  });
});
