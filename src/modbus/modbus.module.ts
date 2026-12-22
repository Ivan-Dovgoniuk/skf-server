import { Module } from '@nestjs/common';
import { DataModule } from '../data/data.module';
import { ModbusService } from './modbus.service';

@Module({
  imports: [DataModule],
  providers: [ModbusService],
})
export class ModbusModule {}
