import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookOpen, FileText, Pencil, ScanLine, ShieldAlert, Trash2, UserCheck } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { eliminarAnalisisCuenta, listarAnalisisCuenta } from '../services/analisisService';
import { listarDeudas, obtenerPerfil } from '../services/cuentaService';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../hooks/usePreferences';
import DtiBadge from '../components/DtiBadge';
import CountUpNumero from '../components/CountUpNumero';
import EsqueletoAero from '../components/EsqueletoAero';
import ModalConfirmacionEliminarAnalisis from '../components/ModalConfirmacionEliminarAnalisis';
import TarjetaRecordatorioConsejo from '../components/TarjetaRecordatorioConsejo';
import TransicionPaginaAero from '../components/TransicionPaginaAero';
import {
  emitirEstadoBoveda,
  mapearContextoANivelBoveda,
  mapearDtiANivelBoveda,
} from '../utils/estadoBoveda';
import { obtenerEtiquetaEstadoAsesoria } from '../utils/etiquetasI18n';
import {
  formatearFecha,
  formatearMoneda,
  formatearPorcentaje,
  normalizarMoneda,
  tieneValorNumerico,
} from '../utils/formatters';

function obtenerPrimerNombre(nombreCompleto) {
  const limpio = String(nombreCompleto || '').trim();
  if (!limpio) return '';
  return limpio.split(/\s+/)[0];
}

function colorTramoSvg(tramo) {
  if (tramo === 'saludable') return 'var(--dti-saludable)';
  if (tramo === 'precaucion') return 'var(--dti-precaucion)';
  if (tramo === 'riesgo_alto') return 'var(--dti-riesgo-alto)';
  if (tramo === 'sobreendeudamiento_critico') return 'var(--dti-critico)';
  return 'var(--ac)';
}

