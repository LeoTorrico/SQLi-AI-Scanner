import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { CreateScanPayload, Scan, ScanTarget, InterpretedFinding } from './api';
import './App.css';

type Engine = 'sqlmap' | 'ghauri' | 'both' | 'mock';

const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low', 'none'];

export default function App() {
  const [backendUrl, setBackendUrl] = useState('http://localhost:3001');
  const [name, setName] = useState('');
  const [engine, setEngine] = useState<Engine>('mock');
  const [authHeader, setAuthHeader] = useState('');
  const [targets, setTargets] = useState<ScanTarget[]>([
    { url: '', method: 'GET', data: '' },
  ]);

  const [scan, setScan] = useState<Scan | null>(null);
  const [history, setHistory] = useState<Scan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);
  const pollRef = useRef<number | null>(null);

  const refreshHistory = async () => {
    try {
      setHistory(await api.listScans(backendUrl));
    } catch {
      /* backend puede no estar aún disponible */
    }
  };

  useEffect(() => {
    refreshHistory();
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateTarget = (i: number, patch: Partial<ScanTarget>) =>
    setTargets((t) => t.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  const addTarget = () =>
    setTargets((t) => [...t, { url: '', method: 'GET', data: '' }]);
  const removeTarget = (i: number) =>
    setTargets((t) => t.filter((_, idx) => idx !== i));

  const poll = (id: string) => {
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = window.setInterval(async () => {
      try {
        const s = await api.getScan(backendUrl, id);
        setScan(s);
        if (s.status === 'completed' || s.status === 'failed') {
          if (pollRef.current) window.clearInterval(pollRef.current);
          refreshHistory();
        }
      } catch (e) {
        setError((e as Error).message);
      }
    }, 3000);
  };

  const launch = async () => {
    setError(null);
    setLaunching(true);
    try {
      const payload: CreateScanPayload = {
        name: name || undefined,
        engine,
        authHeader: authHeader || undefined,
        targets: targets
          .filter((t) => t.url.trim())
          .map((t) => ({
            url: t.url.trim(),
            method: t.method,
            data: t.method === 'POST' ? t.data : undefined,
          })),
      };
      if (!payload.targets.length) throw new Error('Agrega al menos un objetivo con URL.');
      const created = await api.createScan(backendUrl, payload);
      setScan(created);
      poll(created.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLaunching(false);
    }
  };

  const openScan = async (id: string) => {
    try {
      const s = await api.getScan(backendUrl, id);
      setScan(s);
      if (s.status === 'running' || s.status === 'pending') poll(id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <h1>SQLi‑AI Scanner</h1>
        <span className="tag">prototipo</span>
        <div className="spacer" />
        <label className="backend">
          Backend&nbsp;
          <input value={backendUrl} onChange={(e) => setBackendUrl(e.target.value)} />
        </label>
      </header>

      <div className="grid">
        <section className="panel">
          <h2>Nuevo escaneo</h2>

          <label className="field">
            <span>Nombre (opcional)</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="p. ej. API asistencia" />
          </label>

          <div className="row">
            <label className="field">
              <span>Motor</span>
              <select value={engine} onChange={(e) => setEngine(e.target.value as Engine)}>
                <option value="mock">mock (demostración)</option>
                <option value="sqlmap">sqlmap</option>
                <option value="ghauri">ghauri</option>
                <option value="both">ambos</option>
              </select>
            </label>
            <label className="field grow">
              <span>Cabecera de autenticación (opcional)</span>
              <input
                value={authHeader}
                onChange={(e) => setAuthHeader(e.target.value)}
                placeholder="Authorization: Bearer <token>"
              />
            </label>
          </div>

          <div className="targets">
            <div className="targets-head">
              <span>Objetivos (endpoints)</span>
              <button className="link" onClick={addTarget}>+ agregar</button>
            </div>
            {targets.map((t, i) => (
              <div className="target" key={i}>
                <input
                  className="target-url"
                  value={t.url}
                  onChange={(e) => updateTarget(i, { url: e.target.value })}
                  placeholder="http://host/endpoint?param=1"
                />
                <select
                  value={t.method}
                  onChange={(e) => updateTarget(i, { method: e.target.value as 'GET' | 'POST' })}
                >
                  <option>GET</option>
                  <option>POST</option>
                </select>
                {t.method === 'POST' && (
                  <input
                    className="target-data"
                    value={t.data}
                    onChange={(e) => updateTarget(i, { data: e.target.value })}
                    placeholder="cuerpo: a=1&b=2"
                  />
                )}
                {targets.length > 1 && (
                  <button className="link danger" onClick={() => removeTarget(i)}>×</button>
                )}
              </div>
            ))}
          </div>

          <button className="primary" onClick={launch} disabled={launching}>
            {launching ? 'Lanzando…' : 'Lanzar escaneo'}
          </button>
          {error && <p className="error">{error}</p>}
        </section>

        <section className="panel">
          <h2>Resultado</h2>
          {!scan && <p className="muted">Lanza un escaneo para ver los resultados aquí.</p>}
          {scan && <ScanView scan={scan} />}
        </section>
      </div>

      <section className="panel">
        <div className="targets-head">
          <h2>Historial</h2>
          <button className="link" onClick={refreshHistory}>actualizar</button>
        </div>
        {!history.length && <p className="muted">Sin escaneos todavía.</p>}
        <table className="history">
          <tbody>
            {history.map((s) => (
              <tr key={s.id} onClick={() => openScan(s.id)}>
                <td>{new Date(s.createdAt).toLocaleString()}</td>
                <td>{s.name || '(sin nombre)'}</td>
                <td><code>{s.engine}</code></td>
                <td><StatusBadge status={s.status} /></td>
                <td>{s.summary ? `${s.summary.vulnerable} vuln.` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <footer className="foot">Prototipo académico — usar solo con autorización sobre sistemas propios o de prueba.</footer>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  return <span className={`status ${status}`}>{status}</span>;
}

function ScanView({ scan }: { scan: Scan }) {
  const s = scan.summary;
  const findings = (scan.findings || []).slice().sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
  );
  return (
    <div>
      <div className="statusline">
        <StatusBadge status={scan.status} />
        {(scan.status === 'running' || scan.status === 'pending') && (
          <span className="muted">ejecutando motores…</span>
        )}
        {s && <span className="muted">interpretado por: {s.interpretedBy}</span>}
      </div>

      {s && (
        <div className="tiles">
          <div className="tile"><b>{s.totalFindings}</b><span>hallazgos</span></div>
          <div className="tile vuln"><b>{s.vulnerable}</b><span>vulnerables</span></div>
          <div className="tile fp"><b>{s.falsePositives}</b><span>falsos positivos</span></div>
        </div>
      )}

      {scan.error && <p className="error">Error: {scan.error}</p>}

      <div className="findings">
        {findings.map((f, i) => <FindingCard key={i} f={f} />)}
        {scan.status === 'completed' && !findings.length && (
          <p className="muted">No se detectaron parámetros inyectables.</p>
        )}
      </div>
    </div>
  );
}

function FindingCard({ f }: { f: InterpretedFinding }) {
  return (
    <div className={`finding sev-${f.severity}`}>
      <div className="finding-head">
        <span className={`sev-badge sev-${f.severity}`}>{f.severity}</span>
        <code className="param">{f.parameter}</code>
        <span className="muted">{f.method} · {f.engine}{f.dbms ? ` · ${f.dbms}` : ''}</span>
        <div className="spacer" />
        {f.isVulnerable && <span className="pill vuln">vulnerable</span>}
        {f.isFalsePositive && <span className="pill fp">falso positivo</span>}
        {f.cvssScore != null && <span className="pill">CVSS {f.cvssScore}</span>}
      </div>
      <div className="finding-url"><code>{f.url}</code></div>
      {!!f.techniques?.length && (
        <div className="tech">{f.techniques.map((t, i) => <span key={i} className="chip">{t}</span>)}</div>
      )}
      <p className="explain">{f.explanation}</p>
      <p className="reco"><b>Recomendación:</b> {f.recommendation}</p>
    </div>
  );
}
