import { Injectable, Logger } from '@nestjs/common';
import { execFile } from 'child_process';
import { NormalizerService } from './normalizer.service';
import { EngineName, RawFinding, ScanTarget } from './types';

interface EngineResult {
  engine: 'sqlmap' | 'ghauri' | 'mock';
  rawOutput: string;
  findings: RawFinding[];
  timedOut: boolean;
}

/**
 * Orquestación de motores: invoca sqlmap y ghauri como procesos externos (subprocess),
 * traduciendo la configuración del usuario a los argumentos de cada herramienta.
 */
@Injectable()
export class EngineRunnerService {
  private readonly logger = new Logger(EngineRunnerService.name);
  private readonly sqlmapCmd = process.env.SQLMAP_CMD || 'sqlmap';
  private readonly ghauriCmd = process.env.GHAURI_CMD || 'ghauri';
  // Invocación portable vía Python (útil en Windows): si se define la ruta de un script
  // (SQLMAP_PATH) o de un lanzador (GHAURI_LAUNCHER), el motor se ejecuta como
  // "python <script> <args>" en lugar de depender de un ejecutable en el PATH.
  private readonly pythonCmd = process.env.PYTHON_CMD || 'python';
  private readonly sqlmapPath = process.env.SQLMAP_PATH;
  private readonly ghauriLauncher = process.env.GHAURI_LAUNCHER;
  private readonly timeoutMs = Number(process.env.ENGINE_TIMEOUT_MS || 120000);

  constructor(private readonly normalizer: NormalizerService) {}

  /** Ejecuta el/los motor(es) seleccionados sobre un objetivo y devuelve los resultados. */
  async runEngines(
    engine: EngineName,
    target: ScanTarget,
    authHeader?: string,
  ): Promise<EngineResult[]> {
    const results: EngineResult[] = [];
    if (engine === 'mock') {
      results.push(this.runMock(target));
      return results;
    }
    if (engine === 'sqlmap' || engine === 'both') {
      results.push(await this.runSqlmap(target, authHeader));
    }
    if (engine === 'ghauri' || engine === 'both') {
      results.push(await this.runGhauri(target, authHeader));
    }
    return results;
  }

  private async runSqlmap(
    target: ScanTarget,
    authHeader?: string,
  ): Promise<EngineResult> {
    const method = target.method || 'GET';
    const engineArgs = [
      '-u',
      target.url,
      '--batch',
      '--flush-session',
      '--level=1',
      '--risk=1',
      '-v',
      '0',
    ];
    if (method === 'POST' && target.data) {
      engineArgs.push('--method=POST', `--data=${target.data}`);
    }
    if (authHeader) {
      engineArgs.push(`--headers=${authHeader}`);
    }
    // python <sqlmap.py> ... si SQLMAP_PATH está definido; si no, el ejecutable directo.
    const cmd = this.sqlmapPath ? this.pythonCmd : this.sqlmapCmd;
    const args = this.sqlmapPath ? [this.sqlmapPath, ...engineArgs] : engineArgs;
    const rawOutput = await this.exec(cmd, args);
    const findings = this.normalizer.parseSqlmap(
      rawOutput.stdout,
      target.url,
      method,
    );
    return {
      engine: 'sqlmap',
      rawOutput: rawOutput.stdout,
      findings,
      timedOut: rawOutput.timedOut,
    };
  }

  private async runGhauri(
    target: ScanTarget,
    authHeader?: string,
  ): Promise<EngineResult> {
    const method = target.method || 'GET';
    const engineArgs = ['-u', target.url, '--batch'];
    if (method === 'POST' && target.data) {
      engineArgs.push('--data', target.data);
    }
    if (authHeader) {
      engineArgs.push('--headers', authHeader);
    }
    // python <ghauri_launcher.py> ... si GHAURI_LAUNCHER está definido; si no, el ejecutable.
    const cmd = this.ghauriLauncher ? this.pythonCmd : this.ghauriCmd;
    const args = this.ghauriLauncher
      ? [this.ghauriLauncher, ...engineArgs]
      : engineArgs;
    const rawOutput = await this.exec(cmd, args);
    const findings = this.normalizer.parseGhauri(
      rawOutput.stdout,
      target.url,
      method,
    );
    return {
      engine: 'ghauri',
      rawOutput: rawOutput.stdout,
      findings,
      timedOut: rawOutput.timedOut,
    };
  }

  /** Motor de demostración: genera una salida simulada (formato sqlmap) sin tocar la red. */
  private runMock(target: ScanTarget): EngineResult {
    const method = target.method || 'GET';
    const sample = `
sqlmap identified the following injection point(s):
---
Parameter: id (${method})
    Type: boolean-based blind
    Title: AND boolean-based blind - WHERE or HAVING clause
    Payload: id=1 AND 1=1
---
back-end DBMS: PostgreSQL
`;
    const findings = this.normalizer.parseSqlmap(sample, target.url, method);
    return { engine: 'mock', rawOutput: sample.trim(), findings, timedOut: false };
  }

  private exec(
    cmd: string,
    args: string[],
  ): Promise<{ stdout: string; timedOut: boolean }> {
    return new Promise((resolve) => {
      this.logger.log(`Ejecutando: ${cmd} ${args.join(' ')}`);
      execFile(
        cmd,
        args,
        { timeout: this.timeoutMs, maxBuffer: 20 * 1024 * 1024 },
        (error, stdout, stderr) => {
          const timedOut = !!(error && (error as any).killed);
          if (error && !timedOut) {
            this.logger.warn(`${cmd} terminó con error: ${error.message}`);
          }
          resolve({ stdout: (stdout || '') + (stderr || ''), timedOut });
        },
      );
    });
  }
}
