import { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import {
  etiquetaAgenteIa,
  etiquetaEstadoBaja,
  etiquetaEstadoBitacora,
  etiquetaEstadoCumplimiento,
  etiquetaTipoConsentimiento,
  formatearFecha,
  formatearNumero,
  limpiarTextoVisibleAuditoria,
} from '../utils/formatters';

export default function AuditorPanelPage() {
  const [tab, setTab] = useState('bitacora');
  const [bitacora, setBitacora] = useState([]);
  const [consentimientos, setConsentimientos] = useState([]);
  const [eliminaciones, setEliminaciones] = useState([]);
  const [reporteCumplimiento, setReporteCumplimiento] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState('');

  const cambiarPestana = (nuevaTab) => {
    setError('');
    setTab(nuevaTab);
  };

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
          Vista de solo lectura sin datos personales para verificar trazabilidad de asistentes, consentimientos y bajas conforme a la Ley N.º 8968.
        </p>
      </div>

      <div className="tab-bar" role="tablist">
        <button type="button" className={`tab-btn ${tab === 'bitacora' ? 'active' : ''}`} onClick={() => cambiarPestana('bitacora')}>
          Bitácora de asistentes
        </button>
        <button type="button" className={`tab-btn ${tab === 'consentimientos' ? 'active' : ''}`} onClick={() => cambiarPestana('consentimientos')}>
          Consentimientos legales
        </button>
        <button type="button" className={`tab-btn ${tab === 'eliminaciones' ? 'active' : ''}`} onClick={() => cambiarPestana('eliminaciones')}>
          Solicitudes de baja
        </button>
        <button type="button" className={`tab-btn ${tab === 'cumplimiento' ? 'active' : ''}`} onClick={() => cambiarPestana('cumplimiento')}>
          Informe de cumplimiento
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {cargando ? (
        <p className="field-help">Cargando registros de gobernanza...</p>
      ) : tab === 'bitacora' ? (
        <div className="table-wrapper">
          <table className="solon-table">
            <thead>
              <tr>
                <th>Asistente</th>
                <th>Modelo</th>
                <th>Estado</th>
                <th>Latencia</th>
                <th>Resumen anonimizado</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {bitacora.length === 0 ? (
                <tr>
                  <td colSpan={6} className="field-help">
                    Aún no se registran ejecuciones en la bitácora de asistentes.
                  </td>
                </tr>
              ) : (
                bitacora.map((b) => (
                  <tr key={b.id}>
                    <td style={{ fontWeight: 600 }}>{etiquetaAgenteIa(b.codigo_agente)}</td>
                    <td className="font-mono cell-nowrap" style={{ fontSize: '0.8rem' }}>{b.modelo_groq}</td>
                    <td className="cell-nowrap"><span className="badge">{etiquetaEstadoBitacora(b.estado)}</span></td>
                    <td className="font-mono cell-nowrap">{formatearNumero(b.latencia_ms, { maxDecimales: 0 })} ms</td>
                    <td>{limpiarTextoVisibleAuditoria(b.resumen_sin_pii)}</td>
                    <td className="font-mono cell-nowrap" style={{ fontSize: '0.8rem' }}>{formatearFecha(b.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : tab === 'consentimientos' ? (
        <div className="table-wrapper">
          <table className="solon-table">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Versión</th>
                <th>Otorgado</th>
                <th>Fecha otorgamiento</th>
                <th>Estado y revocación</th>
                <th>Identificador anónimo</th>
              </tr>
            </thead>
            <tbody>
              {consentimientos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="field-help">
                    Aún no se registran consentimientos legales.
                  </td>
                </tr>
              ) : (
                consentimientos.map((c) => {
                  const estadoConsentimiento = c.hash_usuario_anonimo
                    ? 'Anonimizado por baja'
                    : c.revocado_en
                      ? formatearFecha(c.revocado_en)
                      : 'Vigente';

                  return (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600 }}>{etiquetaTipoConsentimiento(c.tipo)}</td>
                      <td className="font-mono cell-nowrap">{c.version_documento}</td>
                      <td className="cell-nowrap">{c.otorgado ? 'Sí' : 'No'}</td>
                      <td className="font-mono cell-nowrap" style={{ fontSize: '0.8rem' }}>{formatearFecha(c.otorgado_en)}</td>
                      <td className="cell-nowrap">{estadoConsentimiento}</td>
                      <td className="font-mono cell-nowrap" style={{ fontSize: '0.76rem' }}>
                        {c.hash_usuario_anonimo ? `${c.hash_usuario_anonimo.slice(0, 12)}…` : 'Cuenta activa'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : tab === 'eliminaciones' ? (
        <div className="table-wrapper">
          <table className="solon-table">
            <thead>
              <tr>
                <th>Solicitud</th>
                <th>Identificador anónimo</th>
                <th>Estado</th>
                <th>Notificación automatizada</th>
                <th>Fecha de ejecución</th>
              </tr>
            </thead>
            <tbody>
              {eliminaciones.length === 0 ? (
                <tr>
                  <td colSpan={5} className="field-help">
                    Aún no se registran solicitudes de eliminación.
                  </td>
                </tr>
              ) : (
                eliminaciones.map((e) => (
                  <tr key={e.id}>
                    <td className="font-mono cell-nowrap">#{e.id}</td>
                    <td className="font-mono cell-nowrap" style={{ fontSize: '0.78rem' }}>
                      {e.hash_usuario_anonimo ? `${e.hash_usuario_anonimo.slice(0, 16)}…` : 'Anonimizado'}
                    </td>
                    <td className="cell-nowrap"><span className="badge">{etiquetaEstadoBaja(e.estado)}</span></td>
                    <td className="cell-nowrap">{e.webhook_n8n_enviado ? 'Confirmada' : 'Pendiente'}</td>
                    <td className="font-mono cell-nowrap" style={{ fontSize: '0.8rem' }}>{formatearFecha(e.ejecutada_en)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
              <span className="badge">
                Estado general: {etiquetaEstadoCumplimiento(reporteCumplimiento.reporte.estado_general)}
              </span>
              <div>
                <h2 style={{ margin: '0 0 0.4rem 0', fontSize: '1rem' }}>Hallazgos</h2>
                <ul style={{ margin: '0 0 0 1.2rem', padding: 0 }}>
                  {(reporteCumplimiento.reporte.hallazgos || []).map((h, i) => (
                    <li key={`hallazgo-${i}-${String(h).slice(0, 24)}`}>{limpiarTextoVisibleAuditoria(h)}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 style={{ margin: '0 0 0.4rem 0', fontSize: '1rem' }}>Recomendaciones de gobernanza</h2>
                <ul style={{ margin: '0 0 0 1.2rem', padding: 0, color: 'var(--mu)' }}>
                  {(reporteCumplimiento.reporte.recomendaciones_gobernanza || []).map((r, i) => (
                    <li key={`rec-${i}-${String(r).slice(0, 24)}`}>{limpiarTextoVisibleAuditoria(r)}</li>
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
