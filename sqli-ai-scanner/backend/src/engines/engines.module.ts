import { Module } from '@nestjs/common';
import { EngineRunnerService } from './engine-runner.service';
import { NormalizerService } from './normalizer.service';

@Module({
  providers: [EngineRunnerService, NormalizerService],
  exports: [EngineRunnerService, NormalizerService],
})
export class EnginesModule {}
