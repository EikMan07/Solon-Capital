import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Archive, CheckCircle2, CreditCard, Pause, Play, RotateCcw, SearchX, Trash2 } from 'lucide-react';
import {
  actualizarDeuda,
  actualizarPerfil,
  crearDeuda,
  eliminarCuentaDefinitiva,
  eliminarDeuda,
  listarDeudas,
  obtenerPerfil,
  registrarPagoDeuda,
} from '../services/cuentaService';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../hooks/usePreferences';
import BarraFiltrosDeudas from '../components/BarraFiltrosDeudas';
import EsqueletoAero from '../components/EsqueletoAero';
import ModalBajaCuenta from '../components/ModalBajaCuenta';
import ModalConfirmacionAccionDeuda from '../components/ModalConfirmacionAccionDeuda';
import MontoInput from '../components/MontoInput';
import TransicionPaginaAero from '../components/TransicionPaginaAero';
import {
  FILTROS_DEUDAS_INICIALES,
  filtrarYOrdenarDeudas,
  hayFiltrosDeudasActivos,
} from '../utils/filtrosDeudas';
import {
  formatearFecha,
  formatearMoneda,
  normalizarMoneda,
  parsearNumeroFormateado,
  tieneValorNumerico,
} from '../utils/formatters';

const PESTANAS_VALIDAS = ['perfil', 'deudas', 'privacidad'];

