import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Scan } from './scan.entity';
import { ScansController } from './scans.controller';
import { ScansService } from './scans.service';
import { EnginesModule } from '../engines/engines.module';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [TypeOrmModule.forFeature([Scan]), EnginesModule, AiModule],
  controllers: [ScansController],
  providers: [ScansService],
})
export class ScansModule {}
