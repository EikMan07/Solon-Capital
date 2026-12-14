import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ExternalLink,
  Pencil,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  Trash2,
  TrendingDown,
} from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import {
  actualizarAnalisisCuenta,
  eliminarAnalisisCuenta,
  obtenerAnalisisPorIdCuenta,
} from '../services/analisisService';
import { solicitarAcompanamientoAsesor } from '../services/asesoriaService';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../hooks/usePreferences';
import DtiBadge from '../components/DtiBadge';
import DatoPorValidarBadge from '../components/DatoPorValidarBadge';
import EsqueletoAero from '../components/EsqueletoAero';
import FormularioConfirmacionEscaneo from '../components/FormularioConfirmacionEscaneo';
import ModalConfirmacionEliminarAnalisis from '../components/ModalConfirmacionEliminarAnalisis';
import ModalConsentimientoAsesor from '../components/ModalConsentimientoAsesor';
import MontoInput from '../components/MontoInput';
import Error403Page from './Error403Page';
import Error404Page from './Error404Page';
import { emitirEstadoBoveda, mapearDtiANivelBoveda } from '../utils/estadoBoveda';
import { obtenerEtiquetaMoneda, obtenerEtiquetaPeriodicidad } from '../utils/etiquetasI18n';
import {
  formatearMoneda,
  formatearPorcentaje,
  normalizarMoneda,
  parsearNumeroFormateado,
  tieneValorNumerico,
} from '../utils/formatters';

const MEDIDAS_PRODUCTO_REGEX =
  /^\d+(?:pies|pie|ft|in|pulg|pulgadas|l|lts|ml|kg|g|w|kw|v|hz|btu|gb|tb|mb|mah|mp|k|rpm)$/;

function detectarCodigoModeloEnNombre(nombreProducto) {
  const tokens = String(nombreProducto || '').toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];
  return tokens.some((raw) => {
    const limpio = raw.replace(/-/g, '');
    return (
      /[a-z]/.test(limpio) &&
      /\d/.test(limpio) &&
      !MEDIDAS_PRODUCTO_REGEX.test(limpio) &&
      (limpio.length >= 4 || /^[a-z]\d{2}$/.test(limpio))
    );
  });
}

function formatearResumenSaludVisible(texto, etiquetaValidacion) {
  const crudo = String(texto || '').trim();
  if (!crudo) return '';
  return crudo
    .replace(/\n{0,2}Nota de validaci[oó]n:\s*existen referencias marcadas como \[DATO POR VALIDAR\]\.?/gi, '')
    .replace(/\[DATO POR VALIDAR\]\s*:?/g, `${etiquetaValidacion}:`)
    .trim();
}

