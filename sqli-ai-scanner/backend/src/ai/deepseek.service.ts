import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import { InterpretedFinding, RawFinding } from '../engines/types';

const VALID_SEVERITIES = ['none', 'low', 'medium', 'high', 'critical'];

/**
 * Capa de interpretación con IA. Para cada hallazgo normalizado consulta a DeepSeek
 * (API compatible con OpenAI) con salida JSON. Si no hay DEEPSEEK_API_KEY configurada,
 * aplica una interpretación heurística determinista para que el prototipo sea ejecutable
 * sin clave.
 */
@Injectable()
export class DeepseekService {
  private readonly logger = new Logger(DeepseekService.name);
  private readonly apiKey = process.env.DEEPSEEK_API_KEY;
  private readonly modelName = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

  get usingRealModel(): boolean {
    return !!this.apiKey;
  }

  async interpret(raw: RawFinding): Promise<InterpretedFinding> {
    if (!this.apiKey) {
      return this.heuristic(raw);
    }
    try {
      const client = new OpenAI({
        apiKey: this.apiKey,
        baseURL: 'https://api.deepseek.com',
      });
      // eslint-disable-next-line no-console
      console.log(`Llamando a DeepSeek (${this.modelName})...`);
      const completion = await client.chat.completions.create({
        model: this.modelName,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: this.systemPrompt() },
          { role: 'user', content: this.buildPrompt(raw) },
        ],
      });
      const rawContent = completion.choices[0].message.content ?? '{}';
      // eslint-disable-next-line no-console
      console.log(`Respuesta de DeepSeek: ${rawContent}`);
      const parsed = JSON.parse(rawContent);
      const severity = VALID_SEVERITIES.includes(parsed.severity)
        ? parsed.severity
        : 'medium';
      return {
        ...raw,
        isVulnerable: !!parsed.isVulnerable,
        isFalsePositive: !!parsed.isFalsePositive,
        confidence: Number(parsed.confidence ?? 0.5),
        severity,
        cvssScore: parsed.cvssScore,
        explanation: parsed.explanation ?? '',
        recommendation: parsed.recommendation ?? '',
        interpretedBy: 'deepseek',
      };
    } catch (e) {
      this.logger.warn(
        `Fallo al consultar DeepSeek (${(e as Error).message}); uso heurística.`,
      );
      return this.heuristic(raw);
    }
  }

  private systemPrompt(): string {
    return [
      'Eres un analista de seguridad experto en inyección SQL. A partir del hallazgo',
      'producido por una herramienta automatizada, clasifícalo y explícalo.',
      'Responde únicamente con un objeto JSON (sin texto adicional ni markdown) con',
      'exactamente estas claves:',
      '- isVulnerable: boolean',
      '- isFalsePositive: boolean',
      '- confidence: number entre 0 y 1',
      '- severity: uno de "none", "low", "medium", "high", "critical"',
      '- cvssScore: number',
      '- explanation: string',
      '- recommendation: string',
    ].join('\n');
  }

  private buildPrompt(raw: RawFinding): string {
    return [
      `Motor: ${raw.engine}`,
      `URL: ${raw.url}`,
      `Método: ${raw.method}`,
      `Parámetro: ${raw.parameter}`,
      `Marcado como inyectable por la herramienta: ${raw.injectable}`,
      `Técnicas: ${raw.techniques.join(', ')}`,
      `DBMS: ${raw.dbms ?? 'desconocido'}`,
      `Evidencia: ${raw.evidence ?? 'n/d'}`,
      '',
      'Considera severidad según CVSS. La recomendación debe ser accionable',
      '(por ejemplo, consultas parametrizadas / sentencias preparadas).',
    ].join('\n');
  }

  /** Interpretación heurística determinista (sin IA), usada como respaldo. */
  private heuristic(raw: RawFinding): InterpretedFinding {
    const techniques = raw.techniques.join(' ').toLowerCase();
    const isVulnerable = raw.injectable;
    const severity = isVulnerable ? 'high' : 'none';
    const cvssScore = isVulnerable ? 8.6 : 0;
    const techLabel = techniques.includes('time')
      ? 'basada en tiempo (blind)'
      : techniques.includes('boolean')
        ? 'booleana ciega'
        : techniques.includes('union')
          ? 'basada en UNION'
          : techniques.includes('error')
            ? 'basada en errores'
            : 'de inyección SQL';
    return {
      ...raw,
      isVulnerable,
      isFalsePositive: !isVulnerable,
      confidence: isVulnerable ? 0.8 : 0.4,
      severity,
      cvssScore,
      explanation: isVulnerable
        ? `El parámetro "${raw.parameter}" del endpoint ${raw.url} (${raw.method}) es susceptible a una inyección SQL ${techLabel}. Un atacante podría alterar la consulta ejecutada contra la base de datos${raw.dbms ? ` (${raw.dbms})` : ''}, comprometiendo la confidencialidad e integridad de los datos.`
        : `El parámetro "${raw.parameter}" no fue confirmado como inyectable; se clasifica como probable falso positivo y se recomienda verificación manual.`,
      recommendation: isVulnerable
        ? 'Usar consultas parametrizadas (prepared statements) o el ORM de forma segura, evitando concatenar la entrada del usuario; validar entradas y aplicar privilegios mínimos en la base de datos.'
        : 'Verificar manualmente el parámetro para descartar el falso positivo.',
      interpretedBy: 'heuristic',
    };
  }
}
