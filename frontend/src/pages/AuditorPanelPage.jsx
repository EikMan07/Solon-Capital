import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ClipboardCheck } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { usePreferences } from '../hooks/usePreferences';
import BarraFiltrosAuditoria from '../components/BarraFiltrosAuditoria';
import EsqueletoAero from '../components/EsqueletoAero';
import TarjetaRecordatorioConsejo from '../components/TarjetaRecordatorioConsejo';
import TransicionPaginaAero from '../components/TransicionPaginaAero';
import {
  extraerOpcionesUnicas,
  FILTROS_BAJAS_INICIALES,
  FILTROS_BITACORA_INICIALES,
  FILTROS_CONSENTIMIENTOS_INICIALES,
  filtrarBitacoraIa,
  filtrarConsentimientos,
  filtrarSolicitudesBaja,
  hayFiltrosAuditoriaActivos,
} from '../utils/filtrosAuditoria';
import {
  obtenerEtiquetaAgenteIa,
  obtenerEtiquetaEstadoBaja,
  obtenerEtiquetaEstadoBitacora,
  obtenerEtiquetaEstadoCumplimiento,
  obtenerEtiquetaTipoConsentimiento,
  traducirResumenBitacora,
} from '../utils/etiquetasI18n';
import {
  formatearFechaHora,
  formatearNumero,
  limpiarTextoVisibleAuditoria,
} from '../utils/formatters';

