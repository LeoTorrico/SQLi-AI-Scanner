import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Scan } from './scan.entity';
import { CreateScanDto } from './dto/create-scan.dto';
import { EngineRunnerService } from '../engines/engine-runner.service';
import { DeepseekService } from '../ai/deepseek.service';
import { InterpretedFinding, EngineName } from '../engines/types';

@Injectable()
export class ScansService {
  private readonly logger = new Logger(ScansService.name);

  constructor(
    @InjectRepository(Scan) private readonly scanRepo: Repository<Scan>,
    private readonly engineRunner: EngineRunnerService,
    private readonly deepseek: DeepseekService,
  ) {}

  /** Crea el escaneo, lo persiste y lanza su procesamiento en segundo plano. */
  async create(dto: CreateScanDto): Promise<Scan> {
    const scan = this.scanRepo.create({
      name: dto.name,
      engine: dto.engine,
      authHeader: dto.authHeader,
      targets: dto.targets,
      status: 'pending',
    });
    const saved = await this.scanRepo.save(scan);
    // Procesamiento asíncrono (no se bloquea la respuesta HTTP).
    void this.process(saved.id);
    return saved;
  }

  async findAll(): Promise<Scan[]> {
    return this.scanRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<Scan> {
    const scan = await this.scanRepo.findOne({ where: { id } });
    if (!scan) throw new NotFoundException('Escaneo no encontrado');
    return scan;
  }

  /** Pipeline: detección (motores) -> normalización -> interpretación IA -> consolidación. */
  private async process(id: string): Promise<void> {
    const scan = await this.scanRepo.findOne({ where: { id } });
    if (!scan) return;
    try {
      scan.status = 'running';
      await this.scanRepo.save(scan);

      const interpreted: InterpretedFinding[] = [];
      for (const target of scan.targets) {
        const engineResults = await this.engineRunner.runEngines(
          scan.engine as EngineName,
          target,
          scan.authHeader,
        );
        for (const result of engineResults) {
          for (const raw of result.findings) {
            const finding = await this.deepseek.interpret(raw);
            interpreted.push(finding);
          }
        }
      }

      scan.findings = interpreted;
      scan.summary = this.summarize(interpreted);
      scan.status = 'completed';
      await this.scanRepo.save(scan);
      this.logger.log(`Escaneo ${id} completado: ${interpreted.length} hallazgos`);
    } catch (e) {
      this.logger.error(`Escaneo ${id} falló: ${(e as Error).message}`);
      scan.status = 'failed';
      scan.error = (e as Error).message;
      await this.scanRepo.save(scan);
    }
  }

  private summarize(findings: InterpretedFinding[]) {
    const bySeverity: Record<string, number> = {};
    let vulnerable = 0;
    let falsePositives = 0;
    for (const f of findings) {
      bySeverity[f.severity] = (bySeverity[f.severity] || 0) + 1;
      if (f.isVulnerable) vulnerable++;
      if (f.isFalsePositive) falsePositives++;
    }
    return {
      totalFindings: findings.length,
      vulnerable,
      falsePositives,
      bySeverity,
      interpretedBy: this.deepseek.usingRealModel ? 'deepseek' : 'heuristic',
    };
  }
}
