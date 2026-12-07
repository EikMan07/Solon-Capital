import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, Settings, Shield, TrendingUp, Users } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { usePreferences } from '../hooks/usePreferences';
import EsqueletoAero from '../components/EsqueletoAero';
import TarjetaRecordatorioConsejo from '../components/TarjetaRecordatorioConsejo';
import TransicionPaginaAero from '../components/TransicionPaginaAero';
import { obtenerEtiquetaParametro, obtenerEtiquetaRol } from '../utils/etiquetasI18n';
import {
  formatearFecha,
  formatearMoneda,
  formatearNumero,
  formatearPorcentaje,
} from '../utils/formatters';

const ROLES_DISPONIBLES = ['deudor', 'asesor_financiero', 'administrador', 'auditor_gobernanza'];

export default function AdminPanelPage() {
  const { preferencias, consejoDiarioActivo, abrirConsejoDiarioManual, t, locale } = usePreferences();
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
      setError(err?.mensaje || t('admin.errorCarga'));
    } finally {
      setCargando(false);
    }
  }, [t]);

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
      setMensaje(t('admin.usuarios.rolActualizado'));
      await cargarDatosAdmin();
    } catch (err) {
      setError(err?.mensaje || t('admin.usuarios.errorRol'));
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
      setMensaje(
        t('admin.parametros.actualizado').replace('{nombre}', obtenerEtiquetaParametro(clave, t))
      );
      await cargarDatosAdmin();
    } catch (err) {
      setError(err?.mensaje || t('admin.parametros.error'));
    }
  };

  const manejarSincronizarBccr = async () => {
    setError('');
    setMensaje('');
    setProcesando(true);
    try {
      const res = await apiFetch('/admin/bccr/sincronizar', { method: 'POST', body: {} });
      setResultadoBccr(res);
      setMensaje(t('admin.bccr.exito'));
    } catch (err) {
      setError(err?.mensaje || t('admin.bccr.error'));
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
      setError(err?.mensaje || t('admin.reporte.error'));
    } finally {
      setProcesando(false);
    }
  };

  return (
    <TransicionPaginaAero className="solon-container solon-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <Shield size={22} style={{ color: 'var(--gold)' }} />
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>{t('admin.titulo')}</h1>
        </div>
        <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
          {t('admin.subtitulo')}
        </p>
      </div>

      <TarjetaRecordatorioConsejo
        consejo={consejoDiarioActivo}
        visible={Boolean(consejoDiarioActivo && preferencias?.mostrar_consejo_diario !== false)}
        onAbrirDetalle={abrirConsejoDiarioManual}
        t={t}
      />

      <div className="tab-bar" role="tablist">
        <button type="button" className={`tab-btn ${tab === 'usuarios' ? 'active' : ''}`} onClick={() => cambiarPestana('usuarios')}>
          <Users size={15} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          {t('admin.tabUsuarios')}
        </button>
        <button type="button" className={`tab-btn ${tab === 'parametros' ? 'active' : ''}`} onClick={() => cambiarPestana('parametros')}>
          <Settings size={15} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          {t('admin.tabParametros')}
        </button>
        <button type="button" className={`tab-btn ${tab === 'bccr' ? 'active' : ''}`} onClick={() => cambiarPestana('bccr')}>
          <RefreshCw size={15} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          {t('admin.tabBccr')}
        </button>
        <button type="button" className={`tab-btn ${tab === 'reporte' ? 'active' : ''}`} onClick={() => cambiarPestana('reporte')}>
          <TrendingUp size={15} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          {t('admin.tabReporte')}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-info">{mensaje}</div>}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={cargando ? 'admin-cargando' : `admin-${tab}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {cargando ? (
            <EsqueletoAero variante="panel" etiqueta={t('admin.cargando')} />
          ) : tab === 'usuarios' ? (
        <div className="table-wrapper">
          <table className="solon-table">
            <thead>
              <tr>
                <th>{t('admin.usuarios.colNombre')}</th>
                <th>{t('admin.usuarios.colCorreo')}</th>
                <th>{t('admin.usuarios.colRolActual')}</th>
                <th>{t('admin.usuarios.colRegistro')}</th>
                <th>{t('admin.usuarios.colCambiarRol')}</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.length === 0 ? (
                <tr>
                  <td colSpan={5} className="field-help">
                    {t('admin.usuarios.vacio')}
                  </td>
                </tr>
              ) : (
                usuarios.map((u) => (
                  <tr key={u.id}>
                    <td>{u.nombre}</td>
                    <td className="font-mono cell-nowrap">{u.email}</td>
                    <td className="cell-nowrap">{obtenerEtiquetaRol(u.rol, t)}</td>
                    <td className="font-mono cell-nowrap" style={{ fontSize: '0.8rem' }}>{formatearFecha(u.created_at, locale)}</td>
                    <td>
                      <select
                        className="select"
                        style={{ minWidth: '210px' }}
                        aria-label={t('admin.usuarios.cambiarRolAria').replace('{nombre}', u.nombre)}
                        value={u.rol}
                        onChange={(e) => manejarCambiarRol(u.id, e.target.value)}
                      >
                        {ROLES_DISPONIBLES.map((r) => (
                          <option key={r} value={r}>
                            {obtenerEtiquetaRol(r, t)}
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
              {t('admin.parametros.vacio')}
            </p>
          ) : (
            parametros.map((p) => (
              <div
                key={p.clave}
                className="surface-2"
                style={{ padding: '1rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}
              >
                <div style={{ flex: '1 1 280px' }}>
                  <strong>{obtenerEtiquetaParametro(p.clave, t)}</strong>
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
                    {t('admin.parametros.guardar')}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === 'bccr' ? (
        <div className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            {t('admin.bccr.descripcion')}
          </p>
          <div>
            <button type="button" className="btn btn-primary" onClick={manejarSincronizarBccr} disabled={procesando}>
              <RefreshCw size={15} />
              <span>{procesando ? t('admin.bccr.sincronizando') : t('admin.bccr.btnSincronizar')}</span>
            </button>
          </div>

          {resultadoBccr && (
            <div className="kpi-grid">
              <div className="surface-2" style={{ padding: '1rem' }}>
                <span className="field-help">{t('admin.bccr.fechaOficial')}</span>
                <div className="font-mono" style={{ fontWeight: 700 }}>{resultadoBccr.fecha}</div>
              </div>
              <div className="surface-2" style={{ padding: '1rem' }}>
                <span className="field-help">{t('admin.bccr.compraUsd')}</span>
                <div className="font-mono" style={{ fontWeight: 700 }}>{formatearMoneda(resultadoBccr.compra_usd, 'CRC')}</div>
              </div>
              <div className="surface-2" style={{ padding: '1rem' }}>
                <span className="field-help">{t('admin.bccr.ventaUsd')}</span>
                <div className="font-mono" style={{ fontWeight: 700 }}>{formatearMoneda(resultadoBccr.venta_usd, 'CRC')}</div>
              </div>
              <div className="surface-2" style={{ padding: '1rem' }}>
                <span className="field-help">{t('admin.bccr.variacionDiaria')}</span>
                <div className="font-mono" style={{ fontWeight: 700 }}>{formatearPorcentaje(resultadoBccr.variacion_pct)}</div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            {t('admin.reporte.descripcion')}
          </p>
          <div>
            <button type="button" className="btn btn-primary" onClick={manejarGenerarReporte} disabled={procesando}>
              {procesando ? t('admin.reporte.generando') : t('admin.reporte.btnGenerar')}
            </button>
          </div>

          {reporteEjecutivo && (
            <div className="surface-2" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div className="kpi-grid">
                <div>
                  <span className="field-help">{t('admin.reporte.usuariosTotales')}</span>
                  <div className="font-mono" style={{ fontWeight: 700 }}>{formatearNumero(reporteEjecutivo.agregados.total_usuarios, { maxDecimales: 0 })}</div>
                </div>
                <div>
                  <span className="field-help">{t('admin.reporte.analisisRegistrados')}</span>
                  <div className="font-mono" style={{ fontWeight: 700 }}>{formatearNumero(reporteEjecutivo.agregados.total_analisis, { maxDecimales: 0 })}</div>
                </div>
                <div>
                  <span className="field-help">{t('admin.reporte.casosCriticos')}</span>
                  <div className="font-mono" style={{ fontWeight: 700 }}>{formatearNumero(reporteEjecutivo.agregados.analisis_criticos, { maxDecimales: 0 })}</div>
                </div>
                <div>
                  <span className="field-help">{t('admin.reporte.endeudamientoPromedio')}</span>
                  <div className="font-mono" style={{ fontWeight: 700 }}>{formatearPorcentaje(reporteEjecutivo.agregados.dti_promedio)}</div>
                </div>
              </div>
              <p style={{ margin: 0 }}>{reporteEjecutivo.reporte.resumen_ejecutivo}</p>
              <ul style={{ margin: '0 0 0 1.2rem', padding: 0, color: 'var(--mu)' }}>
                {(reporteEjecutivo.reporte.tendencias || []).map((tItem, i) => (
                  <li key={`tendencia-${i}-${String(tItem).slice(0, 24)}`}>{tItem}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </TransicionPaginaAero>
  );
}