export default function DetalleAnalisisPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { usuario } = useAuth();
  const { preferencias, t } = usePreferences();
  const prefersReducedSystem = useReducedMotion();

  const [analisis, setAnalisis] = useState(null);
  const [resumenSalud, setResumenSalud] = useState('');
  const [cargandoSalud, setCargandoSalud] = useState(false);

  const [textoClausulas, setTextoClausulas] = useState('');
  const [auditoriaClausulas, setAuditoriaClausulas] = useState(null);
  const [auditando, setAuditando] = useState(false);
  const [errorClausulas, setErrorClausulas] = useState('');

  const [comparacionRes, setComparacionRes] = useState(null);
  const [comparando, setComparando] = useState(false);
  const [errorComparador, setErrorComparador] = useState('');
  const [avisoConservado, setAvisoConservado] = useState(false);
  const [cooldownActualizarSeg, setCooldownActualizarSeg] = useState(0);

  const [abonoExtra, setAbonoExtra] = useState('');
  const [penalizacionPct, setPenalizacionPct] = useState('0');
  const [simulacionRes, setSimulacionRes] = useState(null);
  const [simulando, setSimulando] = useState(false);
  const [errorAbono, setErrorAbono] = useState('');

  const [modalAsesorAbierto, setModalAsesorAbierto] = useState(false);
  const [casoAsesoriaCreado, setCasoAsesoriaCreado] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [codigoErrorCarga, setCodigoErrorCarga] = useState(null);

  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [versionEdicion, setVersionEdicion] = useState(0);
  const [avisoEdicion, setAvisoEdicion] = useState('');
  const [errorEdicion, setErrorEdicion] = useState('');
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminandoAnalisis, setEliminandoAnalisis] = useState(false);
  const [exitoEliminacion, setExitoEliminacion] = useState(null);
  const accionEnCursoRef = useRef(false);
  const navegacionCierreRef = useRef(false);

  const modoEdicion = searchParams.get('editar') === '1';
  const movimientoReducido =
    preferencias?.animaciones_interfaz === false || Boolean(prefersReducedSystem);

  const cargarAnalisis = useCallback(async () => {
    setCargando(true);
    setErrorGeneral('');
    setCodigoErrorCarga(null);
    setAvisoConservado(false);
    setCooldownActualizarSeg(0);
    try {
      const resp = await obtenerAnalisisPorIdCuenta(id);
      const registro = resp.analisis;
      setAnalisis(registro);
      if (Array.isArray(registro.comparaciones) && registro.comparaciones.length > 0) {
        setComparacionRes({
          analisis_id: registro.id,
          comparaciones: registro.comparaciones,
          resumen_coincidencia: {
            tiene_codigo_modelo:
              typeof registro.tiene_codigo_modelo === 'boolean'
                ? registro.tiene_codigo_modelo
                : detectarCodigoModeloEnNombre(registro.nombre_producto),
          },
          total_verificados: registro.comparaciones.length,
          busqueda_profunda: true,
        });
      } else {
        setComparacionRes(null);
      }
      if (registro.auditoria_clausulas_ia) {
        setAuditoriaClausulas(registro.auditoria_clausulas_ia);
      }
      if (registro.resumen_salud_ia) {
        setResumenSalud(registro.resumen_salud_ia);
      } else {
        setCargandoSalud(true);
        apiFetch(`/analisis/${id}/resumen-salud`, { method: 'POST', body: {} })
          .then((resIa) => {
            setResumenSalud(resIa.resumen_salud_ia || '');
          })
          .catch(() => {
            setResumenSalud(t('analisis.saludNoDisponible'));
          })
          .finally(() => {
            setCargandoSalud(false);
          });
      }
    } catch (err) {
      if (err?.status === 403 || err?.status === 404) {
        setCodigoErrorCarga(err.status);
      }
      setErrorGeneral(err?.mensaje || t('analisis.errorCarga'));
    } finally {
      setCargando(false);
    }
  }, [id, t]);

  useEffect(() => {
    cargarAnalisis();
  }, [cargarAnalisis]);

  const datosEdicionAnalisis = useMemo(() => {
    if (!analisis) return null;
    return {
      nombre_producto: analisis.nombre_producto || '',
      comercio_nombre: analisis.comercio_nombre_detectado || '',
      cedula_juridica: analisis.comercio?.identificacion_tributaria || '',
      moneda: analisis.moneda || 'CRC',
      precio_contado: analisis.precio_contado,
      prima: analisis.prima ?? 0,
      cuota: analisis.cuota,
      periodicidad: analisis.periodicidad || 'mensual',
      plazo_meses: analisis.plazo_meses,
      tasa_anual_nominal: analisis.tasa_anual_nominal,
      es_tasa_implicita: Boolean(analisis.es_tasa_implicita),
      tiene_tasa_escalonada: Boolean(analisis.tiene_tasa_escalonada),
      tasa_escalonada_anual: analisis.tasa_escalonada_anual,
      mes_inicio_escalonada: analisis.mes_inicio_escalonada,
    };
  }, [analisis]);

  const abrirModoEdicion = () => {
    setErrorEdicion('');
    setAvisoEdicion('');
    setVersionEdicion((v) => v + 1);
    setSearchParams({ editar: '1' }, { replace: true });
  };

  const cerrarModoEdicion = () => {
    setErrorEdicion('');
    setSearchParams({}, { replace: true });
  };

  const alternarModoEdicion = () => {
    if (modoEdicion) {
      cerrarModoEdicion();
    } else {
      abrirModoEdicion();
    }
  };

  const manejarGuardarEdicion = async (payload) => {
    if (accionEnCursoRef.current) return;
    accionEnCursoRef.current = true;
    setGuardandoEdicion(true);
    setErrorEdicion('');
    setAvisoEdicion('');

    try {
      const resp = await actualizarAnalisisCuenta(id, payload);
      const actualizado = resp.analisis;
      const simulacionesReiniciadas = Boolean(
        resp.simulaciones_reiniciadas ?? actualizado?.simulaciones_reiniciadas
      );
      const comparacionesReiniciadas = Boolean(
        resp.comparaciones_reiniciadas ?? actualizado?.comparaciones_reiniciadas
      );

      setAnalisis(actualizado);
      if (actualizado?.resumen_salud_ia) {
        setResumenSalud(actualizado.resumen_salud_ia);
      }

      setErrorGeneral('');
      setErrorClausulas('');
      setErrorComparador('');
      setErrorAbono('');

      if (simulacionesReiniciadas) {
        setSimulacionRes(null);
      }

      if (comparacionesReiniciadas) {
        setComparacionRes(null);
        setAvisoConservado(false);
        setCooldownActualizarSeg(0);
      } else if (Array.isArray(actualizado?.comparaciones) && actualizado.comparaciones.length > 0) {
        setComparacionRes({
          analisis_id: actualizado.id,
          comparaciones: actualizado.comparaciones,
          resumen_coincidencia: {
            tiene_codigo_modelo:
              typeof actualizado.tiene_codigo_modelo === 'boolean'
                ? actualizado.tiene_codigo_modelo
                : detectarCodigoModeloEnNombre(actualizado.nombre_producto),
          },
          total_verificados: actualizado.comparaciones.length,
          busqueda_profunda: true,
        });
      } else {
        setComparacionRes(null);
        setAvisoConservado(false);
        setCooldownActualizarSeg(0);
      }

      if (simulacionesReiniciadas && comparacionesReiniciadas) {
        setAvisoEdicion(t('analisis.editar.exitoAmbos'));
      } else if (simulacionesReiniciadas) {
        setAvisoEdicion(t('analisis.editar.exitoSimulaciones'));
      } else if (comparacionesReiniciadas) {
        setAvisoEdicion(t('analisis.editar.exitoComparaciones'));
      } else {
        setAvisoEdicion(t('analisis.editar.exitoBase'));
      }

      setVersionEdicion((v) => v + 1);
      setSearchParams({}, { replace: true });
    } catch (err) {
      setErrorEdicion(err?.mensaje || t('analisis.editar.errorGuardar'));
      throw err;
    } finally {
      accionEnCursoRef.current = false;
      setGuardandoEdicion(false);
    }
  };

  const manejarConfirmarEliminar = async () => {
    if (!analisis || accionEnCursoRef.current) return;
    accionEnCursoRef.current = true;
    setEliminandoAnalisis(true);
    setErrorEdicion('');

    try {
      await eliminarAnalisisCuenta(analisis.id);
      navegacionCierreRef.current = false;
      setConfirmarEliminar(false);
      setExitoEliminacion({
        idEvento: `${analisis.id}-${Date.now()}`,
        nombreProducto: analisis.nombre_producto,
        costoTotalReal: analisis.costo_total_real,
        moneda: analisis.moneda,
      });
    } catch (err) {
      setConfirmarEliminar(false);
      setErrorEdicion(err?.mensaje || t('analisis.eliminar.error'));
    } finally {
      accionEnCursoRef.current = false;
      setEliminandoAnalisis(false);
    }
  };

  const manejarCerrarExitoEliminar = () => {
    if (navegacionCierreRef.current) {
      return;
    }
    navegacionCierreRef.current = true;
    setExitoEliminacion(null);
    navigate('/panel', { replace: true });
  };

  const listaComparaciones = useMemo(
    () => (Array.isArray(comparacionRes?.comparaciones) ? comparacionRes.comparaciones : []),
    [comparacionRes]
  );

  const comparacionesExactas = useMemo(
    () => listaComparaciones.filter((c) => c.nivel_coincidencia === 'modelo_exacto'),
    [listaComparaciones]
  );

  const comparacionesSimilares = useMemo(
    () => listaComparaciones.filter((c) => c.nivel_coincidencia !== 'modelo_exacto'),
    [listaComparaciones]
  );

  const tieneCodigoModelo = useMemo(() => {
    if (typeof comparacionRes?.resumen_coincidencia?.tiene_codigo_modelo === 'boolean') {
      return comparacionRes.resumen_coincidencia.tiene_codigo_modelo;
    }
    if (typeof analisis?.tiene_codigo_modelo === 'boolean') {
      return analisis.tiene_codigo_modelo;
    }
    return detectarCodigoModeloEnNombre(analisis?.nombre_producto);
  }, [comparacionRes, analisis]);

  const historialSimulaciones = useMemo(() => {
    const base = Array.isArray(analisis?.simulaciones) ? analisis.simulaciones : [];
    const nuevaSim = simulacionRes?.simulacion;
    if (!nuevaSim) return base;
    return [nuevaSim, ...base.filter((s) => s.id !== nuevaSim.id)];
  }, [analisis, simulacionRes]);

  const manejarAuditarClausulas = async (e) => {
    e.preventDefault();
    setErrorClausulas('');
    const limpio = textoClausulas.trim();
    if (limpio.length < 10) {
      setErrorClausulas(t('analisis.clausulas.errorMinimo'));
      return;
    }

    setAuditando(true);
    try {
      const res = await apiFetch(`/analisis/${id}/auditar-clausulas`, {
        method: 'POST',
        body: { texto_clausulas: limpio },
      });
      setAuditoriaClausulas(res.auditoria_clausulas_ia);
    } catch (err) {
      setErrorClausulas(err?.mensaje || t('analisis.clausulas.errorRevision'));
    } finally {
      setAuditando(false);
    }
  };

  useEffect(() => {
    if (cooldownActualizarSeg <= 0) return undefined;
    const idTemporizador = setInterval(() => {
      setCooldownActualizarSeg((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(idTemporizador);
  }, [cooldownActualizarSeg]);

  const manejarCompararPrecios = async () => {
    if (comparando || cooldownActualizarSeg > 0) return;
    setErrorComparador('');
    setAvisoConservado(false);
    setComparando(true);
    try {
      const res = await apiFetch(`/analisis/${id}/comparar-precios`, {
        method: 'POST',
        body: {},
      });
      const enlacesObtenidos = Array.isArray(res?.comparaciones) ? res.comparaciones.length : 0;
      if (res?.conservado_anterior) {
        setAvisoConservado(true);
        if (enlacesObtenidos > 0) {
          setComparacionRes(res);
        }
      } else {
        setAvisoConservado(false);
        setComparacionRes(res);
      }
      setCooldownActualizarSeg(enlacesObtenidos > 0 ? 15 : 0);
    } catch (err) {
      setErrorComparador(err?.mensaje || t('comparador.errorGeneral'));
    } finally {
      setComparando(false);
    }
  };

  const manejarSimularAbono = async (e) => {
    e.preventDefault();
    setErrorAbono('');
    const montoExtra = parsearNumeroFormateado(abonoExtra);
    const pctNum = penalizacionPct === '' ? 0 : parsearNumeroFormateado(penalizacionPct);

    if (montoExtra === null || montoExtra <= 0) {
      setErrorAbono(t('simulador.errorAbonoInvalido'));
      return;
    }
    if (pctNum === null || !Number.isFinite(pctNum) || pctNum < 0 || pctNum > 50) {
      setErrorAbono(t('simulador.errorPenalizacionInvalida'));
      return;
    }

    setSimulando(true);
    try {
      const res = await apiFetch(`/analisis/${id}/simular-amortizacion`, {
        method: 'POST',
        body: {
          abono_extra_mensual: montoExtra,
          penalizacion_anticipada_pct: pctNum,
        },
      });
      setSimulacionRes(res);
    } catch (err) {
      setErrorAbono(err?.mensaje || t('simulador.errorGeneral'));
    } finally {
      setSimulando(false);
    }
  };

  useEffect(() => {
    if (!analisis || codigoErrorCarga) return;
    const excedenteAnalisis = analisis.deficit_flujo
      ? -1
      : tieneValorNumerico(analisis.excedente_libre_residual)
        ? Number(analisis.excedente_libre_residual)
        : null;
    emitirEstadoBoveda({
      mode: 'app',
      temporal: true,
      nivel: mapearDtiANivelBoveda(analisis.dti_porcentaje, excedenteAnalisis),
      vaultLocked: false,
    });
  }, [analisis, codigoErrorCarga]);

  useEffect(() => {
    return () => {
      emitirEstadoBoveda({ mode: 'app', restaurarBase: true, vaultLocked: false });
    };
  }, []);

  const excedenteNegativo = Number(analisis?.excedente_libre_residual) <= 0;
  const dtiCritico = Number(analisis?.dti_porcentaje) > 50;
  const tieneProyeccionEscalonada =
    Boolean(analisis?.tiene_tasa_escalonada) &&
    analisis?.proyeccion_escalonada !== null &&
    analisis?.proyeccion_escalonada !== undefined &&
    tieneValorNumerico(analisis?.proyeccion_escalonada?.cuota_promocional_mensual) &&
    tieneValorNumerico(analisis?.proyeccion_escalonada?.cuota_escalonada_mensual);
  const etiquetaMonedaTexto = obtenerEtiquetaMoneda(analisis?.moneda || 'CRC', t);
  const monedaExcedente = normalizarMoneda(
    analisis?.moneda_perfil || usuario?.moneda_preferida || analisis?.moneda || 'CRC'
  );
  const resumenSaludVisible = formatearResumenSaludVisible(
    resumenSalud,
    t('componentes.datoPorValidar.etiqueta')
  );
  const tieneCedulaComercio = Boolean(
    String(
      analisis?.comercio_cedula_juridica ||
        analisis?.comercio?.identificacion_tributaria ||
        ''
    ).trim()
  );
  const estadoTributarioComercio =
    analisis?.estado_validacion_tributaria ||
    analisis?.estado_tributario_comercio ||
    analisis?.comercio?.estado_tributario ||
    '';

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {cargando ? (
          <motion.div
            key="detalle-cargando"
            className="solon-container solon-page"
            initial={movimientoReducido ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={movimientoReducido ? undefined : { opacity: 0 }}
            transition={{ duration: movimientoReducido ? 0 : 0.2 }}
          >
            <EsqueletoAero variante="detalle" etiqueta={t('analisis.cargando')} />
          </motion.div>
        ) : codigoErrorCarga === 403 ? (
          <motion.div
            key="detalle-403"
            initial={movimientoReducido ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: movimientoReducido ? 0 : 0.2 }}
          >
            <Error403Page />
          </motion.div>
        ) : codigoErrorCarga === 404 ? (
          <motion.div
            key="detalle-404"
            initial={movimientoReducido ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: movimientoReducido ? 0 : 0.2 }}
          >
            <Error404Page />
          </motion.div>
        ) : !analisis ? (
          <motion.div
            key="detalle-vacio"
            className="solon-container solon-page"
            initial={movimientoReducido ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: movimientoReducido ? 0 : 0.2 }}
          >
            <div className="alert alert-error">{errorGeneral || t('analisis.noEncontrado')}</div>
          </motion.div>
        ) : (
          <motion.div
            key={`detalle-contenido-${analisis.id}`}
            className="solon-container solon-page"
            style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
            initial={movimientoReducido ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={movimientoReducido ? undefined : { opacity: 0 }}
            transition={{ duration: movimientoReducido ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
      <header className="detalle-header">
        <div className="detalle-header-titulo-bloque">
          <span className="font-mono detalle-header-meta">
            {t('analisis.encabezadoMeta')
              .replace('{id}', String(analisis.id))
              .replace('{periodicidad}', obtenerEtiquetaPeriodicidad(analisis.periodicidad, t))
              .replace('{meses}', String(analisis.plazo_meses))}
          </span>
          <h1>{analisis.nombre_producto}</h1>
        </div>

        <div className="detalle-header-inferior">
          <div className="detalle-header-comercio">
            <div className="field-help detalle-comercio-meta">
              <span>
                {t('analisis.comercioEtiqueta')}{' '}
                {analisis.comercio_nombre_detectado || t('analisis.modalEliminar.comercioNoIndicado')}
              </span>
              {analisis.tipo_cambio_degradado && (
                <DatoPorValidarBadge detalle={t('analisis.bccrAntiguo')} />
              )}
            </div>
          </div>

          <div className="detalle-header-acciones-bloque">
            <div className="detalle-header-botones">
              <Link to="/panel" className="btn">
                <ArrowLeft size={15} aria-hidden="true" />
                <span>{t('analisis.acciones.volverPanel')}</span>
              </Link>
              <button
                type="button"
                className="btn btn-accion-analisis-editar"
                onClick={alternarModoEdicion}
                aria-expanded={modoEdicion}
              >
                <Pencil size={15} aria-hidden="true" />
                <span>
                  {modoEdicion ? t('analisis.acciones.cerrarEdicion') : t('analisis.acciones.editarOferta')}
                </span>
              </button>
              <button
                type="button"
                className="btn btn-accion-analisis-eliminar"
                onClick={() => {
                  setErrorEdicion('');
                  setConfirmarEliminar(true);
                }}
              >
                <Trash2 size={15} aria-hidden="true" />
                <span>{t('analisis.acciones.eliminarAnalisis')}</span>
              </button>
            </div>

            {!tieneCedulaComercio ? (
              <aside
                className="detalle-hacienda-card detalle-hacienda-card--sin-cedula"
                aria-label={t('detalle.comercioSinCedulaBadge')}
              >
                <div className="detalle-hacienda-card-header">
                  <Building2 size={17} aria-hidden="true" />
                  <span>{t('detalle.comercioSinCedulaBadge')}</span>
                </div>
                <p className="detalle-hacienda-card-texto">
                  {t('detalle.comercioSinCedulaAyuda')}
                </p>
              </aside>
            ) : estadoTributarioComercio === 'dato_por_validar' ||
              estadoTributarioComercio === 'pendiente' ||
              estadoTributarioComercio === 'error' ? (
              <aside
                className="detalle-hacienda-card detalle-hacienda-card--pendiente"
                aria-label={t('detalle.estadoTributarioPendiente')}
              >
                <div className="detalle-hacienda-card-header detalle-hacienda-card-header--inline">
                  <DatoPorValidarBadge detalle={t('detalle.estadoTributarioPendiente')} />
                </div>
              </aside>
            ) : estadoTributarioComercio === 'inactivo' ||
              estadoTributarioComercio === 'moroso' ||
              estadoTributarioComercio === 'no_encontrado' ? (
              <aside
                className="detalle-hacienda-card detalle-hacienda-card--alerta"
                aria-label={t('analisis.haciendaInactivo')}
              >
                <div className="detalle-hacienda-card-header detalle-hacienda-card-header--inline">
                  <ShieldAlert size={17} aria-hidden="true" />
                  <span>{t('analisis.haciendaInactivo')}</span>
                </div>
              </aside>
            ) : (
              <aside
                className="detalle-hacienda-card detalle-hacienda-card--verificado"
                aria-label={t('analisis.haciendaVerificado')}
              >
                <div className="detalle-hacienda-card-header detalle-hacienda-card-header--inline">
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <span>{t('analisis.haciendaVerificado')}</span>
                </div>
              </aside>
            )}
          </div>
        </div>
      </header>

      {errorGeneral && <div className="alert alert-error">{errorGeneral}</div>}
      {errorEdicion && <div className="alert alert-error">{errorEdicion}</div>}
      {avisoEdicion && <div className="alert alert-info">{avisoEdicion}</div>}

      <AnimatePresence initial={false}>
        {modoEdicion && datosEdicionAnalisis && (
          <motion.section
            key={`detalle-edicion-${analisis.id}`}
            className="surface-aero detalle-edicion-panel"
            initial={movimientoReducido ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={movimientoReducido ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: movimientoReducido ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <div style={{ marginBottom: '1rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.12rem' }}>{t('analisis.editar.titulo')}</h2>
              <p className="field-help" style={{ margin: '0.25rem 0 0 0' }}>
                {t('analisis.editar.subtitulo')}
              </p>
            </div>
            <FormularioConfirmacionEscaneo
              modo="editar"
              datosIniciales={datosEdicionAnalisis}
              versionExtraccion={versionEdicion}
              onEnviar={manejarGuardarEdicion}
              onCancelar={cerrarModoEdicion}
              enviandoExterno={guardandoEdicion}
              textoBotonEnviar={t('analisis.editar.guardar')}
            />
          </motion.section>
        )}
      </AnimatePresence>

      <div className="kpi-grid">
        <div className="surface-aero card-interactive" style={{ padding: '1.25rem' }}>
          <span className="field-help">{t('analisis.kpiCostoTotal')}</span>
          <div className="font-mono" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '0.35rem' }}>
            {formatearMoneda(analisis.costo_total_real, analisis.moneda)}
          </div>
          <span className="field-help">
            {t('analisis.kpiPrimaAplicada')}{' '}
            <strong className="font-mono">{formatearMoneda(analisis.prima, analisis.moneda)}</strong>
          </span>
        </div>

        <div className="surface-aero card-interactive" style={{ padding: '1.25rem' }}>
          <span className="field-help">{t('analisis.kpiIntereses')}</span>
          <div className="font-mono" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '0.35rem', color: 'var(--dti-riesgo-alto)' }}>
            {formatearMoneda(analisis.intereses_totales, analisis.moneda)}
          </div>
          {tieneProyeccionEscalonada ? (
            <div className="field-help" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '0.25rem' }}>
              <span>
                {t('analisis.cuotaPromocionalProyectada')}{' '}
                <strong className="font-mono">
                  {formatearMoneda(analisis.proyeccion_escalonada.cuota_promocional_mensual, analisis.moneda)}
                </strong>
              </span>
              <span>
                {t('analisis.cuotaDesdeMes').replace(
                  '{mes}',
                  String(analisis.proyeccion_escalonada.mes_inicio_escalonada)
                )}{' '}
                <strong className="font-mono" style={{ color: 'var(--dti-precaucion)' }}>
                  {formatearMoneda(analisis.proyeccion_escalonada.cuota_escalonada_mensual, analisis.moneda)}
                </strong>
              </span>
            </div>
          ) : (
            <span className="field-help">
              {t('analisis.cuotasDeResumen').replace('{n}', String(analisis.numero_cuotas))}{' '}
              <strong className="font-mono">{formatearMoneda(analisis.cuota, analisis.moneda)}</strong>
            </span>
          )}
        </div>

        <div className="surface-aero card-interactive" style={{ padding: '1.25rem' }}>
          <span className="field-help">
            {analisis.es_tasa_implicita ? t('analisis.tasaImplicita') : t('analisis.tasaDeclarada')}
          </span>
          <div className="font-mono" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '0.35rem', color: 'var(--gold)' }}>
            {tieneValorNumerico(analisis.tasa_anual_nominal)
              ? `${formatearPorcentaje(analisis.tasa_anual_nominal)} ${t('analisis.sufijoTna')}`
              : t('analisis.sinDefinir')}
          </div>
          <span className="field-help font-mono">
            {formatearPorcentaje(analisis.tasa_efectiva_anual)} {t('analisis.sufijoTea')}
          </span>
        </div>

        <div className="surface-aero card-interactive" style={{ padding: '1.25rem' }}>
          <span className="field-help">{t('analisis.kpiExcedente')}</span>
          <div
            className="font-mono"
            style={{
              fontSize: '1.45rem',
              fontWeight: 700,
              marginTop: '0.35rem',
              color: excedenteNegativo ? 'var(--dti-critico)' : 'var(--ac)',
            }}
          >
            {formatearMoneda(analisis.excedente_libre_residual, monedaExcedente)}
          </div>
          <span className="field-help">
            {excedenteNegativo ? t('analisis.flujoInsuficiente') : t('analisis.flujoPositivo')}
          </span>
        </div>
      </div>

      <section className="surface-aero" style={{ padding: '1.5rem' }}>
        <h2 style={{ marginTop: 0, marginBottom: '0.85rem', fontSize: '1.15rem' }}>
          {t('analisis.capacidadTitulo')}
        </h2>
        <DtiBadge
          dtiPorcentaje={analisis.dti_porcentaje}
          tramoDti={analisis.tramo_dti}
          deficitFlujo={Boolean(analisis.deficit_flujo)}
        />

        <div className="surface-2" style={{ marginTop: '1.25rem', padding: '1rem' }}>
          <h3 style={{ margin: '0 0 0.45rem 0', fontSize: '0.96rem', color: 'var(--gold)' }}>
            {t('analisis.saludTitulo')}
          </h3>
          {cargandoSalud ? (
            <EsqueletoAero variante="tabla" filas={2} etiqueta={t('analisis.saludCargando')} />
          ) : (
            <p style={{ margin: 0, whiteSpace: 'pre-line', fontSize: '0.92rem' }}>{resumenSaludVisible}</p>
          )}
        </div>

        {dtiCritico && (
          <div
            className="alert"
            style={{
              marginTop: '1.1rem',
              borderColor: 'var(--dti-critico)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <ShieldAlert size={20} style={{ color: 'var(--dti-critico)' }} />
              <span>{t('analisis.alertaPrivadaCritico')}</span>
            </div>
            {casoAsesoriaCreado ? (
              <span className="badge">
                {t('analisis.solicitudRegistrada').replace('{id}', String(casoAsesoriaCreado.id))}
              </span>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => setModalAsesorAbierto(true)}>
                {t('analisis.btnSolicitarAcompanamiento')}
              </button>
            )}
          </div>
        )}
      </section>

      <section className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Search size={18} style={{ color: 'var(--ac)' }} />
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t('comparador.titulo')}</h2>
          </div>

          {!comparacionRes ? (
            <button type="button" className="btn btn-primary" onClick={manejarCompararPrecios} disabled={comparando}>
              {comparando ? t('comparador.btnBuscando') : t('comparador.btnBuscar')}
            </button>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.65rem' }}>
              {!comparando && (
                <span
                  className="badge"
                  style={{
                    borderColor: 'var(--ac)',
                    color: 'var(--ac)',
                    backgroundColor: 'var(--glow-ac)',
                  }}
                >
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <span>
                    {comparacionRes.comparaciones.length === 1
                      ? t('comparador.estadoCompletadoSingular')
                      : t('comparador.estadoCompletadoPlural').replace(
                          '{n}',
                          String(comparacionRes.comparaciones.length)
                        )}
                  </span>
                </span>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={manejarCompararPrecios}
                disabled={comparando || cooldownActualizarSeg > 0}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>
                  {comparando
                    ? t('comparador.btnBuscando')
                    : cooldownActualizarSeg > 0
                      ? t('comparador.actualizarEnSegundos').replace('{segundos}', String(cooldownActualizarSeg))
                      : t('comparador.btnActualizar')}
                </span>
              </button>
            </div>
          )}
        </div>

        {!comparacionRes && !comparando && (
          <p className="field-help" style={{ margin: 0 }}>
            {t('comparador.notaInicial')}
          </p>
        )}

        {comparando && (
          <div className="alert alert-info" style={{ margin: 0 }}>
            {t('comparador.progreso')}
          </div>
        )}

        {avisoConservado && !comparando && (
          <div className="comparador-aviso-conservado" role="status">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>{t('comparador.avisoConservado')}</span>
          </div>
        )}

        {errorComparador && <div className="alert alert-error">{errorComparador}</div>}

        {comparacionRes && (
          listaComparaciones.length === 0 ? (
            <div className="surface-2" style={{ padding: '1rem' }}>
              <p className="field-help" style={{ margin: 0 }}>
                {t('comparador.sinResultados')}
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              {comparacionesExactas.length === 0 && comparacionesSimilares.length > 0 && (
                <div className="alert alert-info" style={{ margin: 0 }}>
                  {tieneCodigoModelo
                    ? t('comparador.avisoSoloSimilares')
                    : t('comparador.sinProductoExacto')}
                </div>
              )}

              {[
                {
                  clave: 'exacto',
                  titulo: tieneCodigoModelo
                    ? t('comparador.grupoExactoTitulo')
                    : t('comparador.grupoExactoProductoTitulo'),
                  filas: comparacionesExactas,
                  badgeClass: 'comparador-badge-exacto',
                },
                {
                  clave: 'similar',
                  titulo: t('comparador.grupoSimilarTitulo'),
                  filas: comparacionesSimilares,
                  badgeClass: 'comparador-badge-similar',
                },
              ]
                .filter((grupo) => grupo.filas.length > 0)
                .map((grupo) => (
                  <div key={grupo.clave} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <div className="comparador-grupo-header">
                      <h3 style={{ margin: 0, fontSize: '0.98rem' }}>{grupo.titulo}</h3>
                      <span className={`${grupo.badgeClass} font-mono`}>
                        {grupo.filas.length}
                      </span>
                    </div>

                    <div className="table-wrapper">
                      <table className="solon-table">
                        <thead>
                          <tr>
                            <th>{t('comparador.colComercio')}</th>
                            <th>{t('comparador.colProductoIdentificado')}</th>
                            <th>{t('comparador.colPrecio')}</th>
                            <th>{t('comparador.colAhorroContado')}</th>
                            <th>{t('comparador.colAhorroCredito')}</th>
                            <th>{t('comparador.colOrigen')}</th>
                            <th>{t('comparador.colEnlace')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {grupo.filas.map((c) => {
                            const mismaMoneda = c.moneda === analisis.moneda;
                            const difContado = tieneValorNumerico(c.ahorro_vs_contado)
                              ? Number(c.ahorro_vs_contado)
                              : mismaMoneda && tieneValorNumerico(analisis.precio_contado)
                                ? Number((Number(analisis.precio_contado) - Number(c.precio_contado)).toFixed(2))
                                : null;
                            const difCredito = tieneValorNumerico(c.ahorro_vs_credito_total)
                              ? Number(c.ahorro_vs_credito_total)
                              : mismaMoneda && tieneValorNumerico(analisis.costo_total_real)
                                ? Number((Number(analisis.costo_total_real) - Number(c.precio_contado)).toFixed(2))
                                : null;

                            const formatearDif = (dif) => {
                              if (dif === null) {
                                return { texto: t('comparador.ahorroOtraMoneda'), color: 'var(--mu)' };
                              }
                              if (dif > 0.01) {
                                return {
                                  texto: t('comparador.ahorroPositivo').replace(
                                    '{monto}',
                                    formatearMoneda(dif, analisis.moneda)
                                  ),
                                  color: 'var(--ac)',
                                };
                              }
                              if (dif < -0.01) {
                                return {
                                  texto: t('comparador.ahorroSuperior').replace(
                                    '{monto}',
                                    formatearMoneda(Math.abs(dif), analisis.moneda)
                                  ),
                                  color: 'var(--dti-precaucion)',
                                };
                              }
                              return { texto: t('comparador.ahorroEquivalente'), color: 'var(--mu)' };
                            };

                            const ahorroContado = formatearDif(difContado);
                            const ahorroCredito = formatearDif(difCredito);

                            return (
                              <tr key={c.id || c.url_fuente}>
                                <td>
                                  <strong>{c.comercio_nombre}</strong>
                                  {c.dato_por_validar && (
                                    <div style={{ marginTop: '0.3rem' }}>
                                      <DatoPorValidarBadge detalle={t('comparador.referenciaMayor30')} />
                                    </div>
                                  )}
                                </td>
                                <td>
                                  <div>{c.producto_encontrado || t('comparador.productoSinDetalle')}</div>
                                  {c.motivo_clasificacion && (
                                    <span className="field-help" style={{ display: 'block', marginTop: '0.15rem' }}>
                                      {c.motivo_clasificacion}
                                    </span>
                                  )}
                                </td>
                                <td className="font-mono cell-nowrap">
                                  {formatearMoneda(c.precio_contado, c.moneda)}
                                </td>
                                <td className="font-mono cell-nowrap" style={{ color: ahorroContado.color, fontWeight: 600 }}>
                                  {ahorroContado.texto}
                                </td>
                                <td className="font-mono cell-nowrap" style={{ color: ahorroCredito.color, fontWeight: 600 }}>
                                  {ahorroCredito.texto}
                                </td>
                                <td className="cell-nowrap">
                                  {c.origen === 'busqueda_web'
                                    ? t('comparador.origenWeb')
                                    : t('comparador.origenCatalogo')}
                                </td>
                                <td className="cell-nowrap">
                                  {c.url_fuente && c.url_fuente.startsWith('https://') ? (
                                    <a href={c.url_fuente} target="_blank" rel="noopener noreferrer" className="btn">
                                      <span>{t('comparador.abrirTienda')}</span>
                                      <ExternalLink size={14} />
                                    </a>
                                  ) : (
                                    <span className="field-help">{t('comparador.sinEnlace')}</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
            </div>
          )
        )}
      </section>

      <div className="split-grid">
        <section className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <TrendingDown size={18} style={{ color: 'var(--gold)' }} />
            <h2 style={{ margin: 0, fontSize: '1.12rem' }}>{t('simulador.titulo')}</h2>
          </div>

          {auditoriaClausulas?.riesgo_penalizacion_anticipada ? (
            <div className="simulador-aviso-penalizacion" role="status" aria-live="polite">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                <AlertTriangle size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', flex: 1 }}>
                  <span>
                    {tieneValorNumerico(auditoriaClausulas.porcentaje_penalizacion_detectado) &&
                    Number(auditoriaClausulas.porcentaje_penalizacion_detectado) > 0
                      ? t('simulador.avisoClausulaConPorcentaje').replace(
                          '{pct}',
                          String(auditoriaClausulas.porcentaje_penalizacion_detectado)
                        )
                      : t('simulador.avisoClausulaRiesgo')}
                  </span>
                  {tieneValorNumerico(auditoriaClausulas.porcentaje_penalizacion_detectado) &&
                    Number(auditoriaClausulas.porcentaje_penalizacion_detectado) > 0 && (
                      <div>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            setPenalizacionPct(String(auditoriaClausulas.porcentaje_penalizacion_detectado));
                            if (errorAbono) setErrorAbono('');
                          }}
                        >
                          {t('simulador.btnAplicarDetectado')}
                        </button>
                      </div>
                    )}
                </div>
              </div>
            </div>
          ) : !auditoriaClausulas ? (
            <p className="field-help" style={{ margin: 0 }}>
              {t('simulador.guiaSinClausulas')}
            </p>
          ) : null}

          <form onSubmit={manejarSimularAbono} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="sim-abono-extra">
                  {t('simulador.abonoMensualLabel').replace('{moneda}', etiquetaMonedaTexto)}
                </label>
                <MontoInput
                  id="sim-abono-extra"
                  value={abonoExtra}
                  onChange={(valor) => {
                    setAbonoExtra(valor);
                    if (errorAbono) setErrorAbono('');
                  }}
                  placeholder={t('simulador.abonoMensualPlaceholder')}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="sim-penalizacion-pct">
                  {t('simulador.penalizacionLabel')}
                </label>
                <MontoInput
                  id="sim-penalizacion-pct"
                  permitirDecimales
                  value={penalizacionPct}
                  onChange={(valor) => {
                    setPenalizacionPct(valor);
                    if (errorAbono) setErrorAbono('');
                  }}
                  placeholder={t('simulador.penalizacionPlaceholder')}
                />
                <span className="field-help">{t('simulador.penalizacionAyuda')}</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={simulando}>
                {simulando ? t('simulador.btnSimulando') : t('simulador.btnCalcular')}
              </button>
            </div>
          </form>

          {errorAbono && <div className="alert alert-error">{errorAbono}</div>}

          {simulacionRes && (() => {
            const motorSim = simulacionRes.detalle_motor || {};
            const pctSim = tieneValorNumerico(motorSim.penalizacion_anticipada_pct)
              ? Number(motorSim.penalizacion_anticipada_pct)
              : 0;
            const montoPen = tieneValorNumerico(motorSim.monto_penalizacion_estimada)
              ? Number(motorSim.monto_penalizacion_estimada)
              : 0;
            const ahorroNeto = tieneValorNumerico(motorSim.ahorro_neto_intereses)
              ? Number(motorSim.ahorro_neto_intereses)
              : Number(motorSim.interesesAhorrados ?? 0);

            return (
              <div className="surface-2" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span className="field-help">{t('simulador.abonoMensualTag')}</span>
                  <strong className="font-mono">
                    {formatearMoneda(simulacionRes.simulacion?.abono_extra_mensual ?? parsearNumeroFormateado(abonoExtra), analisis.moneda)}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span className="field-help">{t('simulador.plazoReducidoTag')}</span>
                  <strong className="font-mono" style={{ color: 'var(--ac)' }}>
                    {t('simulador.mesesValor').replace('{n}', String(motorSim.mesesReducidos ?? 0))}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span className="field-help">{t('simulador.interesesBrutosTag')}</span>
                  <strong className="font-mono" style={{ color: 'var(--gold)' }}>
                    {formatearMoneda(motorSim.interesesAhorrados ?? 0, analisis.moneda)}
                  </strong>
                </div>

                {pctSim > 0 && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <span className="field-help">
                        {t('simulador.penalizacionEstimadaTag').replace('{pct}', String(pctSim))}
                      </span>
                      <strong className="font-mono" style={{ color: 'var(--dti-riesgo-alto)' }}>
                        -{formatearMoneda(montoPen, analisis.moneda)}
                      </strong>
                    </div>
                    <div
                      className={ahorroNeto <= 0 ? 'simulador-ahorro-negativo' : 'simulador-ahorro-neto'}
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}
                    >
                      <span>{t('simulador.ahorroNetoTag')}</span>
                      <strong className="font-mono">
                        {formatearMoneda(ahorroNeto, analisis.moneda)}
                      </strong>
                    </div>
                  </>
                )}

                <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.88rem' }}>
                  {simulacionRes.estrategia?.recomendacion_principal}
                </p>
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--mu)' }}>
                  {simulacionRes.estrategia?.advertencia_liquidez}
                </p>
              </div>
            );
          })()}

          {historialSimulaciones.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.25rem' }}>
              <span className="field-help" style={{ fontWeight: 600 }}>
                {t('simulador.historialTitulo')}
              </span>
              {historialSimulaciones.slice(0, 3).map((sim) => {
                const pctItem = tieneValorNumerico(sim.penalizacion_anticipada_pct)
                  ? Number(sim.penalizacion_anticipada_pct)
                  : 0;
                const ahorroNetoItem = tieneValorNumerico(sim.ahorro_neto_intereses)
                  ? Number(sim.ahorro_neto_intereses)
                  : Number(sim.intereses_ahorrados ?? 0);

                return (
                  <div
                    key={sim.id}
                    className="surface-2"
                    style={{
                      padding: '0.65rem 0.85rem',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      fontSize: '0.82rem',
                    }}
                  >
                    <span className="font-mono">
                      {formatearMoneda(sim.abono_extra_mensual, analisis.moneda)} · -{sim.meses_reducidos} m
                    </span>
                    <span className="font-mono" style={{ fontWeight: 600 }}>
                      {pctItem > 0
                        ? `${t('simulador.ahorroNetoCorto')}: ${formatearMoneda(ahorroNetoItem, analisis.moneda)}`
                        : formatearMoneda(sim.intereses_ahorrados, analisis.moneda)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Scale size={18} style={{ color: 'var(--ac)' }} />
            <h2 style={{ margin: 0, fontSize: '1.12rem' }}>{t('analisis.clausulas.titulo')}</h2>
          </div>

          <form onSubmit={manejarAuditarClausulas} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <textarea
              className="textarea"
              rows={4}
              maxLength={4000}
              value={textoClausulas}
              onChange={(e) => {
                setTextoClausulas(e.target.value);
                if (errorClausulas) setErrorClausulas('');
              }}
              placeholder={t('analisis.clausulas.placeholder')}
            />
            {errorClausulas && <div className="alert alert-warning">{errorClausulas}</div>}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={auditando}>
                {auditando ? t('analisis.clausulas.revisando') : t('analisis.clausulas.btnRevisar')}
              </button>
            </div>
          </form>

          {auditoriaClausulas && (
            <div className="surface-2" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span className="badge">
                  {t('analisis.clausulas.penalizacionEtiqueta')}{' '}
                  {auditoriaClausulas.riesgo_penalizacion_anticipada
                    ? t('analisis.clausulas.estadoPosible')
                    : t('analisis.clausulas.estadoNoDetectada')}
                </span>
                <span className="badge">
                  {t('analisis.clausulas.saltoTasaEtiqueta')}{' '}
                  {auditoriaClausulas.salto_tasa_detectado
                    ? t('analisis.clausulas.estadoDetectado')
                    : t('analisis.clausulas.estadoNoDetectado')}
                </span>
              </div>
              <p style={{ margin: '0.3rem 0 0 0', fontSize: '0.88rem' }}>{auditoriaClausulas.resumen_sin_dictamen}</p>
              {Array.isArray(auditoriaClausulas.alertas) && auditoriaClausulas.alertas.length > 0 && (
                <ul style={{ margin: '0.25rem 0 0 1.1rem', padding: 0, fontSize: '0.85rem', color: 'var(--mu)' }}>
                  {auditoriaClausulas.alertas.map((a, idx) => (
                    <li key={`alerta-${idx}-${String(a).slice(0, 24)}`}>{a}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>

          </motion.div>
        )}
      </AnimatePresence>

      {analisis && (
        <>
          <ModalConsentimientoAsesor
            abierto={modalAsesorAbierto}
            analisisId={analisis.id}
            onCerrar={() => setModalAsesorAbierto(false)}
            onSolicitar={async (idAnalisis) => {
              const resp = await solicitarAcompanamientoAsesor(idAnalisis);
              setCasoAsesoriaCreado(resp.caso);
              setModalAsesorAbierto(false);
            }}
          />

          <ModalConfirmacionEliminarAnalisis
            analisis={confirmarEliminar ? analisis : null}
            procesando={eliminandoAnalisis}
            eventoExito={exitoEliminacion}
            onCancelar={() => setConfirmarEliminar(false)}
            onConfirmar={manejarConfirmarEliminar}
            onCerrarExito={manejarCerrarExitoEliminar}
          />
        </>
      )}
    </>
  );
}
