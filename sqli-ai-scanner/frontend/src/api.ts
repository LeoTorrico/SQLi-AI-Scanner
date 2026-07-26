export interface ScanTarget {
  url: string;
  method?: 'GET' | 'POST';
  data?: string;
}

export interface InterpretedFinding {
  engine: string;
  url: string;
  method: string;
  parameter: string;
  injectable: boolean;
  techniques: string[];
  dbms?: string;
  evidence?: string;
  isVulnerable: boolean;
  isFalsePositive: boolean;
  confidence: number;
  severity: 'none' | 'low' | 'medium' | 'high' | 'critical';
  cvssScore?: number;
  explanation: string;
  recommendation: string;
  interpretedBy: string;
}

export interface ScanSummary {
  totalFindings: number;
  vulnerable: number;
  falsePositives: number;
  bySeverity: Record<string, number>;
  interpretedBy: string;
}

export interface Scan {
  id: string;
  createdAt: string;
  name?: string;
  engine: string;
  authHeader?: string;
  targets: ScanTarget[];
  status: 'pending' | 'running' | 'completed' | 'failed';
  findings?: InterpretedFinding[];
  summary?: ScanSummary;
  error?: string;
}

export interface CreateScanPayload {
  name?: string;
  engine: 'sqlmap' | 'ghauri' | 'both' | 'mock';
  authHeader?: string;
  targets: ScanTarget[];
}

async function req<T>(base: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`HTTP ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  createScan: (base: string, payload: CreateScanPayload) =>
    req<Scan>(base, '/scans', { method: 'POST', body: JSON.stringify(payload) }),
  getScan: (base: string, id: string) => req<Scan>(base, `/scans/${id}`),
  listScans: (base: string) => req<Scan[]>(base, '/scans'),
};