function formatearMesAnio(isoFecha, locale = 'es-CR') {
  if (!isoFecha) return '';
  const fecha = new Date(isoFecha);
  if (Number.isNaN(fecha.getTime())) return String(isoFecha);
  return new Intl.DateTimeFormat(locale || 'es-CR', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(fecha);
}

export default function CuentaDeudorPage() {
  const { usuario, actualizarUsuarioLocal, limpiarSesionLocal } = useAuth();
  const { t, locale, recargarPreferencias } = usePreferences();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const monedaInicializadaRef = useRef(false);

  const tabParam = (searchParams.get('tab') || '').trim().toLowerCase();
  const pestanaActiva = PESTANAS_VALIDAS.includes(tabParam) ? tabParam : 'perfil';

  const [monedaPreferida, setMonedaPreferida] = useState('CRC');
  const [ingresoNeto, setIngresoNeto] = useState('');
  const [gastosFijos, setGastosFijos] = useState('0');
  const [deudas, setDeudas] = useState([]);
  const [descDeuda, setDescDeuda] = useState('');
  const [cuotaDeuda, setCuotaDeuda] = useState('');
  const [monedaDeuda, setMonedaDeuda] = useState('CRC');
  const [mesesRestantesDeuda, setMesesRestantesDeuda] = useState('');
  const [saldoPendienteDeuda, setSaldoPendienteDeuda] = useState('');
  const [guardandoDeuda, setGuardandoDeuda] = useState(false);

  const [pagoAbiertoId, setPagoAbiertoId] = useState(null);
  const [montoPagoInline, setMontoPagoInline] = useState('');
  const [procesandoPagoId, setProcesandoPagoId] = useState(null);
  const [procesandoAccionId, setProcesandoAccionId] = useState(null);
  const [confirmacionDeuda, setConfirmacionDeuda] = useState(null);
  const [confirmacionExito, setConfirmacionExito] = useState(null);
  const [mensajeCelebracion, setMensajeCelebracion] = useState('');
  const accionEnCursoRef = useRef(false);

  const [modalBajaAbierto, setModalBajaAbierto] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [filtrosDeudas, setFiltrosDeudas] = useState(FILTROS_DEUDAS_INICIALES);

  useEffect(() => {
    setConfirmacionDeuda(null);
    setConfirmacionExito(null);
    setPagoAbiertoId(null);
    setMontoPagoInline('');
  }, [pestanaActiva]);

  const cambiarPestana = (nuevaPestana) => {
    setError('');
    setMensaje('');
    setMensajeCelebracion('');
    setConfirmacionDeuda(null);
    setConfirmacionExito(null);
    setPagoAbiertoId(null);
    setMontoPagoInline('');
    if (nuevaPestana === 'perfil') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: nuevaPestana }, { replace: true });
    }
  };

  const sincronizarPreferenciasYContexto = useCallback(async () => {
    try {
      await recargarPreferencias?.();
    } catch {
      // Mantiene fluida la vista local si falla la sincronizacion secundaria
    }
  }, [recargarPreferencias]);

  const cargarCuenta = useCallback(async ({ silencioso = false } = {}) => {
    if (!silencioso) {
      setCargando(true);
    }
    setError('');
    try {
      const [resPerfil, resDeudas] = await Promise.all([obtenerPerfil(), listarDeudas()]);
      const p = resPerfil.perfil;
      const monedaPerfilNorm = normalizarMoneda(p.moneda_preferida);
      setMonedaPreferida(monedaPerfilNorm);
      setIngresoNeto(tieneValorNumerico(p.ingreso_neto_mensual) ? String(p.ingreso_neto_mensual) : '');
      setGastosFijos(tieneValorNumerico(p.gastos_fijos_mensuales) ? String(p.gastos_fijos_mensuales) : '0');
      const listaDeudas = Array.isArray(resDeudas.deudas)
        ? resDeudas.deudas.map((item) => ({
            ...item,
            moneda: normalizarMoneda(item?.moneda),
          }))
        : [];
      setDeudas(listaDeudas);
      if (!monedaInicializadaRef.current) {
        setMonedaDeuda(monedaPerfilNorm);
        monedaInicializadaRef.current = true;
      }
    } catch (err) {
      setError(err?.mensaje || t('cuenta.errorCarga'));
    } finally {
      if (!silencioso) {
        setCargando(false);
      }
    }
  }, [t]);

  useEffect(() => {
    cargarCuenta();
  }, [cargarCuenta]);

  const vistaPreviaNuevaDeuda = useMemo(() => {
    const cuotaNum = parsearNumeroFormateado(cuotaDeuda);
    const mesesNum = mesesRestantesDeuda !== '' ? parsearNumeroFormateado(mesesRestantesDeuda) : null;
    const saldoNum = saldoPendienteDeuda !== '' ? parsearNumeroFormateado(saldoPendienteDeuda) : null;

    if (cuotaNum === null || cuotaNum <= 0) {
      return null;
    }
    if (mesesNum !== null && mesesNum > 0 && mesesNum <= 600 && saldoNum === null) {
      const mesesRedondeados = Math.round(mesesNum);
      return {
        tipo: 'saldo',
        valor: Number((cuotaNum * mesesRedondeados).toFixed(2)),
        meses: mesesRedondeados,
        cuota: cuotaNum,
      };
    }
    if (saldoNum !== null && saldoNum > 0 && mesesNum === null) {
      return {
        tipo: 'meses',
        valor: Math.min(600, Math.max(1, Math.ceil(saldoNum / cuotaNum))),
        saldo: saldoNum,
        cuota: cuotaNum,
      };
    }
    return null;
  }, [cuotaDeuda, mesesRestantesDeuda, saldoPendienteDeuda]);

  const deudasVigentes = useMemo(() => deudas.filter((d) => !d.archivada), [deudas]);
  const deudasArchivadas = useMemo(() => deudas.filter((d) => d.archivada === true), [deudas]);

  const conteoActivas = useMemo(
    () => deudasVigentes.filter((d) => d.activa === true).length,
    [deudasVigentes]
  );
  const conteoPausadas = useMemo(
    () => deudasVigentes.filter((d) => d.activa === false).length,
    [deudasVigentes]
  );
  const filtrosActivos = useMemo(() => hayFiltrosDeudasActivos(filtrosDeudas), [filtrosDeudas]);
  const deudasVigentesFiltradas = useMemo(
    () => filtrarYOrdenarDeudas(deudasVigentes, filtrosDeudas),
    [deudasVigentes, filtrosDeudas]
  );

  useEffect(() => {
    if (
      pagoAbiertoId !== null &&
      !deudasVigentesFiltradas.some((item) => item.id === pagoAbiertoId)
    ) {
      setPagoAbiertoId(null);
      setMontoPagoInline('');
    }
  }, [deudasVigentesFiltradas, pagoAbiertoId]);

  useEffect(() => {
    if (deudasVigentes.length === 0 && filtrosActivos) {
      setFiltrosDeudas(FILTROS_DEUDAS_INICIALES);
    }
  }, [deudasVigentes.length, filtrosActivos]);

  const cambiarFiltroDeudas = (campo, valor) => {
    setFiltrosDeudas((prev) => ({
      ...prev,
      [campo]: valor,
    }));
  };

  const limpiarFiltrosDeudas = () => {
    setFiltrosDeudas(FILTROS_DEUDAS_INICIALES);
  };

  const guardarPerfil = async (e) => {
    e.preventDefault();
    setMensaje('');
    setMensajeCelebracion('');
    setError('');
    const ingresoNum = parsearNumeroFormateado(ingresoNeto);
    const gastosNum = gastosFijos === '' ? 0 : parsearNumeroFormateado(gastosFijos);

    if (ingresoNum === null || ingresoNum <= 0) {
      setError(t('cuenta.errorIngresoInvalido'));
      return;
    }
    if (gastosNum === null || gastosNum < 0) {
      setError(t('cuenta.errorGastosNegativos'));
      return;
    }

    try {
      const res = await actualizarPerfil({
        moneda_preferida: monedaPreferida,
        ingreso_neto_mensual: ingresoNum,
        gastos_fijos_mensuales: gastosNum,
      });
      actualizarUsuarioLocal(res.perfil);
      await sincronizarPreferenciasYContexto();
      setMensaje(t('cuenta.perfilGuardadoSiguientePaso'));
      setSearchParams({ tab: 'deudas' }, { replace: true });
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        const prefiereReducido =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: prefiereReducido ? 'auto' : 'smooth' });
      }
    } catch (err) {
      setError(err?.mensaje || t('cuenta.errorActualizarPerfil'));
    }
  };

  const agregarDeuda = async (e) => {
    e.preventDefault();
    setMensaje('');
    setMensajeCelebracion('');
    setError('');
    const cuotaNum = parsearNumeroFormateado(cuotaDeuda);
    const mesesNum = mesesRestantesDeuda !== '' ? parsearNumeroFormateado(mesesRestantesDeuda) : null;
    const saldoNum = saldoPendienteDeuda !== '' ? parsearNumeroFormateado(saldoPendienteDeuda) : null;

    if (!descDeuda.trim() || descDeuda.trim().length < 2) {
      setError(t('deudas.errorDescripcionCorta'));
      return;
    }
    if (cuotaNum === null || cuotaNum <= 0) {
      setError(t('deudas.errorCuotaInvalida'));
      return;
    }
    if (mesesNum !== null && (!Number.isInteger(mesesNum) || mesesNum < 0 || mesesNum > 600)) {
      setError(t('deudas.errorMesesRango'));
      return;
    }
    if (saldoNum !== null && saldoNum < 0) {
      setError(t('deudas.errorSaldoNegativo'));
      return;
    }

    const monedaEnvio = normalizarMoneda(monedaDeuda);
    const body = {
      descripcion: descDeuda.trim(),
      cuota_mensual: cuotaNum,
      moneda: monedaEnvio,
      activa: true,
    };
    if (mesesNum !== null) {
      body.meses_restantes = mesesNum;
      if (mesesNum > 0) {
        body.plazo_total_meses = mesesNum;
      }
    }
    if (saldoNum !== null) {
      body.saldo_pendiente = saldoNum;
    }

    setGuardandoDeuda(true);
    try {
      const res = await crearDeuda(body);
      if (res?.deuda) {
        const deudaCreada = {
          ...res.deuda,
          moneda: normalizarMoneda(res.deuda.moneda, monedaEnvio),
        };
        setDeudas((prev) => [deudaCreada, ...prev.filter((item) => item.id !== deudaCreada.id)]);
        if (deudaCreada.archivada) {
          setMensajeCelebracion(t('deudas.avisoLiquidada').replace('{nombre}', deudaCreada.descripcion));
        } else {
          setMensaje(t('deudas.exitoRegistro'));
        }
      }
      setDescDeuda('');
      setCuotaDeuda('');
      setMesesRestantesDeuda('');
      setSaldoPendienteDeuda('');
      await Promise.all([cargarCuenta({ silencioso: true }), sincronizarPreferenciasYContexto()]);
    } catch (err) {
      setError(err?.mensaje || t('deudas.errorRegistro'));
    } finally {
      setGuardandoDeuda(false);
    }
  };

  const abrirPagoInline = (deuda) => {
    setError('');
    setMensaje('');
    setMensajeCelebracion('');
    if (pagoAbiertoId === deuda.id) {
      setPagoAbiertoId(null);
      setMontoPagoInline('');
      return;
    }
    setPagoAbiertoId(deuda.id);
    setMontoPagoInline(String(deuda.cuota_mensual));
  };

  const solicitarConfirmacionPago = (e, deuda) => {
    e.preventDefault();
    if (procesandoPagoId === deuda.id || procesandoAccionId === deuda.id) {
      return;
    }
    setError('');
    setMensaje('');
    setMensajeCelebracion('');

    const montoNum = parsearNumeroFormateado(montoPagoInline);
    if (montoNum === null || !Number.isFinite(montoNum) || montoNum <= 0) {
      setError(t('deudas.errorMontoPagoInvalido'));
      return;
    }

    setConfirmacionDeuda({ tipo: 'pago', deuda, montoPago: montoNum });
  };

  const solicitarConfirmacionArchivar = (deuda) => {
    if (procesandoAccionId === deuda.id || procesandoPagoId === deuda.id) {
      return;
    }
    setError('');
    setMensaje('');
    setMensajeCelebracion('');
    setConfirmacionDeuda({ tipo: 'archivar', deuda });
  };

  const solicitarConfirmacionEliminar = (deuda, esHistorial = false) => {
    if (procesandoAccionId === deuda.id || procesandoPagoId === deuda.id) {
      return;
    }
    setError('');
    setMensaje('');
    setMensajeCelebracion('');
    setConfirmacionDeuda({ tipo: 'eliminar', deuda, esHistorial });
  };

  const ejecutarRegistrarPagoConfirmado = async (deuda, montoNum) => {
    if (procesandoPagoId === deuda.id || procesandoAccionId === deuda.id) {
      return;
    }
    setError('');
    setMensaje('');
    setMensajeCelebracion('');
    setConfirmacionExito(null);

    const monedaDeudaNorm = normalizarMoneda(deuda.moneda);
    const saldoAnterior = tieneValorNumerico(deuda.saldo_pendiente) ? Number(deuda.saldo_pendiente) : null;
    const progresoAnterior =
      deuda.progreso_porcentaje !== null &&
      deuda.progreso_porcentaje !== undefined &&
      Number.isFinite(Number(deuda.progreso_porcentaje))
        ? Number(deuda.progreso_porcentaje)
        : null;
    const cuotaMensualSnapshot = tieneValorNumerico(deuda.cuota_mensual) ? Number(deuda.cuota_mensual) : null;

    setProcesandoPagoId(deuda.id);
    setProcesandoAccionId(deuda.id);
    try {
      const res = await registrarPagoDeuda(deuda.id, { monto_pago: montoNum });
      let deudaActualizada = null;
      if (res?.deuda) {
        deudaActualizada = {
          ...res.deuda,
          moneda: normalizarMoneda(res.deuda.moneda, monedaDeudaNorm),
        };
        setDeudas((prev) => prev.map((item) => (item.id === deudaActualizada.id ? deudaActualizada : item)));
      }
      setPagoAbiertoId(null);
      setMontoPagoInline('');

      const quedoLiquidada =
        res?.archivada_automaticamente === true ||
        deudaActualizada?.archivada === true ||
        (tieneValorNumerico(deudaActualizada?.saldo_pendiente) &&
          Number(deudaActualizada.saldo_pendiente) === 0);
      const montoAplicado = tieneValorNumerico(res?.monto_aplicado)
        ? Number(res.monto_aplicado)
        : Number(montoNum);
      const saldoNuevo = tieneValorNumerico(deudaActualizada?.saldo_pendiente)
        ? Number(deudaActualizada.saldo_pendiente)
        : quedoLiquidada
          ? 0
          : saldoAnterior !== null
            ? Math.max(0, Number((saldoAnterior - montoAplicado).toFixed(2)))
            : null;
      const progresoNuevo =
        deudaActualizada?.progreso_porcentaje !== null &&
        deudaActualizada?.progreso_porcentaje !== undefined &&
        Number.isFinite(Number(deudaActualizada.progreso_porcentaje))
          ? Number(deudaActualizada.progreso_porcentaje)
          : quedoLiquidada
            ? 100
            : progresoAnterior;
      const pagosRegistrados = tieneValorNumerico(deudaActualizada?.pagos_registrados)
        ? Number(deudaActualizada.pagos_registrados)
        : tieneValorNumerico(deuda.pagos_registrados)
          ? Number(deuda.pagos_registrados) + 1
          : 1;

      if (quedoLiquidada) {
        setMensajeCelebracion(t('deudas.avisoLiquidada').replace('{nombre}', deuda.descripcion));
      } else {
        setMensaje(
          t('deudas.pagoRegistradoMsg').replace(
            '{monto}',
            formatearMoneda(res?.monto_aplicado ?? deuda.cuota_mensual, monedaDeudaNorm)
          )
        );
      }

      setConfirmacionDeuda(null);
      setConfirmacionExito({
        tipo: quedoLiquidada ? 'liquidada' : 'pago',
        idEvento: Date.now(),
        descripcion: deudaActualizada?.descripcion || deuda.descripcion,
        moneda: normalizarMoneda(deudaActualizada?.moneda, monedaDeudaNorm),
        montoAplicado,
        cuotaMensual: cuotaMensualSnapshot,
        saldoAnterior,
        saldoNuevo,
        progresoAnterior,
        progresoNuevo,
        pagosRegistrados,
      });

      await Promise.all([cargarCuenta({ silencioso: true }), sincronizarPreferenciasYContexto()]);
    } catch (err) {
      setError(err?.mensaje || t('deudas.errorRegistrarPago'));
    } finally {
      setConfirmacionDeuda(null);
      setProcesandoPagoId(null);
      setProcesandoAccionId(null);
    }
  };

  const alternarDeudaActiva = async (deuda) => {
    if (procesandoAccionId === deuda.id || procesandoPagoId === deuda.id) {
      return;
    }
    setError('');
    setMensaje('');
    setMensajeCelebracion('');
    setProcesandoAccionId(deuda.id);
    try {
      const res = await actualizarDeuda(deuda.id, { activa: !deuda.activa });
      if (res?.deuda) {
        const deudaActualizada = {
          ...res.deuda,
          moneda: normalizarMoneda(res.deuda.moneda, normalizarMoneda(deuda.moneda)),
        };
        setDeudas((prev) => prev.map((item) => (item.id === deudaActualizada.id ? deudaActualizada : item)));
      }
      await Promise.all([cargarCuenta({ silencioso: true }), sincronizarPreferenciasYContexto()]);
    } catch (err) {
      setError(err?.mensaje || t('deudas.errorActualizar'));
    } finally {
      setProcesandoAccionId(null);
    }
  };

  const ejecutarArchivarConfirmado = async (deuda) => {
    if (procesandoAccionId === deuda.id || procesandoPagoId === deuda.id) {
      return;
    }
    setError('');
    setMensaje('');
    setMensajeCelebracion('');
    setConfirmacionExito(null);

    const monedaNorm = normalizarMoneda(deuda.moneda);
    const cuotaMensualSnapshot = tieneValorNumerico(deuda.cuota_mensual) ? Number(deuda.cuota_mensual) : null;
    const saldoResguardado = tieneValorNumerico(deuda.saldo_pendiente) ? Number(deuda.saldo_pendiente) : null;
    const pagosRegistrados = tieneValorNumerico(deuda.pagos_registrados) ? Number(deuda.pagos_registrados) : 0;

    setProcesandoAccionId(deuda.id);
    try {
      const res = await actualizarDeuda(deuda.id, { archivada: true });
      let deudaActualizada = null;
      if (res?.deuda) {
        deudaActualizada = {
          ...res.deuda,
          moneda: normalizarMoneda(res.deuda.moneda, monedaNorm),
        };
        setDeudas((prev) => prev.map((item) => (item.id === deudaActualizada.id ? deudaActualizada : item)));
      }
      if (pagoAbiertoId === deuda.id) {
        setPagoAbiertoId(null);
        setMontoPagoInline('');
      }
      setMensaje(t('deudas.archivadaMsg').replace('{nombre}', deuda.descripcion));

      setConfirmacionDeuda(null);
      setConfirmacionExito({
        tipo: 'archivar',
        idEvento: Date.now(),
        descripcion: deudaActualizada?.descripcion || deuda.descripcion,
        moneda: normalizarMoneda(deudaActualizada?.moneda, monedaNorm),
        cuotaMensual: cuotaMensualSnapshot,
        saldoResguardado: tieneValorNumerico(deudaActualizada?.saldo_pendiente)
          ? Number(deudaActualizada.saldo_pendiente)
          : saldoResguardado,
        pagosRegistrados: tieneValorNumerico(deudaActualizada?.pagos_registrados)
          ? Number(deudaActualizada.pagos_registrados)
          : pagosRegistrados,
      });

      await Promise.all([cargarCuenta({ silencioso: true }), sincronizarPreferenciasYContexto()]);
    } catch (err) {
      setError(err?.mensaje || t('deudas.errorArchivar'));
    } finally {
      setConfirmacionDeuda(null);
      setProcesandoAccionId(null);
    }
  };

  const ejecutarEliminarConfirmado = async (deuda, esHistorial = false) => {
    const deudaId = deuda.id;
    if (procesandoAccionId === deudaId || procesandoPagoId === deudaId) {
      return;
    }
    setError('');
    setMensaje('');
    setMensajeCelebracion('');
    setConfirmacionExito(null);

    const monedaNorm = normalizarMoneda(deuda.moneda);
    const cuotaMensualSnapshot = tieneValorNumerico(deuda.cuota_mensual) ? Number(deuda.cuota_mensual) : null;
    const pagosRegistrados = tieneValorNumerico(deuda.pagos_registrados) ? Number(deuda.pagos_registrados) : 0;

    setProcesandoAccionId(deudaId);
    try {
      await eliminarDeuda(deudaId);
      setDeudas((prev) => prev.filter((item) => item.id !== deudaId));
      if (pagoAbiertoId === deudaId) {
        setPagoAbiertoId(null);
        setMontoPagoInline('');
      }

      setConfirmacionDeuda(null);
      setConfirmacionExito({
        tipo: 'eliminar',
        idEvento: Date.now(),
        descripcion: deuda.descripcion,
        moneda: monedaNorm,
        cuotaMensual: cuotaMensualSnapshot,
        pagosRegistrados,
        origenHistorial: Boolean(esHistorial),
      });

      await Promise.all([cargarCuenta({ silencioso: true }), sincronizarPreferenciasYContexto()]);
    } catch (err) {
      setError(err?.mensaje || t('deudas.errorEliminar'));
    } finally {
      setConfirmacionDeuda(null);
      setProcesandoAccionId(null);
    }
  };

  const confirmarAccionModalDeuda = async () => {
    if (
      !confirmacionDeuda ||
      procesandoAccionId !== null ||
      procesandoPagoId !== null ||
      accionEnCursoRef.current
    ) {
      return;
    }
    accionEnCursoRef.current = true;
    const { tipo, deuda, montoPago, esHistorial } = confirmacionDeuda;
    try {
      if (tipo === 'pago') {
        await ejecutarRegistrarPagoConfirmado(deuda, montoPago);
      } else if (tipo === 'archivar') {
        await ejecutarArchivarConfirmado(deuda);
      } else if (tipo === 'eliminar') {
        await ejecutarEliminarConfirmado(deuda, Boolean(esHistorial));
      }
    } finally {
      accionEnCursoRef.current = false;
    }
  };

  const procesandoModalDeuda = Boolean(
    confirmacionDeuda &&
      (procesandoPagoId === confirmacionDeuda.deuda.id || procesandoAccionId === confirmacionDeuda.deuda.id)
  );

  const manejarBajaCompletada = () => {
    setModalBajaAbierto(false);
    limpiarSesionLocal('');
    navigate('/', { replace: true });
  };

  return (
    <>
      <TransicionPaginaAero className="solon-container solon-page" style={{ maxWidth: '940px' }}>
      <h1 style={{ margin: '0 0 0.35rem 0', fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>
        {t('cuenta.titulo')}
      </h1>
      <p className="field-help" style={{ marginTop: 0, marginBottom: '1.25rem' }}>
        {t('cuenta.subtitulo')}
      </p>

      <div className="tab-bar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={pestanaActiva === 'perfil'}
          className={`tab-btn ${pestanaActiva === 'perfil' ? 'active' : ''}`}
          onClick={() => cambiarPestana('perfil')}
        >
          {t('cuenta.tabPerfil')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pestanaActiva === 'deudas'}
          className={`tab-btn ${pestanaActiva === 'deudas' ? 'active' : ''}`}
          onClick={() => cambiarPestana('deudas')}
        >
          {t('cuenta.tabDeudas')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pestanaActiva === 'privacidad'}
          className={`tab-btn ${pestanaActiva === 'privacidad' ? 'active' : ''}`}
          onClick={() => cambiarPestana('privacidad')}
        >
          {t('cuenta.tabPrivacidad')}
        </button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div>}
      {mensaje && <div className="alert alert-info" style={{ marginBottom: '1rem' }}>{mensaje}</div>}
      {mensajeCelebracion && (
        <div className="recalculo-cuota-banner" role="status" aria-live="polite" style={{ marginBottom: '1rem' }}>
          <div className="recalculo-cuota-head">
            <CheckCircle2 size={17} aria-hidden="true" style={{ color: 'var(--gold)', flexShrink: 0 }} />
            <strong>{mensajeCelebracion}</strong>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={cargando ? 'cargando' : pestanaActiva}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {cargando ? (
            <EsqueletoAero variante="panel" etiqueta={t('cuenta.cargando')} />
          ) : pestanaActiva === 'perfil' ? (
            <form onSubmit={guardarPerfil} className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <div className="form-grid">
            <div className="field">
              <label className="field-label" htmlFor="perf-moneda">
                {t('cuenta.perfil.monedaLabel')}
              </label>
              <select
                id="perf-moneda"
                className="select"
                value={monedaPreferida}
                onChange={(e) => setMonedaPreferida(normalizarMoneda(e.target.value))}
              >
                <option value="CRC">{t('moneda.crcOpcion')}</option>
                <option value="USD">{t('moneda.usdOpcion')}</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="perf-ingreso">
                {t('cuenta.perfil.ingresoLabel')}
              </label>
              <MontoInput
                id="perf-ingreso"
                value={ingresoNeto}
                onChange={setIngresoNeto}
                placeholder={t('cuenta.perfil.ingresoPlaceholder')}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="perf-gastos">
                {t('cuenta.perfil.gastosLabel')}
              </label>
              <MontoInput
                id="perf-gastos"
                value={gastosFijos}
                onChange={setGastosFijos}
                placeholder={t('cuenta.perfil.gastosPlaceholder')}
              />
              <span className="field-help">{t('cuenta.perfil.gastosAyuda')}</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary">
              {t('cuenta.perfil.guardarBtn')}
            </button>
          </div>
        </form>
      ) : pestanaActiva === 'deudas' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
          <form onSubmit={agregarDeuda} className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{t('deudas.formTitulo')}</h2>
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="deuda-desc">
                  {t('deudas.descripcionLabel')}
                </label>
                <input
                  id="deuda-desc"
                  className="input"
                  value={descDeuda}
                  onChange={(e) => setDescDeuda(e.target.value)}
                  placeholder={t('deudas.descripcionPlaceholder')}
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="deuda-moneda">
                  {t('deudas.monedaLabel')}
                </label>
                <select
                  id="deuda-moneda"
                  className="select"
                  value={monedaDeuda}
                  onChange={(e) => setMonedaDeuda(normalizarMoneda(e.target.value))}
                >
                  <option value="CRC">{t('moneda.crcOpcion')}</option>
                  <option value="USD">{t('moneda.usdOpcion')}</option>
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="deuda-cuota">
                  {t(monedaDeuda === 'USD' ? 'deudas.cuotaUsdLabel' : 'deudas.cuotaCrcLabel')}
                </label>
                <MontoInput
                  id="deuda-cuota"
                  value={cuotaDeuda}
                  onChange={setCuotaDeuda}
                  placeholder={monedaDeuda === 'USD' ? t('deudas.cuotaUsdPlaceholder') : t('deudas.cuotaCrcPlaceholder')}
                  required
                />
                <span className="field-help">
                  {t(monedaDeuda === 'USD' ? 'deudas.ayudaUsd' : 'deudas.ayudaCrc')}
                </span>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="deuda-meses">
                  {t('deudas.mesesLabel')}
                </label>
                <MontoInput
                  id="deuda-meses"
                  permitirDecimales={false}
                  usarSeparadorMiles={false}
                  maxDigitos={3}
                  maxValor={600}
                  value={mesesRestantesDeuda}
                  onChange={setMesesRestantesDeuda}
                  placeholder={t('deudas.mesesPlaceholder')}
                />
                <span className="field-help">{t('deudas.campoOpcional')}</span>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="deuda-saldo">
                  {t('deudas.saldoLabel')}
                </label>
                <MontoInput
                  id="deuda-saldo"
                  permitirDecimales
                  value={saldoPendienteDeuda}
                  onChange={setSaldoPendienteDeuda}
                  placeholder={monedaDeuda === 'USD' ? t('deudas.saldoUsdPlaceholder') : t('deudas.saldoCrcPlaceholder')}
                />
                <span className="field-help">{t('deudas.campoOpcional')}</span>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {vistaPreviaNuevaDeuda && (
                <motion.div
                  key="preview-nueva-deuda"
                  initial={{ opacity: 0, height: 0, overflow: 'hidden' }}
                  animate={{
                    opacity: 1,
                    height: 'auto',
                    transitionEnd: { overflow: 'visible' },
                  }}
                  exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="deuda-preview-box" role="status" aria-live="polite">
                    {vistaPreviaNuevaDeuda.tipo === 'saldo' ? (
                      <>
                        <div className="deuda-preview-titulo font-mono tabular-nums">
                          {t('deudas.previewSaldoTitulo').replace(
                            '{saldo}',
                            formatearMoneda(vistaPreviaNuevaDeuda.valor, monedaDeuda)
                          )}
                        </div>
                        <p className="deuda-preview-detalle">
                          {t('deudas.previewSaldoDetalle')
                            .replace('{meses}', String(vistaPreviaNuevaDeuda.meses))
                            .replace('{cuota}', formatearMoneda(vistaPreviaNuevaDeuda.cuota, monedaDeuda))}
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="deuda-preview-titulo font-mono tabular-nums">
                          {t('deudas.previewPlazoTitulo').replace(
                            '{meses}',
                            String(vistaPreviaNuevaDeuda.valor)
                          )}
                        </div>
                        <p className="deuda-preview-detalle">
                          {t('deudas.previewPlazoDetalle')
                            .replace('{saldo}', formatearMoneda(vistaPreviaNuevaDeuda.saldo, monedaDeuda))
                            .replace('{cuota}', formatearMoneda(vistaPreviaNuevaDeuda.cuota, monedaDeuda))}
                        </p>
                      </>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={guardandoDeuda}>
                {guardandoDeuda ? t('deudas.guardando') : t('deudas.btnAgregar')}
              </button>
            </div>
          </form>

          <section className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{t('deudas.bloqueVigentesTitulo')}</h2>
              <span className="badge font-mono tabular-nums">{deudasVigentesFiltradas.length}</span>
            </div>

            {deudasVigentes.length > 0 && (
              <BarraFiltrosDeudas
                filtros={filtrosDeudas}
                totalDeudas={deudasVigentes.length}
                totalMostradas={deudasVigentesFiltradas.length}
                conteoActivas={conteoActivas}
                conteoPausadas={conteoPausadas}
                hayFiltrosActivos={filtrosActivos}
                onCambiarFiltro={cambiarFiltroDeudas}
                onLimpiarFiltros={limpiarFiltrosDeudas}
              />
            )}

            {deudasVigentes.length === 0 ? (
              <p className="field-help" style={{ margin: 0 }}>
                {t('deudas.sinVigentes')}
              </p>
            ) : deudasVigentesFiltradas.length === 0 ? (
              <AnimatePresence mode="wait">
                <motion.div
                  key="deudas-filtro-vacio"
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="deudas-filtro-vacio"
                  role="status"
                  aria-live="polite"
                >
                  <SearchX size={26} aria-hidden="true" style={{ color: 'var(--gold)' }} />
                  <strong>{t('deudas.filtros.sinResultadosTitulo')}</strong>
                  <p className="field-help" style={{ margin: 0 }}>
                    {t('deudas.filtros.sinResultadosDesc')}
                  </p>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={limpiarFiltrosDeudas}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    <span>{t('deudas.filtros.btnLimpiar')}</span>
                  </button>
                </motion.div>
              </AnimatePresence>
            ) : (
              <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {deudasVigentesFiltradas.map((d) => {
                    const monedaFila = normalizarMoneda(d.moneda);
                    const tieneSaldo = tieneValorNumerico(d.saldo_pendiente);
                    const tieneMeses = d.meses_restantes !== null && d.meses_restantes !== undefined;
                    const tieneProgreso = d.progreso_porcentaje !== null && d.progreso_porcentaje !== undefined;
                    const tienePagos = tieneValorNumerico(d.pagos_registrados);
                    const estaOcupada = procesandoPagoId === d.id || procesandoAccionId === d.id;
                    const estaPagoAbierto = pagoAbiertoId === d.id;

                    return (
                      <motion.article
                        key={d.id}
                        layout="position"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="deuda-card"
                      >
                      <div className="deuda-card-header">
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.55rem' }}>
                          <strong style={{ fontSize: '1.02rem' }}>{d.descripcion}</strong>
                          <span className="badge font-mono">{monedaFila}</span>
                          <span
                            className="badge"
                            style={{
                              borderColor: d.activa ? 'var(--ac)' : 'var(--mu)',
                              color: d.activa ? 'var(--ac)' : 'var(--mu)',
                            }}
                          >
                            {d.activa ? t('deudas.estadoActiva') : t('deudas.estadoPausada')}
                          </span>
                        </div>

                        <div className="font-mono" style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--gold)' }}>
                          {formatearMoneda(d.cuota_mensual, monedaFila)}
                          <span className="field-help" style={{ fontWeight: 400, marginLeft: '0.35rem' }}>
                            {t('deudas.porMes')}
                          </span>
                        </div>
                      </div>

                      {(tieneSaldo || tieneMeses || d.fecha_estimada_liquidacion || tienePagos) && (
                        <div className="deuda-card-metrics">
                          {tieneSaldo && (
                            <div>
                              <span className="field-help">{t('deudas.saldoPendienteTag')}</span>
                              <div className="font-mono" style={{ fontWeight: 700 }}>
                                {formatearMoneda(d.saldo_pendiente, monedaFila)}
                              </div>
                            </div>
                          )}

                          {tieneMeses && (
                            <div>
                              <span className="field-help">{t('deudas.mesesRestantesTag')}</span>
                              <div className="font-mono" style={{ fontWeight: 700 }}>
                                {t('deudas.mesesValor').replace('{n}', String(d.meses_restantes))}
                              </div>
                            </div>
                          )}

                          {d.fecha_estimada_liquidacion && (
                            <div>
                              <span className="field-help">{t('deudas.fechaEstimadaTag')}</span>
                              <div className="font-mono" style={{ fontWeight: 700 }}>
                                {formatearMesAnio(d.fecha_estimada_liquidacion, locale)}
                              </div>
                            </div>
                          )}

                          {tienePagos && (
                            <div>
                              <span className="field-help">{t('deudas.pagosTag')}</span>
                              <div className="font-mono" style={{ fontWeight: 700 }}>
                                {d.pagos_registrados}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {tieneProgreso && (
                        <div className="deuda-progreso-wrap">
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                            <span className="field-help">{t('deudas.progresoLabel')}</span>
                            <span className="font-mono tabular-nums" style={{ fontWeight: 700, color: 'var(--ac)' }}>
                              {d.progreso_porcentaje}%
                            </span>
                          </div>
                          <div className="deuda-progreso-track" aria-hidden="true">
                            <div
                              className="deuda-progreso-fill"
                              style={{ width: `${Math.min(100, Math.max(0, Number(d.progreso_porcentaje)))}%` }}
                            />
                          </div>
                          {tieneValorNumerico(d.saldo_inicial) &&
                            Number(d.saldo_inicial) > 0 &&
                            tieneSaldo &&
                            Number(d.saldo_pendiente) < Number(d.saldo_inicial) && (
                              <span className="deuda-avance-detalle font-mono tabular-nums">
                                {t('deudas.avanceAbonadoDetalle')
                                  .replace(
                                    '{abonado}',
                                    formatearMoneda(
                                      Math.max(0, Number(d.saldo_inicial) - Number(d.saldo_pendiente)),
                                      monedaFila
                                    )
                                  )
                                  .replace('{inicial}', formatearMoneda(d.saldo_inicial, monedaFila))}
                              </span>
                            )}
                        </div>
                      )}

                      <div className="deuda-card-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => abrirPagoInline(d)}
                          disabled={estaOcupada}
                        >
                          <CreditCard size={15} aria-hidden="true" />
                          <span>{t('deudas.btnRegistrarPago')}</span>
                        </button>

                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => alternarDeudaActiva(d)}
                          disabled={estaOcupada}
                        >
                          {d.activa ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                          <span>{d.activa ? t('deudas.btnPausar') : t('deudas.btnReactivar')}</span>
                        </button>

                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => solicitarConfirmacionArchivar(d)}
                          disabled={estaOcupada}
                        >
                          <Archive size={14} aria-hidden="true" />
                          <span>{t('deudas.btnArchivar')}</span>
                        </button>

                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => solicitarConfirmacionEliminar(d, false)}
                          disabled={estaOcupada}
                          aria-label={t('deudas.btnEliminarAria').replace('{nombre}', d.descripcion)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>

                      <AnimatePresence initial={false}>
                        {estaPagoAbierto && (
                          <motion.div
                            key={`pago-inline-${d.id}`}
                            initial={{ opacity: 0, height: 0, overflow: 'hidden' }}
                            animate={{
                              opacity: 1,
                              height: 'auto',
                              transitionEnd: { overflow: 'visible' },
                            }}
                            exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          >
                            <form onSubmit={(ev) => solicitarConfirmacionPago(ev, d)} className="deuda-pago-inline">
                              <div className="field" style={{ flex: '1 1 210px' }}>
                                <label className="field-label" htmlFor={`pago-monto-${d.id}`}>
                                  {t('deudas.montoPagoLabel').replace('{moneda}', monedaFila)}
                                </label>
                                <MontoInput
                                  id={`pago-monto-${d.id}`}
                                  value={montoPagoInline}
                                  onChange={setMontoPagoInline}
                                  placeholder={String(d.cuota_mensual)}
                                  required
                                />
                              </div>

                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                                <button
                                  type="submit"
                                  className="btn btn-primary"
                                  disabled={procesandoPagoId === d.id}
                                >
                                  {procesandoPagoId === d.id
                                    ? t('deudas.registrandoPago')
                                    : t('deudas.btnConfirmarPago')}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  onClick={() => {
                                    setPagoAbiertoId(null);
                                    setMontoPagoInline('');
                                  }}
                                >
                                  {t('modalLogout.cancelar')}
                                </button>
                              </div>
                            </form>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.article>
                  );
                })}
                </AnimatePresence>
              </div>
            )}
          </section>

          <section className="surface-aero deudas-archivadas-section" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{t('deudas.bloqueArchivadasTitulo')}</h2>
                <p className="field-help" style={{ margin: '0.2rem 0 0 0' }}>
                  {t('deudas.bloqueArchivadasDesc')}
                </p>
              </div>
              <span className="badge font-mono">{deudasArchivadas.length}</span>
            </div>

            {deudasArchivadas.length === 0 ? (
              <p className="field-help" style={{ margin: 0 }}>
                {t('deudas.sinArchivadas')}
              </p>
            ) : (
              <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {deudasArchivadas.map((d) => {
                    const monedaFila = normalizarMoneda(d.moneda);
                    return (
                      <motion.article
                        key={d.id}
                        layout="position"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="deuda-card deuda-card--archivada"
                      >
                      <div className="deuda-card-header">
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
                          <strong>{d.descripcion}</strong>
                          <span className="badge font-mono">{monedaFila}</span>
                          <span className="deuda-archivada-badge">{t('deudas.insigniaLiquidada')}</span>
                        </div>

                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => solicitarConfirmacionEliminar(d, true)}
                          disabled={procesandoAccionId === d.id}
                          aria-label={`${t('deudas.btnEliminarHistorial')} ${d.descripcion}`}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          <span>{t('deudas.btnEliminarHistorial')}</span>
                        </button>
                      </div>

                      <div className="deuda-card-metrics">
                        <div>
                          <span className="field-help">{t('deudas.cuotaOriginalTag')}</span>
                          <div className="font-mono" style={{ fontWeight: 600 }}>
                            {formatearMoneda(d.cuota_mensual, monedaFila)}
                          </div>
                        </div>
                        <div>
                          <span className="field-help">{t('deudas.pagosTag')}</span>
                          <div className="font-mono" style={{ fontWeight: 600 }}>
                            {d.pagos_registrados}
                          </div>
                        </div>
                        {d.archivada_en && (
                          <div>
                            <span className="field-help">{t('deudas.fechaArchivoTag')}</span>
                            <div className="font-mono" style={{ fontWeight: 600 }}>
                              {formatearFecha(d.archivada_en, locale)}
                            </div>
                          </div>
                        )}
                      </div>
                    </motion.article>
                  );
                })}
                </AnimatePresence>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t('cuenta.privacidad.titulo')}</h2>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            {t('cuenta.privacidad.desc')}
          </p>
          <div>
            <button type="button" className="btn btn-danger" onClick={() => setModalBajaAbierto(true)}>
              {t('cuenta.privacidad.btnEliminar')}
            </button>
          </div>
        </div>
      )}
        </motion.div>
      </AnimatePresence>
      </TransicionPaginaAero>

      <ModalConfirmacionAccionDeuda
        abierto={Boolean(confirmacionDeuda)}
        confirmacion={confirmacionDeuda}
        procesando={procesandoModalDeuda}
        onCancelar={() => {
          if (!procesandoModalDeuda) {
            setConfirmacionDeuda(null);
          }
        }}
        onConfirmar={confirmarAccionModalDeuda}
        eventoExito={confirmacionExito}
        onCerrarExito={() => setConfirmacionExito(null)}
      />

      <ModalBajaCuenta
        abierto={modalBajaAbierto}
        requierePassword={usuario?.tiene_password_local !== false}
        onCerrar={() => setModalBajaAbierto(false)}
        onConfirmarEliminar={async (credencial) => {
          const resp = await eliminarCuentaDefinitiva(credencial);
          manejarBajaCompletada(resp);
        }}
      />
    </>
  );
}
