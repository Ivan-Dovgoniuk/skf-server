// POST /api uses a packed unsigned payload independent of the meter's register widths.
const fields: [
  name: string,
  multiplier: number,
  unit: string,
  bytes?: number,
][] = [
  ['voltageL1', 0.1, 'V'],
  ['voltageL2', 0.1, 'V'],
  ['voltageL3', 0.1, 'V'],
  ['minVoltageL1', 0.1, 'V'],
  ['minVoltageL2', 0.1, 'V'],
  ['minVoltageL3', 0.1, 'V'],
  ['maxVoltageL1', 0.1, 'V'],
  ['maxVoltageL2', 0.1, 'V'],
  ['maxVoltageL3', 0.1, 'V'],
  ['avgVoltageL1', 0.1, 'V'],
  ['avgVoltageL2', 0.1, 'V'],
  ['avgVoltageL3', 0.1, 'V'],
  ['currentL1', 0.001, 'A'],
  ['currentL2', 0.001, 'A'],
  ['currentL3', 0.001, 'A'],
  ['frequencyL1', 0.01, 'Hz'],
  ['pfL1', 0.001, ''],
  ['pfL2', 0.001, ''],
  ['pfL3', 0.001, ''],
  ['pfTotal', 0.001, ''],
  ['cosPhiL1', 0.001, ''],
  ['cosPhiL2', 0.001, ''],
  ['cosPhiL3', 0.001, ''],
  ['unbalanceVoltage', 0.001, '%'],
  ['unbalanceCurrent', 0.001, '%'],
  ['activePowerL1', 0.001, 'W'],
  ['totalActivePower', 0.001, 'W'],
  ['totalImportEnergy', 1, 'Wh', 4],
];

export function decodePackedData(buffer: Buffer) {
  const decoded: Record<string, { value: number; unit: string }> = {};
  let offset = 0;
  for (const [name, multiplier, unit, bytes = 2] of fields) {
    if (offset + bytes > buffer.length) break;
    const raw = buffer.readUIntBE(offset, bytes);
    decoded[name] = { value: Number((raw * multiplier).toFixed(3)), unit };
    offset += bytes;
  }
  return decoded;
}
