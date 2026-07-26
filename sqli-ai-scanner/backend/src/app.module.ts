import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { Scan } from './scans/scan.entity';
import { ScansModule } from './scans/scans.module';
import { EnginesModule } from './engines/engines.module';
import { AiModule } from './ai/ai.module';

@Module({
  imports: [
    // Persistencia: SQLite en JS puro (sql.js), sin dependencias nativas.
    TypeOrmModule.forRoot({
      type: 'sqljs',
      location: process.env.DB_FILE || 'sqli_scanner.sqlite',
      autoSave: true,
      entities: [Scan],
      synchronize: true,
    }),
    ScansModule,
    EnginesModule,
    AiModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
