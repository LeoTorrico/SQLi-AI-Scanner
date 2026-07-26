export type EngineName = 'sqlmap' | 'ghauri' | 'both' | 'mock';

export type HttpMethod = 'GET' | 'POST';

// Objetivo individual a evaluar (un endpoint con sus parámetros).
export interface ScanTarget {
  url: string;
  method?: HttpMethod;
  data?: string; // cuerpo para POST (p. ej. "carnet=1&branchId=2")
}

// Hallazgo crudo, normalizado desde la salida de sqlmap/ghauri.
export interface RawFinding {
  engine: 'sqlmap' | 'ghauri' | 'mock';
  url: string;
  method: HttpMethod;
  parameter: string;
  injectable: boolean;
  techniques: string[]; // p. ej. ["boolean-based blind", "time-based blind"]
  dbms?: string;
  evidence?: string; // fragmento de payload / título
}

// Hallazgo ya interpretado por la capa de IA.
export interface InterpretedFinding extends RawFinding {
  isVulnerable: boolean;
  isFalsePositive: boolean;
  confidence: number; // 0..1
  severity: 'none' | 'low' | 'medium' | 'high' | 'critical';
  cvssScore?: number;
  explanation: string;
  recommendation: string;
  interpretedBy: 'deepseek' | 'heuristic';
}
