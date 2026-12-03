import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Settings, Shield, TrendingUp, Users } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import {
  etiquetaParametro,
  etiquetaRol,
  formatearFecha,
  formatearMoneda,
  formatearNumero,
  formatearPorcentaje,
} from '../utils/formatters';

const ROLES_DISPONIBLES = ['deudor', 'asesor_financiero', 'administrador', 'auditor_gobernanza'];

export default function AdminPanelPage() {
  const [tab, setTab] = useState('usuarios');
  const [usuarios, setUsuarios] = useState([]);
  const [parametros, setParametros] = useState([]);
  const [valoresParam, setValoresParam] = useState({});
  const [resultadoBccr, setResultadoBccr] = useState(null);
  const [reporteEjecutivo, setReporteEjecutivo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cambiarPestana = (nuevaTab) => {
    setError('');
    setMensaje('');
    setTab(nuevaTab);
  };

  const cargarDatosAdmin = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [resUsers, resParams] = await Promise.all([
        apiFetch('/admin/usuarios'),
        apiFetch('/admin/parametros'),
      ]);
      setUsuarios(resUsers.usuarios || []);
      const listaParams = resParams.parametros || [];
      setParametros(listaParams);
      const mapa = {};
      listaParams.forEach((p) => {
        mapa[p.clave] = p.valor;
      });
      setValoresParam(mapa);
    } catch (err) {
      setError(err?.mensaje || 'No se pudo cargar la información administrativa.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatosAdmin();
  }, [cargarDatosAdmin]);

  const manejarCambiarRol = async (usuarioId, nuevoRol) => {
    setError('');
    setMensaje('');
    try {
      await apiFetch(`/admin/usuarios/${usuarioId}/rol`, {
        method: 'PATCH',
        body: { rol: nuevoRol },
      });
      setMensaje('Rol actualizado correctamente. Las sesiones previas de esa cuenta fueron invalidadas.');
      await cargarDatosAdmin();
    } catch (err) {
      setError(err?.mensaje || 'No se pudo actualizar el rol del usuario.');
    }
  };

  const manejarGuardarParametro = async (clave) => {
    setError('');
    setMensaje('');
    try {
      await apiFetch('/admin/parametros', {
        method: 'PUT',
        body: { clave, valor: valoresParam[clave] },
      });
      setMensaje(`Parámetro «${etiquetaParametro(clave)}» actualizado correctamente.`);
      await cargarDatosAdmin();
    } catch (err) {
      setError(err?.mensaje || 'No se pudo actualizar el parámetro.');
    }
  };

  const manejarSincronizarBccr = async () => {
    setError('');
    setMensaje('');
    setProcesando(true);
    try {
      const res = await apiFetch('/admin/bccr/sincronizar', { method: 'POST', body: {} });
      setResultadoBccr(res);
      setMensaje('Tipo de cambio sincronizado correctamente.');
    } catch (err) {
      setError(err?.mensaje || 'No fue posible consultar el tipo de cambio del BCCR.');
    } finally {
      setProcesando(false);
    }
  };

  const manejarGenerarReporte = async () => {
    setError('');
    setMensaje('');
    setProcesando(true);
    try {
      const res = await apiFetch('/admin/reporte-ejecutivo', { method: 'POST', body: {} });
      setReporteEjecutivo(res);
    } catch (err) {
      setError(err?.mensaje || 'No se pudo generar el reporte ejecutivo.');
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="solon-container solon-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <Shield size={22} style={{ color: 'var(--gold)' }} />
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>Panel de administración</h1>
        </div>
        <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
          Gestión de cuentas y roles, parámetros operativos, sincronización cambiaria y estadísticas agregadas.
        </p>
      </div>

      <div className="tab-bar" role="tablist">
        <button type="button" className={`tab-btn ${tab === 'usuarios' ? 'active' : ''}`} onClick={() => cambiarPestana('usuarios')}>
          <Users size={15} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          Usuarios y roles
        </button>
        <button type="button" className={`tab-btn ${tab === 'parametros' ? 'active' : ''}`} onClick={() => cambiarPestana('parametros')}>
          <Settings size={15} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          Parámetros operativos
        </button>
        <button type="button" className={`tab-btn ${tab === 'bccr' ? 'active' : ''}`} onClick={() => cambiarPestana('bccr')}>
          <RefreshCw size={15} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          Sincronización BCCR
        </button>
        <button type="button" className={`tab-btn ${tab === 'reporte' ? 'active' : ''}`} onClick={() => cambiarPestana('reporte')}>
          <TrendingUp size={15} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          Reporte ejecutivo
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-info">{mensaje}</div>}

      {cargando ? (
        <p className="field-help">Cargando panel administrativo...</p>
      ) : tab === 'usuarios' ? (
        <div className="table-wrapper">
          <table className="solon-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo electrónico</th>
                <th>Rol actual</th>
                <th>Registro</th>
                <th>Cambiar rol</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.length === 0 ? (
                <tr>
                  <td colSpan={5} className="field-help">
                    No existen cuentas registradas para mostrar.
                  </td>
                </tr>
              ) : (
                usuarios.map((u) => (
                  <tr key={u.id}>
                    <td>{u.nombre}</td>
                    <td className="font-mono cell-nowrap">{u.email}</td>
                    <td className="cell-nowrap">{etiquetaRol(u.rol)}</td>
                    <td className="font-mono cell-nowrap" style={{ fontSize: '0.8rem' }}>{formatearFecha(u.created_at)}</td>
                    <td>
                      <select
                        className="select"
                        style={{ minWidth: '210px' }}
                        aria-label={`Cambiar rol de ${u.nombre}`}
                        value={u.rol}
                        onChange={(e) => manejarCambiarRol(u.id, e.target.value)}
                      >
                        {ROLES_DISPONIBLES.map((r) => (
                          <option key={r} value={r}>
                            {etiquetaRol(r)}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : tab === 'parametros' ? (
        <div className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {parametros.length === 0 ? (
            <p className="field-help" style={{ margin: 0 }}>
              No hay parámetros configurables disponibles.
            </p>
          ) : (
            parametros.map((p) => (
              <div
                key={p.clave}
                className="surface-2"
                style={{ padding: '1rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}
              >
                <div style={{ flex: '1 1 280px' }}>
                  <strong>{etiquetaParametro(p.clave)}</strong>
                  <p className="field-help" style={{ margin: '0.25rem 0 0 0' }}>{p.descripcion}</p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    className="input font-mono"
                    style={{ width: '130px' }}
                    value={valoresParam[p.clave] ?? ''}
                    onChange={(e) => setValoresParam((prev) => ({ ...prev, [p.clave]: e.target.value }))}
                  />
                  <button type="button" className="btn btn-primary" onClick={() => manejarGuardarParametro(p.clave)}>
                    Guardar
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === 'bccr' ? (
        <div className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            Ejecute una sincronización manual con el Banco Central de Costa Rica para actualizar los tipos de
            cambio de compra y venta vigentes y evaluar el umbral de alertas cambiarias.
          </p>
          <div>
            <button type="button" className="btn btn-primary" onClick={manejarSincronizarBccr} disabled={procesando}>
              <RefreshCw size={15} />
              <span>{procesando ? 'Consultando BCCR...' : 'Sincronizar tipo de cambio ahora'}</span>
            </button>
          </div>

          {resultadoBccr && (
            <div className="kpi-grid">
              <div className="surface-2" style={{ padding: '1rem' }}>
                <span className="field-help">Fecha oficial</span>
                <div className="font-mono" style={{ fontWeight: 700 }}>{resultadoBccr.fecha}</div>
              </div>
              <div className="surface-2" style={{ padding: '1rem' }}>
                <span className="field-help">Compra USD</span>
                <div className="font-mono" style={{ fontWeight: 700 }}>{formatearMoneda(resultadoBccr.compra_usd, 'CRC')}</div>
              </div>
              <div className="surface-2" style={{ padding: '1rem' }}>
                <span className="field-help">Venta USD</span>
                <div className="font-mono" style={{ fontWeight: 700 }}>{formatearMoneda(resultadoBccr.venta_usd, 'CRC')}</div>
              </div>
              <div className="surface-2" style={{ padding: '1rem' }}>
                <span className="field-help">Variación diaria</span>
                <div className="font-mono" style={{ fontWeight: 700 }}>{formatearPorcentaje(resultadoBccr.variacion_pct)}</div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            Genera un informe ejecutivo basado exclusivamente en conteos y promedios agregados sin datos personales.
          </p>
          <div>
            <button type="button" className="btn btn-primary" onClick={manejarGenerarReporte} disabled={procesando}>
              {procesando ? 'Generando reporte...' : 'Generar reporte ejecutivo agregado'}
            </button>
          </div>

          {reporteEjecutivo && (
            <div className="surface-2" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div className="kpi-grid">
                <div>
                  <span className="field-help">Usuarios totales</span>
                  <div className="font-mono" style={{ fontWeight: 700 }}>{formatearNumero(reporteEjecutivo.agregados.total_usuarios, { maxDecimales: 0 })}</div>
                </div>
                <div>
                  <span className="field-help">Análisis registrados</span>
                  <div className="font-mono" style={{ fontWeight: 700 }}>{formatearNumero(reporteEjecutivo.agregados.total_analisis, { maxDecimales: 0 })}</div>
                </div>
                <div>
                  <span className="field-help">Casos críticos mayores al 50%</span>
                  <div className="font-mono" style={{ fontWeight: 700 }}>{formatearNumero(reporteEjecutivo.agregados.analisis_criticos, { maxDecimales: 0 })}</div>
                </div>
                <div>
                  <span className="field-help">DTI promedio</span>
                  <div className="font-mono" style={{ fontWeight: 700 }}>{formatearPorcentaje(reporteEjecutivo.agregados.dti_promedio)}</div>
                </div>
              </div>
              <p style={{ margin: 0 }}>{reporteEjecutivo.reporte.resumen_ejecutivo}</p>
              <ul style={{ margin: '0 0 0 1.2rem', padding: 0, color: 'var(--mu)' }}>
                {(reporteEjecutivo.reporte.tendencias || []).map((t, i) => (
                  <li key={`tendencia-${i}-${String(t).slice(0, 24)}`}>{t}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