export default function AuditorPanelPage() {
  const { preferencias, consejoDiarioActivo, abrirConsejoDiarioManual, t, locale, idioma } =
    usePreferences();
  const [tab, setTab] = useState('bitacora');
  const [bitacora, setBitacora] = useState([]);
  const [consentimientos, setConsentimientos] = useState([]);
  const [eliminaciones, setEliminaciones] = useState([]);
  const [filtrosBitacora, setFiltrosBitacora] = useState(FILTROS_BITACORA_INICIALES);
  const [filtrosConsentimientos, setFiltrosConsentimientos] = useState(
    FILTROS_CONSENTIMIENTOS_INICIALES
  );
  const [filtrosBajas, setFiltrosBajas] = useState(FILTROS_BAJAS_INICIALES);
  const [reporteCumplimiento, setReporteCumplimiento] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState('');

  const opcionesAgentes = useMemo(
    () =>
      extraerOpcionesUnicas(
        bitacora,
        'codigo_agente',
        (codigo) => obtenerEtiquetaAgenteIa(codigo, t),
        locale
      ),
    [bitacora, t, locale]
  );

  const bitacoraFiltrada = useMemo(
    () => filtrarBitacoraIa(bitacora, filtrosBitacora, { t }),
    [bitacora, filtrosBitacora, t]
  );

  const consentimientosFiltrados = useMemo(
    () => filtrarConsentimientos(consentimientos, filtrosConsentimientos, { t }),
    [consentimientos, filtrosConsentimientos, t]
  );

  const eliminacionesFiltradas = useMemo(
    () => filtrarSolicitudesBaja(eliminaciones, filtrosBajas, { t }),
    [eliminaciones, filtrosBajas, t]
  );

  const hayFiltrosBitacora = hayFiltrosAuditoriaActivos(filtrosBitacora);
  const hayFiltrosConsentimientos = hayFiltrosAuditoriaActivos(filtrosConsentimientos);
  const hayFiltrosBajas = hayFiltrosAuditoriaActivos(filtrosBajas);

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
      setError(err?.mensaje || t('auditoria.errorCarga'));
    } finally {
      setCargando(false);
    }
  }, [t]);

  useEffect(() => {
    cargarAuditoria();
  }, [cargarAuditoria]);

  useEffect(() => {
    setReporteCumplimiento(null);
  }, [idioma]);

  const manejarGenerarCumplimiento = async () => {
    setError('');
    setGenerando(true);
    try {
      const res = await apiFetch('/auditoria/reporte-cumplimiento', {
        method: 'POST',
        body: { idioma },
      });
      setReporteCumplimiento(res);
    } catch (err) {
      setError(err?.mensaje || t('auditoria.errorInforme'));
    } finally {
      setGenerando(false);
    }
  };

  return (
    <TransicionPaginaAero className="solon-container solon-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <ClipboardCheck size={22} style={{ color: 'var(--ac)' }} />
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>
            {t('auditoria.titulo')}
          </h1>
        </div>
        <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
          {t('auditoria.subtitulo')}
        </p>
      </div>

      <TarjetaRecordatorioConsejo
        consejo={consejoDiarioActivo}
        visible={Boolean(consejoDiarioActivo && preferencias?.mostrar_consejo_diario !== false)}
        onAbrirDetalle={abrirConsejoDiarioManual}
        t={t}
      />

      <div className="tab-bar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'bitacora'}
          className={`tab-btn ${tab === 'bitacora' ? 'active' : ''}`}
          onClick={() => cambiarPestana('bitacora')}
        >
          {t('auditoria.tabBitacora')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'consentimientos'}
          className={`tab-btn ${tab === 'consentimientos' ? 'active' : ''}`}
          onClick={() => cambiarPestana('consentimientos')}
        >
          {t('auditoria.tabConsentimientos')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'eliminaciones'}
          className={`tab-btn ${tab === 'eliminaciones' ? 'active' : ''}`}
          onClick={() => cambiarPestana('eliminaciones')}
        >
          {t('auditoria.tabBajas')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'cumplimiento'}
          className={`tab-btn ${tab === 'cumplimiento' ? 'active' : ''}`}
          onClick={() => cambiarPestana('cumplimiento')}
        >
          {t('auditoria.tabInforme')}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={cargando ? 'auditoria-cargando' : `auditoria-${tab}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {cargando ? (
            <EsqueletoAero variante="tabla" filas={5} etiqueta={t('auditoria.cargando')} />
          ) : tab === 'bitacora' ? (
        <div className="auditoria-modulo-stack">
          <BarraFiltrosAuditoria
            idPrefijo="auditoria-bitacora"
            busqueda={filtrosBitacora.busqueda}
            onBusquedaChange={(busqueda) =>
              setFiltrosBitacora((prev) => ({ ...prev, busqueda }))
            }
            placeholderBusqueda={t('auditoria.filtros.bitacoraPlaceholder')}
            selectores={[
              {
                id: 'agente',
                etiqueta: t('auditoria.filtros.agente'),
                valor: filtrosBitacora.agente,
                onChange: (agente) => setFiltrosBitacora((prev) => ({ ...prev, agente })),
                opciones: [
                  { valor: 'todos', etiqueta: t('auditoria.filtros.todos') },
                  ...opcionesAgentes,
                ],
              },
              {
                id: 'estado',
                etiqueta: t('auditoria.filtros.estado'),
                valor: filtrosBitacora.estado,
                onChange: (estado) => setFiltrosBitacora((prev) => ({ ...prev, estado })),
                opciones: [
                  { valor: 'todos', etiqueta: t('auditoria.filtros.todos') },
                  { valor: 'exito', etiqueta: t('auditoria.filtros.estadoExito') },
                  { valor: 'respaldo_activo', etiqueta: t('auditoria.filtros.estadoRespaldo') },
                  { valor: 'error_controlado', etiqueta: t('auditoria.filtros.estadoError') },
                  { valor: 'rate_limit', etiqueta: t('auditoria.filtros.estadoLimite') },
                ],
              },
            ]}
            fechaDesde={filtrosBitacora.fechaDesde}
            fechaHasta={filtrosBitacora.fechaHasta}
            onFechaDesdeChange={(fechaDesde) =>
              setFiltrosBitacora((prev) => ({ ...prev, fechaDesde }))
            }
            onFechaHastaChange={(fechaHasta) =>
              setFiltrosBitacora((prev) => ({ ...prev, fechaHasta }))
            }
            totalRegistros={bitacora.length}
            totalFiltrados={bitacoraFiltrada.length}
            hayFiltrosActivos={hayFiltrosBitacora}
            onLimpiar={() => setFiltrosBitacora(FILTROS_BITACORA_INICIALES)}
          />

          <div className="table-wrapper">
            <table className="solon-table">
              <thead>
                <tr>
                  <th>{t('auditoria.bitacora.colAsistente')}</th>
                  <th>{t('auditoria.bitacora.colModelo')}</th>
                  <th>{t('auditoria.bitacora.colEstado')}</th>
                  <th>{t('auditoria.bitacora.colLatencia')}</th>
                  <th>{t('auditoria.bitacora.colResumen')}</th>
                  <th>{t('auditoria.bitacora.colFecha')}</th>
                </tr>
              </thead>
              <tbody>
                {bitacora.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="field-help">
                      {t('auditoria.bitacora.vacio')}
                    </td>
                  </tr>
                ) : bitacoraFiltrada.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <div className="auditoria-filtro-vacio">
                        <p style={{ margin: 0 }}>{t('auditoria.filtros.sinResultados')}</p>
                        <button
                          type="button"
                          className="btn auditoria-btn-limpiar"
                          onClick={() => setFiltrosBitacora(FILTROS_BITACORA_INICIALES)}
                        >
                          {t('auditoria.filtros.limpiar')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  bitacoraFiltrada.map((b) => (
                    <tr key={b.id}>
                      <td style={{ fontWeight: 600 }}>{obtenerEtiquetaAgenteIa(b.codigo_agente, t)}</td>
                      <td className="font-mono cell-nowrap" style={{ fontSize: '0.8rem' }}>{b.modelo_groq}</td>
                      <td className="cell-nowrap"><span className="badge">{obtenerEtiquetaEstadoBitacora(b.estado, t)}</span></td>
                      <td className="font-mono cell-nowrap">{formatearNumero(b.latencia_ms, { maxDecimales: 0 })} ms</td>
                      <td>{traducirResumenBitacora(b.resumen_sin_pii, t)}</td>
                      <td className="font-mono col-fecha-hora">{formatearFechaHora(b.created_at, locale)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'consentimientos' ? (
        <div className="auditoria-modulo-stack">
          <BarraFiltrosAuditoria
            idPrefijo="auditoria-consentimientos"
            busqueda={filtrosConsentimientos.busqueda}
            onBusquedaChange={(busqueda) =>
              setFiltrosConsentimientos((prev) => ({ ...prev, busqueda }))
            }
            placeholderBusqueda={t('auditoria.filtros.consentimientosPlaceholder')}
            selectores={[
              {
                id: 'tipo',
                etiqueta: t('auditoria.filtros.tipo'),
                valor: filtrosConsentimientos.tipo,
                onChange: (tipo) => setFiltrosConsentimientos((prev) => ({ ...prev, tipo })),
                opciones: [
                  { valor: 'todos', etiqueta: t('auditoria.filtros.todos') },
                  { valor: 'terminos_privacidad', etiqueta: t('auditoria.filtros.tipoTerminos') },
                  { valor: 'acompanamiento_asesor', etiqueta: t('auditoria.filtros.tipoAsesor') },
                ],
              },
              {
                id: 'otorgado',
                etiqueta: t('auditoria.filtros.otorgado'),
                valor: filtrosConsentimientos.otorgado,
                onChange: (otorgado) =>
                  setFiltrosConsentimientos((prev) => ({ ...prev, otorgado })),
                opciones: [
                  { valor: 'todos', etiqueta: t('auditoria.filtros.todos') },
                  { valor: 'si', etiqueta: t('auditoria.filtros.otorgadoSi') },
                  { valor: 'no', etiqueta: t('auditoria.filtros.otorgadoNo') },
                ],
              },
              {
                id: 'estado',
                etiqueta: t('auditoria.filtros.estado'),
                valor: filtrosConsentimientos.estado,
                onChange: (estado) =>
                  setFiltrosConsentimientos((prev) => ({ ...prev, estado })),
                opciones: [
                  { valor: 'todos', etiqueta: t('auditoria.filtros.todos') },
                  { valor: 'vigente', etiqueta: t('auditoria.filtros.estadoVigente') },
                  { valor: 'revocado', etiqueta: t('auditoria.filtros.estadoRevocado') },
                  { valor: 'anonimizado', etiqueta: t('auditoria.filtros.estadoAnonimizado') },
                ],
              },
            ]}
            fechaDesde={filtrosConsentimientos.fechaDesde}
            fechaHasta={filtrosConsentimientos.fechaHasta}
            onFechaDesdeChange={(fechaDesde) =>
              setFiltrosConsentimientos((prev) => ({ ...prev, fechaDesde }))
            }
            onFechaHastaChange={(fechaHasta) =>
              setFiltrosConsentimientos((prev) => ({ ...prev, fechaHasta }))
            }
            totalRegistros={consentimientos.length}
            totalFiltrados={consentimientosFiltrados.length}
            hayFiltrosActivos={hayFiltrosConsentimientos}
            onLimpiar={() => setFiltrosConsentimientos(FILTROS_CONSENTIMIENTOS_INICIALES)}
          />

          <div className="table-wrapper">
            <table className="solon-table">
              <thead>
                <tr>
                  <th>{t('auditoria.consentimientos.colTipo')}</th>
                  <th>{t('auditoria.consentimientos.colVersion')}</th>
                  <th>{t('auditoria.consentimientos.colOtorgado')}</th>
                  <th>{t('auditoria.consentimientos.colFecha')}</th>
                  <th>{t('auditoria.consentimientos.colEstado')}</th>
                  <th>{t('auditoria.consentimientos.colIdentificador')}</th>
                </tr>
              </thead>
              <tbody>
                {consentimientos.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="field-help">
                      {t('auditoria.consentimientos.vacio')}
                    </td>
                  </tr>
                ) : consentimientosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <div className="auditoria-filtro-vacio">
                        <p style={{ margin: 0 }}>{t('auditoria.filtros.sinResultados')}</p>
                        <button
                          type="button"
                          className="btn auditoria-btn-limpiar"
                          onClick={() => setFiltrosConsentimientos(FILTROS_CONSENTIMIENTOS_INICIALES)}
                        >
                          {t('auditoria.filtros.limpiar')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  consentimientosFiltrados.map((c) => {
                    const estadoConsentimiento = c.hash_usuario_anonimo
                      ? t('auditoria.consentimientos.estadoAnonimizado')
                      : c.revocado_en
                        ? formatearFechaHora(c.revocado_en, locale)
                        : t('auditoria.consentimientos.estadoVigente');

                    return (
                      <tr key={c.id}>
                        <td style={{ fontWeight: 600 }}>{obtenerEtiquetaTipoConsentimiento(c.tipo, t)}</td>
                        <td className="font-mono cell-nowrap">{c.version_documento}</td>
                        <td className="cell-nowrap">
                          {c.otorgado ? t('auditoria.filtros.otorgadoSi') : t('auditoria.filtros.otorgadoNo')}
                        </td>
                        <td className="font-mono col-fecha-hora">{formatearFechaHora(c.otorgado_en, locale)}</td>
                        <td className="cell-nowrap">{estadoConsentimiento}</td>
                        <td className="font-mono cell-nowrap" style={{ fontSize: '0.76rem' }}>
                          {c.hash_usuario_anonimo
                            ? `${c.hash_usuario_anonimo.slice(0, 12)}…`
                            : t('auditoria.consentimientos.cuentaActiva')}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'eliminaciones' ? (
        <div className="auditoria-modulo-stack">
          <BarraFiltrosAuditoria
            idPrefijo="auditoria-bajas"
            busqueda={filtrosBajas.busqueda}
            onBusquedaChange={(busqueda) => setFiltrosBajas((prev) => ({ ...prev, busqueda }))}
            placeholderBusqueda={t('auditoria.filtros.bajasPlaceholder')}
            selectores={[
              {
                id: 'estado',
                etiqueta: t('auditoria.filtros.estado'),
                valor: filtrosBajas.estado,
                onChange: (estado) => setFiltrosBajas((prev) => ({ ...prev, estado })),
                opciones: [
                  { valor: 'todos', etiqueta: t('auditoria.filtros.todas') },
                  { valor: 'completada', etiqueta: t('auditoria.filtros.estadoCompletada') },
                  {
                    valor: 'completada_sin_correo',
                    etiqueta: t('auditoria.filtros.estadoCompletadaSinCorreo'),
                  },
                  { valor: 'pendiente', etiqueta: t('auditoria.filtros.estadoPendiente') },
                ],
              },
              {
                id: 'notificacion',
                etiqueta: t('auditoria.filtros.notificacion'),
                valor: filtrosBajas.notificacion,
                onChange: (notificacion) =>
                  setFiltrosBajas((prev) => ({ ...prev, notificacion })),
                opciones: [
                  { valor: 'todos', etiqueta: t('auditoria.filtros.todas') },
                  { valor: 'confirmada', etiqueta: t('auditoria.filtros.notificacionConfirmada') },
                  { valor: 'pendiente', etiqueta: t('auditoria.filtros.notificacionPendiente') },
                ],
              },
            ]}
            fechaDesde={filtrosBajas.fechaDesde}
            fechaHasta={filtrosBajas.fechaHasta}
            onFechaDesdeChange={(fechaDesde) =>
              setFiltrosBajas((prev) => ({ ...prev, fechaDesde }))
            }
            onFechaHastaChange={(fechaHasta) =>
              setFiltrosBajas((prev) => ({ ...prev, fechaHasta }))
            }
            totalRegistros={eliminaciones.length}
            totalFiltrados={eliminacionesFiltradas.length}
            hayFiltrosActivos={hayFiltrosBajas}
            onLimpiar={() => setFiltrosBajas(FILTROS_BAJAS_INICIALES)}
          />

          <div className="table-wrapper">
            <table className="solon-table">
              <thead>
                <tr>
                  <th>{t('auditoria.bajas.colSolicitud')}</th>
                  <th>{t('auditoria.bajas.colIdentificador')}</th>
                  <th>{t('auditoria.bajas.colEstado')}</th>
                  <th>{t('auditoria.bajas.colNotificacion')}</th>
                  <th>{t('auditoria.bajas.colFecha')}</th>
                </tr>
              </thead>
              <tbody>
                {eliminaciones.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="field-help">
                      {t('auditoria.bajas.vacio')}
                    </td>
                  </tr>
                ) : eliminacionesFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      <div className="auditoria-filtro-vacio">
                        <p style={{ margin: 0 }}>{t('auditoria.filtros.sinResultados')}</p>
                        <button
                          type="button"
                          className="btn auditoria-btn-limpiar"
                          onClick={() => setFiltrosBajas(FILTROS_BAJAS_INICIALES)}
                        >
                          {t('auditoria.filtros.limpiar')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  eliminacionesFiltradas.map((e) => (
                    <tr key={e.id}>
                      <td className="font-mono cell-nowrap">#{e.id}</td>
                      <td className="font-mono cell-nowrap" style={{ fontSize: '0.78rem' }}>
                        {e.hash_usuario_anonimo
                          ? `${e.hash_usuario_anonimo.slice(0, 16)}…`
                          : t('auditoria.bajas.anonimizado')}
                      </td>
                      <td className="cell-nowrap"><span className="badge">{obtenerEtiquetaEstadoBaja(e.estado, t)}</span></td>
                      <td className="cell-nowrap">
                        {e.webhook_n8n_enviado
                          ? t('auditoria.filtros.notificacionConfirmada')
                          : t('auditoria.filtros.notificacionPendiente')}
                      </td>
                      <td className="font-mono col-fecha-hora">{formatearFechaHora(e.ejecutada_en, locale)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            {t('auditoria.informe.descripcion')}
          </p>
          <div>
            <button type="button" className="btn btn-primary" onClick={manejarGenerarCumplimiento} disabled={generando}>
              {generando ? t('auditoria.informe.generando') : t('auditoria.informe.generar')}
            </button>
          </div>

          {reporteCumplimiento && (
            <div className="surface-2" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <span className="badge">
                {t('auditoria.informe.estadoGeneral')} {obtenerEtiquetaEstadoCumplimiento(reporteCumplimiento.reporte.estado_general, t)}
              </span>
              <div>
                <h2 style={{ margin: '0 0 0.4rem 0', fontSize: '1rem' }}>{t('auditoria.informe.hallazgos')}</h2>
                <ul style={{ margin: '0 0 0 1.2rem', padding: 0 }}>
                  {(reporteCumplimiento.reporte.hallazgos || []).map((h, i) => (
                    <li key={`hallazgo-${i}-${String(h).slice(0, 24)}`}>
                      {idioma === 'es' ? limpiarTextoVisibleAuditoria(h) : h}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 style={{ margin: '0 0 0.4rem 0', fontSize: '1rem' }}>{t('auditoria.informe.recomendaciones')}</h2>
                <ul style={{ margin: '0 0 0 1.2rem', padding: 0, color: 'var(--mu)' }}>
                  {(reporteCumplimiento.reporte.recomendaciones_gobernanza || []).map((r, i) => (
                    <li key={`rec-${i}-${String(r).slice(0, 24)}`}>
                      {idioma === 'es' ? limpiarTextoVisibleAuditoria(r) : r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </TransicionPaginaAero>
  );
}
