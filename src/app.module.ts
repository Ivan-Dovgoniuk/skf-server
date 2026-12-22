import { Module } from '@nestjs/common';
import { DataModule } from './data/data.module';
import { ModbusModule } from './modbus/modbus.module';

@Module({
  imports: [DataModule, ModbusModule],
})
export class AppModule {}