export default function DeudorDashboardPage() {
  const { usuario } = useAuth();
  const {
    preferencias,
    consejoDiario,
    consejoDiarioActivo,
    abrirConsejoDiarioManual,
    recargarPreferencias,
    t,
    locale,
  } = usePreferences();
  const navigate = useNavigate();
  const prefersReducedSystem = useReducedMotion();
  const [perfil, setPerfil] = useState(null);
  const [deudas, setDeudas] = useState([]);
  const [analisisLista, setAnalisisLista] = useState([]);
  const [casosAsesoria, setCasosAsesoria] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [analisisAEliminar, setAnalisisAEliminar] = useState(null);
  const [eliminandoAnalisis, setEliminandoAnalisis] = useState(false);
  const [exitoEliminacionAnalisis, setExitoEliminacionAnalisis] = useState(null);
  const [errorHistorial, setErrorHistorial] = useState('');
  const eliminacionEnCursoRef = useRef(false);

  const movimientoReducido =
    preferencias?.animaciones_interfaz === false || Boolean(prefersReducedSystem);

  const cargarResumen = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [resPerfil, resDeudas, resAnalisis, resCasos] = await Promise.all([
        obtenerPerfil(),
        listarDeudas(),
        listarAnalisisCuenta(),
        apiFetch('/asesoria/casos'),
      ]);
      setPerfil(resPerfil.perfil);
      setDeudas(resDeudas.deudas || []);
      setAnalisisLista(resAnalisis.analisis || []);
      setCasosAsesoria(resCasos.casos || []);
      recargarPreferencias?.().catch(() => {});
    } catch (err) {
      setError(err?.mensaje || t('panel.errorCarga'));
    } finally {
      setCargando(false);
    }
  }, [t, recargarPreferencias]);

  useEffect(() => {
    cargarResumen();
  }, [cargarResumen]);

  const manejarRevocar = async (casoId) => {
    setMensaje('');
    setError('');
    try {
      await apiFetch(`/asesoria/casos/${casoId}/revocar`, { method: 'POST', body: {} });
      setMensaje(t('panel.exitoRevocar'));
      await cargarResumen();
    } catch (err) {
      setError(err?.mensaje || t('panel.errorRevocar'));
    }
  };

  const manejarConfirmarEliminarAnalisis = async () => {
    if (!analisisAEliminar || eliminacionEnCursoRef.current) {
      return;
    }

    const objetivo = analisisAEliminar;
    eliminacionEnCursoRef.current = true;
    setEliminandoAnalisis(true);
    setErrorHistorial('');

    try {
      await eliminarAnalisisCuenta(objetivo.id);
      setAnalisisLista((prev) => prev.filter((item) => item.id !== objetivo.id));
      setAnalisisAEliminar(null);
      recargarPreferencias?.().catch(() => {});
      setExitoEliminacionAnalisis({
        idEvento: `${objetivo.id}-${Date.now()}`,
        nombreProducto: objetivo.nombre_producto,
        costoTotalReal: objetivo.costo_total_real,
        moneda: objetivo.moneda,
      });
    } catch (err) {
      setAnalisisAEliminar(null);
      setErrorHistorial(err?.mensaje || t('panel.errorEliminarAnalisis'));
    } finally {
      eliminacionEnCursoRef.current = false;
      setEliminandoAnalisis(false);
    }
  };

  const monedaPrincipal = normalizarMoneda(perfil?.moneda_preferida || usuario?.moneda_preferida || 'CRC');
  const otraMoneda = monedaPrincipal === 'USD' ? 'CRC' : 'USD';

  const deudasVigentes = useMemo(
    () =>
      deudas
        .filter((d) => Boolean(d) && d.activa === true && d.archivada !== true)
        .map((d) => ({ ...d, moneda: normalizarMoneda(d.moneda, monedaPrincipal) })),
    [deudas, monedaPrincipal]
  );

  const deudasArchivadasCount = useMemo(
    () => deudas.filter((d) => Boolean(d) && d.archivada === true).length,
    [deudas]
  );

  const saldoPendienteBase = useMemo(
    () =>
      deudasVigentes.reduce((acc, d) => {
        if (d.moneda === monedaPrincipal && tieneValorNumerico(d.saldo_pendiente) && Number(d.saldo_pendiente) > 0) {
          return acc + Number(d.saldo_pendiente);
        }
        return acc;
      }, 0),
    [deudasVigentes, monedaPrincipal]
  );

  const totalCuotasPrincipal = useMemo(
    () =>
      deudasVigentes.reduce((acc, d) => {
        if (d.moneda === monedaPrincipal && tieneValorNumerico(d.cuota_mensual) && Number(d.cuota_mensual) > 0) {
          return acc + Number(d.cuota_mensual);
        }
        return acc;
      }, 0),
    [deudasVigentes, monedaPrincipal]
  );

  const totalCuotasOtraMoneda = useMemo(
    () =>
      deudasVigentes.reduce((acc, d) => {
        if (d.moneda === otraMoneda && tieneValorNumerico(d.cuota_mensual) && Number(d.cuota_mensual) > 0) {
          return acc + Number(d.cuota_mensual);
        }
        return acc;
      }, 0),
    [deudasVigentes, otraMoneda]
  );

  const soloOtraMoneda = totalCuotasPrincipal === 0 && totalCuotasOtraMoneda > 0;
  const ambasMonedas = totalCuotasPrincipal > 0 && totalCuotasOtraMoneda > 0;
  const soloMonedaPrincipal = totalCuotasPrincipal > 0 && totalCuotasOtraMoneda === 0;

  const deudasPreview = useMemo(() => deudasVigentes.slice(0, 2), [deudasVigentes]);
  const deudasRestantesCount = Math.max(0, deudasVigentes.length - 2);

  const gastosFijosKpi = useMemo(
    () =>
      tieneValorNumerico(perfil?.gastos_fijos_mensuales) && Number(perfil.gastos_fijos_mensuales) >= 0
        ? Number(perfil.gastos_fijos_mensuales)
        : 0,
    [perfil]
  );

  const distribucionMensual = useMemo(() => {
    const tieneIngreso = tieneValorNumerico(perfil?.ingreso_neto_mensual) && Number(perfil.ingreso_neto_mensual) > 0;
    if (!tieneIngreso) {
      return null;
    }

    const ingreso = Number(perfil.ingreso_neto_mensual);
    const gastos =
      tieneValorNumerico(perfil?.gastos_fijos_mensuales) && Number(perfil.gastos_fijos_mensuales) >= 0
        ? Number(perfil.gastos_fijos_mensuales)
        : 0;

    const hayDeudasOtraMoneda =
      totalCuotasOtraMoneda > 0 || deudasVigentes.some((d) => d.moneda === otraMoneda);

    const excedenteReal = ingreso - gastos - totalCuotasPrincipal;
    const excedenteGrafico = Math.max(0, excedenteReal);
    const baseGrafico = Math.max(ingreso, gastos + totalCuotasPrincipal, 1);

    return {
      ingreso,
      gastos,
      cuotasMismaMoneda: totalCuotasPrincipal,
      excedente: excedenteReal,
      excedenteGrafico,
      hayDeudasOtraMoneda,
      pctGastos: Math.min(100, Math.max(0, (gastos / baseGrafico) * 100)),
      pctCuotas: Math.min(100, Math.max(0, (totalCuotasPrincipal / baseGrafico) * 100)),
      pctExcedente: Math.min(100, Math.max(0, (excedenteGrafico / baseGrafico) * 100)),
    };
  }, [perfil, deudasVigentes, otraMoneda, totalCuotasPrincipal, totalCuotasOtraMoneda]);

  const variantesContenedor = useMemo(
    () => ({
      oculto: {},
      visible: {
        transition: {
          staggerChildren: movimientoReducido ? 0 : 0.06,
        },
      },
    }),
    [movimientoReducido]
  );

  const variantesKpiGrid = useMemo(
    () => ({
      oculto: {},
      visible: {
        transition: {
          staggerChildren: movimientoReducido ? 0 : 0.06,
        },
      },
    }),
    [movimientoReducido]
  );

  const variantesBloque = useMemo(
    () => ({
      oculto: { opacity: 0, y: 12 },
      visible: {
        opacity: 1,
        y: 0,
        transition: {
          duration: movimientoReducido ? 0 : 0.28,
          ease: [0.16, 1, 0.3, 1],
        },
      },
    }),
    [movimientoReducido]
  );

  const ultimoAnalisis = analisisLista[0] || null;
  const primerNombre = obtenerPrimerNombre(perfil?.nombre || usuario?.nombre);

  useEffect(() => {
    if (cargando) return;
    const dtiUltimo =
      ultimoAnalisis && tieneValorNumerico(ultimoAnalisis.dti_porcentaje)
        ? Number(ultimoAnalisis.dti_porcentaje)
        : null;
    const dtiDeudas =
      distribucionMensual && distribucionMensual.ingreso > 0
        ? Number(((distribucionMensual.cuotasMismaMoneda / distribucionMensual.ingreso) * 100).toFixed(2))
        : null;

    if (dtiUltimo !== null || dtiDeudas !== null) {
      const dtiEfectivo = Math.max(
        dtiUltimo !== null ? dtiUltimo : 0,
        dtiDeudas !== null ? dtiDeudas : 0
      );
      const excedenteEfectivo = ultimoAnalisis?.deficit_flujo
        ? -1
        : distribucionMensual
          ? distribucionMensual.excedente
          : ultimoAnalisis && tieneValorNumerico(ultimoAnalisis.excedente_libre_residual)
            ? Number(ultimoAnalisis.excedente_libre_residual)
            : null;

      emitirEstadoBoveda({
        mode: 'app',
        temporal: true,
        nivel: mapearDtiANivelBoveda(dtiEfectivo, excedenteEfectivo),
        vaultLocked: false,
      });
      return;
    }

    emitirEstadoBoveda({
      mode: 'app',
      temporal: true,
      nivel: mapearContextoANivelBoveda(consejoDiario?.estado_contexto),
      vaultLocked: false,
    });
  }, [cargando, ultimoAnalisis, distribucionMensual, consejoDiario?.estado_contexto]);

  useEffect(() => {
    return () => {
      emitirEstadoBoveda({ mode: 'app', restaurarBase: true, vaultLocked: false });
    };
  }, []);

  // Parámetros del mini-arco SVG para el último DTI
  const radioMini = 22;
  const circMini = Math.PI * radioMini;
  const pctDtiUltimo =
    ultimoAnalisis && tieneValorNumerico(ultimoAnalisis.dti_porcentaje)
      ? Math.min(100, Math.max(0, Number(ultimoAnalisis.dti_porcentaje)))
      : 0;
  const dashMini = (pctDtiUltimo / 100) * circMini;
  const offsetMiniFinal = Number((circMini - dashMini).toFixed(2));

  // Parámetros de la Dona SVG de distribución
  const radioDona = 44;
  const circDona = 2 * Math.PI * radioDona;

  const segmentosDona = useMemo(() => {
    if (!distribucionMensual) {
      return [];
    }
    const lenGastos = (distribucionMensual.pctGastos / 100) * circDona;
    const lenCuotas = (distribucionMensual.pctCuotas / 100) * circDona;
    const lenExcedente = (distribucionMensual.pctExcedente / 100) * circDona;

    const angGastos = -90;
    const angCuotas = -90 + (distribucionMensual.pctGastos / 100) * 360;
    const angExcedente = -90 + ((distribucionMensual.pctGastos + distribucionMensual.pctCuotas) / 100) * 360;

    return [
      { id: 'gastos', len: lenGastos, angulo: angGastos, color: 'var(--gold)' },
      { id: 'cuotas', len: lenCuotas, angulo: angCuotas, color: 'var(--dti-riesgo-alto)' },
      { id: 'excedente', len: lenExcedente, angulo: angExcedente, color: 'var(--ac)' },
    ].filter((seg) => seg.len > 0.01);
  }, [distribucionMensual, circDona]);

  const etiquetaCuotasPrincipal =
    monedaPrincipal === 'USD' ? t('panel.cuotasVigentesDolares') : t('panel.cuotasVigentesColones');
  const etiquetaCuotasOtraMoneda =
    otraMoneda === 'USD' ? t('panel.cuotasVigentesDolares') : t('panel.cuotasVigentesColones');
  const aclaracionSinCuotasPrincipal =
    monedaPrincipal === 'CRC' ? t('panel.sinCuotasColones') : t('panel.sinCuotasDolares');

  return (
    <>
      <TransicionPaginaAero className="solon-container solon-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <AnimatePresence mode="wait" initial={false}>
          {cargando ? (
            <motion.div
              key="panel-cargando"
              initial={movimientoReducido ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={movimientoReducido ? undefined : { opacity: 0 }}
              transition={{ duration: movimientoReducido ? 0 : 0.2 }}
            >
              <EsqueletoAero variante="panel" etiqueta={t('panel.cargandoResumen')} />
            </motion.div>
          ) : (
          <motion.div
            key="panel-contenido"
            className="panel-contenido-stack"
            variants={variantesContenedor}
            initial={movimientoReducido ? false : 'oculto'}
            animate="visible"
          >
            <motion.div
              variants={variantesBloque}
              style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}
            >
              <div>
                <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--gold)', fontWeight: 700 }}>
                  {t('panel.eyebrow')}
                </span>
                <h1 style={{ margin: '0.2rem 0 0 0', fontSize: 'clamp(1.55rem, 3vw, 2.05rem)' }}>
                  {primerNombre
                    ? t('panel.tituloConNombre').replace('{nombre}', primerNombre)
                    : t('panel.titulo')}
                </h1>
                <p className="field-help" style={{ margin: '0.3rem 0 0 0' }}>
                  {t('panel.subtitulo')}
                </p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
                <Link to="/escaner" className="btn btn-primary">
                  <ScanLine size={16} />
                  <span>{t('panel.btnAnalizar')}</span>
                </Link>
                <Link to="/consejero" className="btn">
                  <BookOpen size={16} />
                  <span>{t('panel.btnConsejero')}</span>
                </Link>
              </div>
            </motion.div>

            {error && <div className="alert alert-error">{error}</div>}
            {mensaje && <div className="alert alert-info">{mensaje}</div>}

            <TarjetaRecordatorioConsejo
              consejo={consejoDiarioActivo}
              visible={Boolean(consejoDiarioActivo && preferencias?.mostrar_consejo_diario !== false)}
              onAbrirDetalle={abrirConsejoDiarioManual}
              t={t}
            />

            {!(tieneValorNumerico(perfil?.ingreso_neto_mensual) && Number(perfil.ingreso_neto_mensual) > 0) && (
              <motion.div
                variants={variantesBloque}
                className="alert alert-warning"
                style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ShieldAlert size={18} />
                  <span>{t('panel.avisoIngresoFaltante')}</span>
                </div>
                <Link to="/cuenta" className="btn">
                  {t('panel.btnConfigurarPerfil')}
                </Link>
              </motion.div>
            )}

            <div className="panel-kpi-bloque">
              <motion.div className="panel-kpi-grid" variants={variantesKpiGrid}>
                <motion.div variants={variantesBloque} className="surface-aero card-interactive panel-kpi-card">
                  <span className="panel-kpi-label">{t('panel.kpiIngreso')}</span>
                  <div className="panel-kpi-valor">
                    {tieneValorNumerico(perfil?.ingreso_neto_mensual) ? (
                      <CountUpNumero
                        desde={0}
                        hasta={Number(perfil.ingreso_neto_mensual)}
                        duracion={0.72}
                        formatear={(n) => formatearMoneda(n, monedaPrincipal)}
                      />
                    ) : (
                      t('panel.pendiente')
                    )}
                  </div>
                  <div className="panel-kpi-meta">
                    <span>
                      {t('panel.gastosFijosEtiqueta')}{' '}
                      <strong className="font-mono">
                        {formatearMoneda(gastosFijosKpi, monedaPrincipal)}
                      </strong>
                    </span>
                  </div>
                </motion.div>

                <motion.div variants={variantesBloque} className="surface-aero card-interactive panel-kpi-card">
                  <span className="panel-kpi-label">{t('panel.kpiDeudasVigentes')}</span>
                  <div className="panel-kpi-valor">
                    <CountUpNumero
                      desde={0}
                      hasta={deudasVigentes.length}
                      duracion={0.55}
                      formatear={(n) => String(Math.round(n))}
                    />
                  </div>
                  <div className="panel-kpi-meta">
                    {deudasVigentes.length > 0 ? (
                      <>
                        {soloOtraMoneda && (
                          <span className="font-mono panel-kpi-meta-linea">
                            {t('panel.totalVigenteEnMoneda')
                              .replace('{moneda}', otraMoneda)
                              .replace('{monto}', formatearMoneda(totalCuotasOtraMoneda, otraMoneda))}
                          </span>
                        )}

                        {ambasMonedas && (
                          <span className="font-mono panel-kpi-meta-linea">
                            {t('panel.totalVigenteEnMoneda')
                              .replace('{moneda}', monedaPrincipal)
                              .replace('{monto}', formatearMoneda(totalCuotasPrincipal, monedaPrincipal))}
                            {' · '}
                            {t('deudas.otraMonedaResumen')
                              .replace('{monto}', formatearMoneda(totalCuotasOtraMoneda, otraMoneda))
                              .replace('{moneda}', otraMoneda)}
                          </span>
                        )}

                        {soloMonedaPrincipal && (
                          <span className="font-mono panel-kpi-meta-linea">
                            {t('panel.totalVigenteEnMoneda')
                              .replace('{moneda}', monedaPrincipal)
                              .replace('{monto}', formatearMoneda(totalCuotasPrincipal, monedaPrincipal))}
                          </span>
                        )}

                        {saldoPendienteBase > 0 && (
                          <span className="font-mono panel-kpi-meta-linea">
                            {t('deudas.resumenSaldoDashboard').replace(
                              '{saldo}',
                              formatearMoneda(saldoPendienteBase, monedaPrincipal)
                            )}
                          </span>
                        )}
                      </>
                    ) : deudasArchivadasCount === 0 ? (
                      <Link to="/cuenta?tab=deudas" className="panel-deudas-strip-link">
                        {t('panel.administrarObligaciones')}
                      </Link>
                    ) : (
                      <span className="panel-kpi-meta-linea">
                        {t('deudas.resumenArchivadasDashboard').replace('{n}', String(deudasArchivadasCount))}
                      </span>
                    )}
                  </div>
                </motion.div>

                <motion.div variants={variantesBloque} className="surface-aero card-interactive panel-kpi-card">
                  <span className="panel-kpi-label">{t('panel.kpiUltimoIndicador')}</span>
                  {ultimoAnalisis && tieneValorNumerico(ultimoAnalisis.dti_porcentaje) ? (
                    <>
                      <div className="panel-kpi-dti-hero">
                        <div
                          className="panel-kpi-valor"
                          style={{ color: colorTramoSvg(ultimoAnalisis.tramo_dti) }}
                        >
                          <CountUpNumero
                            desde={0}
                            hasta={Number(ultimoAnalisis.dti_porcentaje)}
                            duracion={0.7}
                            formatear={(n) => formatearPorcentaje(n)}
                          />
                        </div>
                        <svg
                          className="panel-kpi-dti-arc"
                          width="64"
                          height="36"
                          viewBox="0 0 56 34"
                          aria-hidden="true"
                        >
                          <path
                            d="M 6 29 A 22 22 0 0 1 50 29"
                            fill="none"
                            stroke="var(--line)"
                            strokeWidth="5"
                            strokeLinecap="round"
                          />
                          <motion.path
                            d="M 6 29 A 22 22 0 0 1 50 29"
                            fill="none"
                            stroke={colorTramoSvg(ultimoAnalisis.tramo_dti)}
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeDasharray={circMini.toFixed(2)}
                            initial={
                              movimientoReducido
                                ? { strokeDashoffset: offsetMiniFinal }
                                : { strokeDashoffset: Number(circMini.toFixed(2)) }
                            }
                            animate={{ strokeDashoffset: offsetMiniFinal }}
                            transition={{ duration: movimientoReducido ? 0 : 0.7, ease: 'easeOut' }}
                          />
                        </svg>
                      </div>
                      <div className="panel-kpi-meta panel-kpi-meta--badge">
                        <DtiBadge
                          dtiPorcentaje={ultimoAnalisis.dti_porcentaje}
                          tramoDti={ultimoAnalisis.tramo_dti}
                          compacto
                          mostrarPorcentaje={false}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="panel-kpi-meta">
                      <span>{t('panel.sinAnalisisAun')}</span>
                    </div>
                  )}
                </motion.div>
              </motion.div>

              {(deudasVigentes.length > 0 || deudasArchivadasCount > 0) && (
                <motion.div
                  variants={variantesBloque}
                  className="panel-deudas-strip"
                  aria-label={t('panel.listaObligacionesVigentes')}
                >
                  <div className="panel-deudas-strip-items">
                    {deudasPreview.map((deuda) => (
                      <div key={deuda.id} className="panel-deuda-pill">
                        <span className="panel-deuda-nombre" title={deuda.descripcion}>
                          {deuda.descripcion}
                        </span>
                        <span className="panel-deuda-monto">
                          {formatearMoneda(
                            tieneValorNumerico(deuda.cuota_mensual) ? Number(deuda.cuota_mensual) : 0,
                            normalizarMoneda(deuda.moneda, monedaPrincipal)
                          )}
                        </span>
                      </div>
                    ))}

                    {deudasRestantesCount > 0 && (
                      <span className="panel-deudas-chip">
                        {deudasRestantesCount === 1
                          ? t('panel.masObligacionesSingular')
                          : t('panel.masObligacionesPlural').replace('{n}', String(deudasRestantesCount))}
                      </span>
                    )}

                    {deudasArchivadasCount > 0 && (
                      <span className="panel-deudas-chip">
                        {t('deudas.resumenArchivadasDashboard').replace('{n}', String(deudasArchivadasCount))}
                      </span>
                    )}
                  </div>

                  <Link to="/cuenta?tab=deudas" className="panel-deudas-strip-link">
                    {t('panel.administrarObligaciones')}
                  </Link>
                </motion.div>
              )}
            </div>

            <motion.section variants={variantesBloque} className="surface-aero" style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t('panel.distribucionTitulo')}</h2>
                  <p className="field-help" style={{ margin: '0.2rem 0 0 0' }}>
                    {t('panel.distribucionSubtitulo')}
                  </p>
                </div>
                {distribucionMensual && (
                  <span className="badge font-mono">
                    {t('panel.distribucionBase').replace(
                      '{monto}',
                      formatearMoneda(distribucionMensual.ingreso, monedaPrincipal)
                    )}
                  </span>
                )}
              </div>

              {!distribucionMensual ? (
                <div className="surface-2" style={{ padding: '1.1rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                  <span className="field-help">
                    {t('panel.distribucionPendiente')}
                  </span>
                  <Link to="/cuenta" className="btn">
                    {t('panel.btnCompletarPerfil')}
                  </Link>
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2rem' }}>
                  <svg width="124" height="124" viewBox="0 0 124 124" role="img" aria-label={t('panel.distribucionGraficoAria')}>
                    <circle cx="62" cy="62" r={radioDona} fill="none" stroke="var(--line)" strokeWidth="14" />
                    {segmentosDona.map((seg) => {
                      const offsetFinal = Number((circDona - seg.len).toFixed(2));
                      return (
                        <g key={seg.id} transform={`rotate(${seg.angulo.toFixed(2)} 62 62)`}>
                          <motion.circle
                            cx="62"
                            cy="62"
                            r={radioDona}
                            fill="none"
                            stroke={seg.color}
                            strokeWidth="14"
                            strokeDasharray={circDona.toFixed(2)}
                            initial={
                              movimientoReducido
                                ? { strokeDashoffset: offsetFinal }
                                : { strokeDashoffset: Number(circDona.toFixed(2)) }
                            }
                            animate={{ strokeDashoffset: offsetFinal }}
                            transition={{ duration: movimientoReducido ? 0 : 0.7, ease: 'easeOut' }}
                          />
                        </g>
                      );
                    })}
                    <text x="62" y="66" textAnchor="middle" fill="var(--tx)" fontSize="11" className="font-mono" fontWeight="700">
                      {t('panel.donaLibre').replace('{pct}', formatearPorcentaje(distribucionMensual.pctExcedente, 0))}
                    </text>
                  </svg>

                  <div className="kpi-grid" style={{ flex: '1 1 280px', minWidth: 0 }}>
                    <div className="surface-2" style={{ padding: '0.9rem', borderLeft: '3px solid var(--gold)' }}>
                      <span className="field-help">{t('panel.gastosFijosEsenciales')}</span>
                      <div className="font-mono" style={{ fontWeight: 700, marginTop: '0.25rem' }}>
                        <CountUpNumero
                          desde={0}
                          hasta={distribucionMensual.gastos}
                          duracion={0.72}
                          formatear={(n) => formatearMoneda(n, monedaPrincipal)}
                        />
                      </div>
                    </div>

                    {soloOtraMoneda ? (
                      <div className="surface-2 panel-cuotas-otra-moneda" style={{ padding: '0.9rem' }}>
                        <span className="field-help">{etiquetaCuotasOtraMoneda}</span>
                        <div className="font-mono panel-cuotas-otra-moneda-monto">
                          <CountUpNumero
                            desde={0}
                            hasta={totalCuotasOtraMoneda}
                            duracion={0.72}
                            formatear={(n) => formatearMoneda(n, otraMoneda)}
                          />
                        </div>
                        <div className="panel-cuotas-aclaracion">{aclaracionSinCuotasPrincipal}</div>
                      </div>
                    ) : (
                      <div className="surface-2" style={{ padding: '0.9rem', borderLeft: '3px solid var(--dti-riesgo-alto)' }}>
                        <span className="field-help">{etiquetaCuotasPrincipal}</span>
                        <div className="font-mono" style={{ fontWeight: 700, marginTop: '0.25rem' }}>
                          <CountUpNumero
                            desde={0}
                            hasta={distribucionMensual.cuotasMismaMoneda}
                            duracion={0.72}
                            formatear={(n) => formatearMoneda(n, monedaPrincipal)}
                          />
                        </div>
                        {ambasMonedas && (
                          <div className="field-help font-mono" style={{ marginTop: '0.25rem' }}>
                            {t('deudas.otraMonedaResumen')
                              .replace('{monto}', formatearMoneda(totalCuotasOtraMoneda, otraMoneda))
                              .replace('{moneda}', otraMoneda)}
                          </div>
                        )}
                      </div>
                    )}

                    <div
                      className="surface-2"
                      style={{
                        padding: '0.9rem',
                        borderLeft: `3px solid ${distribucionMensual.excedente < 0 ? 'var(--dti-critico)' : 'var(--ac)'}`,
                      }}
                    >
                      <span className="field-help">{t('panel.margenDisponible')}</span>
                      <div
                        className="font-mono"
                        style={{
                          fontWeight: 700,
                          marginTop: '0.25rem',
                          color: distribucionMensual.excedente < 0 ? 'var(--dti-critico)' : 'var(--ac)',
                        }}
                      >
                        <CountUpNumero
                          desde={0}
                          hasta={distribucionMensual.excedente}
                          duracion={0.72}
                          formatear={(n) => formatearMoneda(n, monedaPrincipal)}
                        />
                      </div>
                    </div>
                  </div>

                  {distribucionMensual.hayDeudasOtraMoneda && (
                    <p className="field-help" style={{ width: '100%', margin: 0 }}>
                      {t('panel.notaOtraMoneda')}
                    </p>
                  )}
                </div>
              )}
            </motion.section>

            <motion.section variants={variantesBloque} className="surface-aero" style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <FileText size={18} style={{ color: 'var(--ac)' }} />
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t('panel.historial.titulo')}</h2>
              </div>

              {errorHistorial && (
                <div className="alert alert-error" style={{ marginBottom: '0.85rem' }}>
                  {errorHistorial}
                </div>
              )}

              {analisisLista.length === 0 ? (
                <p className="field-help">
                  {t('panel.historial.vacio')}
                </p>
              ) : (
                <div className="table-wrapper">
                  <table className="solon-table">
                    <thead>
                      <tr>
                        <th>{t('panel.historial.colProducto')}</th>
                        <th>{t('panel.historial.colComercio')}</th>
                        <th>{t('panel.historial.colCosto')}</th>
                        <th>{t('panel.historial.colTasa')}</th>
                        <th>{t('panel.historial.colNivel')}</th>
                        <th>{t('panel.historial.colFecha')}</th>
                        <th>{t('panel.historial.colAcciones')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analisisLista.map((item) => (
                        <tr key={item.id}>
                          <td style={{ fontWeight: 600 }}>{item.nombre_producto}</td>
                          <td>{item.comercio_nombre_detectado || t('panel.historial.noIndicado')}</td>
                          <td className="font-mono cell-nowrap">{formatearMoneda(item.costo_total_real, normalizarMoneda(item.moneda))}</td>
                          <td className="font-mono cell-nowrap">{Number(item.tasa_efectiva_anual).toFixed(2)}%</td>
                          <td className="cell-nowrap">
                            <DtiBadge dtiPorcentaje={item.dti_porcentaje} tramoDti={item.tramo_dti} compacto />
                          </td>
                          <td className="font-mono cell-nowrap" style={{ fontSize: '0.8rem' }}>
                            {formatearFecha(item.created_at, locale)}
                          </td>
                          <td className="cell-nowrap">
                            <div className="tabla-acciones-analisis">
                              <Link to={`/analisis/${item.id}`} className="btn">
                                {t('panel.historial.verDetalle')}
                              </Link>
                              <button
                                type="button"
                                className="btn btn-accion-analisis-editar"
                                onClick={() => navigate(`/analisis/${item.id}?editar=1`)}
                                aria-label={t('panel.historial.editarAria').replace('{nombre}', item.nombre_producto)}
                                title={t('panel.historial.editarAria').replace('{nombre}', item.nombre_producto)}
                              >
                                <Pencil size={14} aria-hidden="true" />
                                <span>{t('panel.historial.editar')}</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-accion-analisis-eliminar"
                                onClick={() => {
                                  setErrorHistorial('');
                                  setAnalisisAEliminar(item);
                                }}
                                aria-label={t('panel.historial.eliminarAria').replace('{nombre}', item.nombre_producto)}
                                title={t('panel.historial.eliminarAria').replace('{nombre}', item.nombre_producto)}
                              >
                                <Trash2 size={15} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.section>

            <motion.section variants={variantesBloque} className="surface-aero" style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <UserCheck size={18} style={{ color: 'var(--gold)' }} />
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t('panel.acompanamiento.titulo')}</h2>
              </div>

              {casosAsesoria.length === 0 ? (
                <p className="field-help" style={{ margin: 0 }}>
                  {t('panel.acompanamiento.vacio')}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {casosAsesoria.map((caso) => (
                    <div key={caso.id} className="surface-2" style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                        <div>
                          <strong>
                            {caso.analisis?.nombre_producto ||
                              t('panel.acompanamiento.analisisNumero').replace('{id}', String(caso.analisis_id))}
                          </strong>
                          <span className="badge" style={{ marginLeft: '0.6rem' }}>
                            {obtenerEtiquetaEstadoAsesoria(caso.estado, t)}
                          </span>
                        </div>

                        {caso.estado !== 'revocado_usuario' && (
                          <button type="button" className="btn btn-danger" onClick={() => manejarRevocar(caso.id)}>
                            {t('panel.acompanamiento.revocar')}
                          </button>
                        )}
                      </div>

                      {caso.recomendacion_asesor && (
                        <p style={{ margin: '0.75rem 0 0 0', fontSize: '0.92rem' }}>
                          <strong>{t('panel.acompanamiento.recomendacionAsesor')}</strong> {caso.recomendacion_asesor}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
      </TransicionPaginaAero>

      <ModalConfirmacionEliminarAnalisis
        analisis={analisisAEliminar}
        procesando={eliminandoAnalisis}
        eventoExito={exitoEliminacionAnalisis}
        onCancelar={() => setAnalisisAEliminar(null)}
        onConfirmar={manejarConfirmarEliminarAnalisis}
        onCerrarExito={() => setExitoEliminacionAnalisis(null)}
      />
    </>
  );
}
