import { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { formatearFecha } from '../utils/formatters';

export default function AuditorPanelPage() {
  const [tab, setTab] = useState('bitacora');
  const [bitacora, setBitacora] = useState([]);
  const [consentimientos, setConsentimientos] = useState([]);
  const [eliminaciones, setEliminaciones] = useState([]);
  const [reporteCumplimiento, setReporteCumplimiento] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState('');

  const cargarAuditoria = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [resBit, resCons, resElim] = await Promise.all([
        apiFetch('/auditoria/bitacora-ia'),
        apiFetch('/auditoria/consentimientos'),
        apiFetch('/auditoria/eliminaciones'),
      ]);
      setBitacora(resBit.registros || []);
      setConsentimientos(resCons.consentimientos || []);
      setEliminaciones(resElim.eliminaciones || []);
    } catch (err) {
      setError(err?.mensaje || 'No se pudieron cargar los registros de auditoría.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarAuditoria();
  }, [cargarAuditoria]);

  const manejarGenerarCumplimiento = async () => {
    setError('');
    setGenerando(true);
    try {
      const res = await apiFetch('/auditoria/reporte-cumplimiento', { method: 'POST', body: {} });
      setReporteCumplimiento(res);
    } catch (err) {
      setError(err?.mensaje || 'No se pudo generar el informe de cumplimiento.');
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div className="solon-container solon-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <ClipboardCheck size={22} style={{ color: 'var(--ac)' }} />
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>
            Panel de auditoría y gobernanza
          </h1>
        </div>
        <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
          Vista de solo lectura sin datos personales para verificar trazabilidad de agentes, consentimientos y bajas Ley N.º 8968.
        </p>
      </div>

      <div className="tab-bar" role="tablist">
        <button type="button" className={`tab-btn ${tab === 'bitacora' ? 'active' : ''}`} onClick={() => setTab('bitacora')}>
          Bitácora de agentes
        </button>
        <button type="button" className={`tab-btn ${tab === 'consentimientos' ? 'active' : ''}`} onClick={() => setTab('consentimientos')}>
          Consentimientos legales
        </button>
        <button type="button" className={`tab-btn ${tab === 'eliminaciones' ? 'active' : ''}`} onClick={() => setTab('eliminaciones')}>
          Solicitudes de baja
        </button>
        <button type="button" className={`tab-btn ${tab === 'cumplimiento' ? 'active' : ''}`} onClick={() => setTab('cumplimiento')}>
          Informe de cumplimiento
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {cargando ? (
        <p className="field-help">Cargando registros de gobernanza...</p>
      ) : tab === 'bitacora' ? (
        <div className="table-wrap">
          <table className="solon-table">
            <thead>
              <tr>
                <th>Agente</th>
                <th>Modelo</th>
                <th>Estado</th>
                <th>Latencia</th>
                <th>Resumen anonimizado</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {bitacora.map((b) => (
                <tr key={b.id}>
                  <td className="font-mono">{b.codigo_agente}</td>
                  <td className="font-mono" style={{ fontSize: '0.8rem' }}>{b.modelo_groq}</td>
                  <td><span className="badge">{b.estado}</span></td>
                  <td className="font-mono">{b.latencia_ms} ms</td>
                  <td>{b.resumen_sin_pii}</td>
                  <td className="font-mono" style={{ fontSize: '0.8rem' }}>{formatearFecha(b.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'consentimientos' ? (
        <div className="table-wrap">
          <table className="solon-table">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Versión</th>
                <th>Otorgado</th>
                <th>Fecha otorgamiento</th>
                <th>Revocado</th>
                <th>Hash anónimo</th>
              </tr>
            </thead>
            <tbody>
              {consentimientos.map((c) => (
                <tr key={c.id}>
                  <td>{c.tipo}</td>
                  <td className="font-mono">{c.version_documento}</td>
                  <td>{c.otorgado ? 'Sí' : 'No'}</td>
                  <td className="font-mono" style={{ fontSize: '0.8rem' }}>{formatearFecha(c.otorgado_en)}</td>
                  <td className="font-mono" style={{ fontSize: '0.8rem' }}>{c.revocado_en ? formatearFecha(c.revocado_en) : 'Vigente'}</td>
                  <td className="font-mono" style={{ fontSize: '0.76rem' }}>{c.hash_usuario_anonimo || 'Cuenta activa'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'eliminaciones' ? (
        <div className="table-wrap">
          <table className="solon-table">
            <thead>
              <tr>
                <th>ID Solicitud</th>
                <th>Hash anónimo</th>
                <th>Estado</th>
                <th>Notificación automatizada</th>
                <th>Fecha de ejecución</th>
              </tr>
            </thead>
            <tbody>
              {eliminaciones.map((e) => (
                <tr key={e.id}>
                  <td className="font-mono">#{e.id}</td>
                  <td className="font-mono" style={{ fontSize: '0.78rem' }}>{e.hash_usuario_anonimo}</td>
                  <td><span className="badge">{e.estado}</span></td>
                  <td>{e.webhook_n8n_enviado ? 'Confirmada' : 'Pendiente'}</td>
                  <td className="font-mono" style={{ fontSize: '0.8rem' }}>{formatearFecha(e.ejecutada_en)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="surface-1" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            Genera una evaluación agregada de cumplimiento técnico y protección de datos personales.
          </p>
          <div>
            <button type="button" className="btn btn-primary" onClick={manejarGenerarCumplimiento} disabled={generando}>
              {generando ? 'Evaluando métricas...' : 'Generar informe de cumplimiento'}
            </button>
          </div>

          {reporteCumplimiento && (
            <div className="surface-2" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <span className="badge">Estado general: {reporteCumplimiento.reporte.estado_general}</span>
              <div>
                <h2 style={{ margin: '0 0 0.4rem 0', fontSize: '1rem' }}>Hallazgos</h2>
                <ul style={{ margin: '0 0 0 1.2rem', padding: 0 }}>
                  {(reporteCumplimiento.reporte.hallazgos || []).map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 style={{ margin: '0 0 0.4rem 0', fontSize: '1rem' }}>Recomendaciones de gobernanza</h2>
                <ul style={{ margin: '0 0 0 1.2rem', padding: 0, color: 'var(--mu)' }}>
                  {(reporteCumplimiento.reporte.recomendaciones_gobernanza || []).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
