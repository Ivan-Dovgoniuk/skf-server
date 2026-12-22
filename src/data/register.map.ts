export type RegisterProfile = 'basic' | 'transformer';

export const MEASUREMENTS = { address: 4000, count: 54 };
export const POWER = { address: 4140, count: 8 };
export const ENERGY = { address: 4222, count: 4 };

export function decodeRegisters(
  measurements: Buffer,
  power: Buffer,
  energy: Buffer,
  profile: RegisterProfile,
) {
  const offset = (address: number) => (address - MEASUREMENTS.address) * 2;
  const unsigned = (address: number) =>
    measurements.readUInt16BE(offset(address));
  const ctr = unsigned(4052);
  const vtrTenths = unsigned(4053);
  if (!ctr || !vtrTenths)
    throw new Error('Invalid TPM-04SH transformer ratios');

  const voltage = (address: number) => ({
    value: (unsigned(address) * vtrTenths) / 100,
    unit: 'V',
  });
  const current = (address: number) => ({
    value: (unsigned(address) * ctr) / 1000,
    unit: 'A',
  });
  const factor = (address: number) => ({
    value: measurements.readInt16BE(offset(address)) / 1000,
    unit: '',
  });
  // TENSE publishes two scaling tables for the same register addresses.
  const unbalance = (address: number) => ({
    value: unsigned(address) / (profile === 'basic' ? 1000 : 100),
    unit: '%',
  });
  const watts = (address: number) => {
    const raw = power.readInt32BE((address - POWER.address) * 2);
    return {
      value: profile === 'basic' ? raw / 1000 : (raw * ctr * vtrTenths) / 10,
      unit: 'W',
    };
  };
  const wh = energy.readBigUInt64BE(0);

  return {
    voltageL1: voltage(4000),
    voltageL2: voltage(4001),
    voltageL3: voltage(4002),
    minVoltageL1: voltage(4003),
    minVoltageL2: voltage(4004),
    minVoltageL3: voltage(4005),
    maxVoltageL1: voltage(4006),
    maxVoltageL2: voltage(4007),
    maxVoltageL3: voltage(4008),
    avgVoltageL1: voltage(4009),
    avgVoltageL2: voltage(4010),
    avgVoltageL3: voltage(4011),
    currentL1: current(4024),
    currentL2: current(4025),
    currentL3: current(4026),
    frequencyL1: { value: unsigned(4040) / 100, unit: 'Hz' },
    pfL1: factor(4043),
    pfL2: factor(4044),
    pfL3: factor(4045),
    pfTotal: factor(4046),
    cosPhiL1: factor(4047),
    cosPhiL2: factor(4048),
    cosPhiL3: factor(4049),
    unbalanceVoltage: unbalance(4050),
    unbalanceCurrent: unbalance(4051),
    activePowerL1: watts(4140),
    totalActivePower: watts(4146),
    totalImportEnergy: {
      value: wh <= Number.MAX_SAFE_INTEGER ? Number(wh) : wh.toString(),
      unit: 'Wh',
    },
  };
}
