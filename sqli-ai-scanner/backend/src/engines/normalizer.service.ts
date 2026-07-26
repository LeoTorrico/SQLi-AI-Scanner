import { Injectable } from '@nestjs/common';
import { HttpMethod, RawFinding } from './types';

/**
 * Normaliza la salida heterogénea de sqlmap y ghauri a un modelo común de hallazgo.
 * El parseo es best-effort sobre la salida de texto de cada herramienta, y se apoya en
 * el veredicto final de cada motor (no en líneas intermedias de tanteo).
 */
@Injectable()
export class NormalizerService {
  /**
   * Parsea la salida de sqlmap. Al identificar una inyección imprime bloques del tipo:
   *   Parameter: id (GET)
   *       Type: boolean-based blind
   *       Title: ...
   */
  parseSqlmap(output: string, url: string, method: HttpMethod): RawFinding[] {
    return this.parseParamBlocks(output, url, method, 'sqlmap');
  }

  /**
   * Parsea la salida de ghauri. En caso de confirmar una inyección, ghauri imprime un
   * bloque de resumen equivalente al de sqlmap (Parameter/Type). Si concluye
   * "does not seem to be injectable" / "all tested parameters do not appear to be
   * injectable", no se reporta hallazgo. Se ignoran las líneas intermedias del tipo
   * "appears to be ... injectable", que pueden corresponder a falsos positivos.
   */
  parseGhauri(output: string, url: string, method: HttpMethod): RawFinding[] {
    const findings = this.parseParamBlocks(output, url, method, 'ghauri');
    if (findings.length) return findings;

    // Confirmaciones explícitas de ghauri: "parameter 'id' is vulnerable"
    const dbms = this.matchDbms(output);
    const seen = new Set<string>();
    const result: RawFinding[] = [];
    const confirmRegex =
      /(?:GET|POST|Cookie)?\s*parameter\s+'([^']+)'\s+is\s+vulnerable/gi;
    let m: RegExpExecArray | null;
    while ((m = confirmRegex.exec(output)) !== null) {
      const parameter = m[1];
      if (seen.has(parameter)) continue;
      seen.add(parameter);
      result.push({
        engine: 'ghauri',
        url,
        method,
        parameter,
        injectable: true,
        techniques: ['confirmada por ghauri'],
        dbms,
      });
    }
    return result;
  }

  /** Extrae bloques "Parameter: X (M) ... Type: ..." comunes a ambos motores. */
  private parseParamBlocks(
    output: string,
    url: string,
    method: HttpMethod,
    engine: 'sqlmap' | 'ghauri',
  ): RawFinding[] {
    const findings: RawFinding[] = [];
    const dbms = this.matchDbms(output);

    const paramRegex = /Parameter:\s*([^\s]+)\s*\(([^)]+)\)/g;
    let m: RegExpExecArray | null;
    const blocks: { parameter: string; start: number }[] = [];
    while ((m = paramRegex.exec(output)) !== null) {
      blocks.push({ parameter: m[1], start: m.index });
    }

    blocks.forEach((b, i) => {
      const end = i + 1 < blocks.length ? blocks[i + 1].start : output.length;
      const segment = output.slice(b.start, end);
      const techniques = Array.from(
        segment.matchAll(/Type:\s*(.+)/g),
        (t) => t[1].trim(),
      );
      const titleMatch = segment.match(/Title:\s*(.+)/);
      findings.push({
        engine,
        url,
        method,
        parameter: b.parameter,
        injectable: true,
        techniques: techniques.length ? techniques : ['unknown'],
        dbms,
        evidence: titleMatch ? titleMatch[1].trim() : undefined,
      });
    });

    return findings;
  }

  private matchDbms(output: string): string | undefined {
    const m =
      output.match(/back-end DBMS:\s*(.+)/i) ||
      output.match(/(PostgreSQL|MySQL|Microsoft SQL Server|Oracle|SQLite)/i);
    return m ? m[1].trim() : undefined;
  }
}
