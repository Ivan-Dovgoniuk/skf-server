import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import ModbusRTU from 'modbus-serial';
import { DataService } from '../data/data.service';
import {
  decodeRegisters,
  ENERGY,
  MEASUREMENTS,
  POWER,
} from '../data/register.map';
import { modbusConfig, ModbusConfig } from './modbus.config';

@Injectable()
export class ModbusService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ModbusService.name);
  private client?: ModbusRTU;
  private timer?: NodeJS.Timeout;
  private stopped = false;

  constructor(private readonly dataService: DataService) {}

  onModuleInit() {
    const config = modbusConfig(process.env);
    if (config) void this.poll(config);
  }

  onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.disconnect();
  }

  private disconnect() {
    this.client?.destroy(() => undefined);
    this.client = undefined;
  }

  private async connect({ host, port, timeout }: ModbusConfig) {
    if (this.client?.isOpen) return this.client;
    this.disconnect();
    const client = new ModbusRTU();
    this.client = client;
    client.setTimeout(timeout);
    await client.connectTCP(host, { port, timeout });
    this.logger.log(`Connected to ${host}:${port}`);
    return client;
  }

  private async read(
    client: ModbusRTU,
    block: { address: number; count: number },
  ) {
    const { buffer } = await client.readHoldingRegisters(
      block.address,
      block.count,
    );
    if (buffer.length !== block.count * 2) {
      throw new Error(`Invalid response length at register ${block.address}`);
    }
    return buffer;
  }

  private async poll(config: ModbusConfig) {
    for (const id of config.unitIds) {
      if (this.stopped) return;
      try {
        const client = await this.connect(config);
        client.setID(id);
        const measurements = await this.read(client, MEASUREMENTS);
        const power = await this.read(client, POWER);
        const energy = await this.read(client, ENERGY);
        const data = decodeRegisters(
          measurements,
          power,
          energy,
          config.profile,
        );
        if (!this.stopped) this.dataService.saveData(String(id), data);
      } catch (error) {
        this.disconnect();
        if (this.stopped) return;
        this.logger.warn(
          `Unit ${id}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    if (!this.stopped) {
      this.timer = setTimeout(() => void this.poll(config), config.pollMs);
    }
  }
}
