import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, RefreshCw, ShieldAlert } from 'lucide-react';
import DatoPorValidarBadge from './DatoPorValidarBadge';
import MontoInput from './MontoInput';
import { usePreferencesOpcional } from '../hooks/usePreferences';
import {
  calcularCuotaPorPlazo,
  calcularNumeroCuotas,
  calcularPlazoPorCuota,
  despejarTasaAnualImplicita,
  verificarCoherenciaCuota,
} from '../utils/calculoCuotaCliente';
import {
  formatearMoneda,
  formatearPorcentaje,
  normalizarMoneda,
  parsearNumeroFormateado,
  tieneValorNumerico,
} from '../utils/formatters';

function valorInicialNumero(val, fallback = '') {
  return tieneValorNumerico(val) ? String(val) : fallback;
}

function valorInicialTasa(val, fallback = '') {
  if (!tieneValorNumerico(val)) {
    return fallback;
  }
  const redondeado = Number(Number(val).toFixed(2));
  return String(redondeado);
}

function esTasaValida(valor) {
  return (
    valor !== null &&
    valor !== undefined &&
    valor !== '' &&
    Number.isFinite(Number(valor)) &&
    Number(valor) >= 0
  );
}

function parsearTasaExplicita(tasaTxt) {
  if (tasaTxt === '' || tasaTxt === null || tasaTxt === undefined) {
    return null;
  }
  const tasaNum = parsearNumeroFormateado(tasaTxt);
  return tasaNum !== null && Number.isFinite(tasaNum) && tasaNum >= 0 ? tasaNum : null;
}

function resolverTasaInicial({ precioNum, primaNum, cuotaNum, plazoNum, perVal, tasaNum }) {
  if (tasaNum !== null && Number.isFinite(tasaNum) && tasaNum >= 0) {
    return tasaNum;
  }
  if (
    precioNum !== null &&
    precioNum > 0 &&
    primaNum !== null &&
    primaNum >= 0 &&
    primaNum < precioNum &&
    cuotaNum !== null &&
    cuotaNum > 0 &&
    plazoNum !== null &&
    plazoNum >= 1
  ) {
    const res = despejarTasaAnualImplicita({
      montoFinanciado: precioNum - primaNum,
      cuota: cuotaNum,
      plazoMeses: plazoNum,
      periodicidad: perVal,
    });
    return res.coherente && esTasaValida(res.tasaAnualNominal)
      ? Number(res.tasaAnualNominal)
      : null;
  }
  return null;
}

export default function FormularioConfirmacionEscaneo({
  datosIniciales = null,
  versionExtraccion = 0,
  confianzaCampos = {},
  camposFaltantes = [],
  onCalcular,
  onEnviar = null,
  cargando = false,
  enviandoExterno = false,
  modo = 'crear',
  textoBotonEnviar = '',
  onCancelar = null,
  enfocarCampoInicial = null,
}) {
  const { t } = usePreferencesOpcional();
  const iniciales = datosIniciales || {};
  const estaEnviando = Boolean(cargando || enviandoExterno);
  const esModoEdicion = modo === 'editar';
  const tasaInicialVisible = iniciales.es_tasa_implicita
    ? ''
    : valorInicialTasa(iniciales.tasa_anual_nominal, '');

  const [nombreProducto, setNombreProducto] = useState(iniciales.nombre_producto || '');
  const [comercioNombre, setComercioNombre] = useState(iniciales.comercio_nombre || '');
  const [cedulaJuridica, setCedulaJuridica] = useState(
    iniciales.cedula_juridica ?? iniciales.identificacion_tributaria ?? ''
  );
  const [moneda, setMoneda] = useState(normalizarMoneda(iniciales.moneda));
  const [precioContado, setPrecioContado] = useState(valorInicialNumero(iniciales.precio_contado, ''));
  const [prima, setPrima] = useState(valorInicialNumero(iniciales.prima, '0'));
  const [cuota, setCuota] = useState(valorInicialNumero(iniciales.cuota, ''));
  const [periodicidad, setPeriodicidad] = useState(iniciales.periodicidad || 'mensual');
  const [plazoMeses, setPlazoMeses] = useState(valorInicialNumero(iniciales.plazo_meses, ''));
  const [tasaAnualNominal, setTasaAnualNominal] = useState(tasaInicialVisible);
  const [tieneEscalonada, setTieneEscalonada] = useState(Boolean(iniciales.tiene_tasa_escalonada));
  const [tasaEscalonadaAnual, setTasaEscalonadaAnual] = useState(
    iniciales.tiene_tasa_escalonada ? valorInicialTasa(iniciales.tasa_escalonada_anual, '') : ''
  );
  const [mesInicioEscalonada, setMesInicioEscalonada] = useState(
    iniciales.tiene_tasa_escalonada ? valorInicialNumero(iniciales.mes_inicio_escalonada, '') : ''
  );
  const [avisoRecalculo, setAvisoRecalculo] = useState(null);
  const [campoAutocalculado, setCampoAutocalculado] = useState(null);
  const [errorForm, setErrorForm] = useState('');

  const ultimoCampoPlanRef = useRef(null);
  const cedulaInputRef = useRef(null);
  const referenciaFinancieraRef = useRef({
    tasaAnualReferencia: null,
    plazoBase: null,
    periodicidadBase: 'mensual',
    cuotaBase: null,
  });

  useEffect(() => {
    if (!esModoEdicion || enfocarCampoInicial !== 'cedula') return undefined;
    const idTemporizador = setTimeout(() => {
      const campo = cedulaInputRef.current;
      if (!campo) return;
      if (typeof campo.scrollIntoView === 'function') {
        campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      campo.focus();
    }, 60);
    return () => clearTimeout(idTemporizador);
  }, [esModoEdicion, enfocarCampoInicial]);

  useEffect(() => {
    const origen = datosIniciales || {};
    const monedaNorm = normalizarMoneda(origen.moneda);
    const precioTxt = valorInicialNumero(origen.precio_contado, '');
    const primaTxt = valorInicialNumero(origen.prima, '0');
    const cuotaTxt = valorInicialNumero(origen.cuota, '');
    const perVal = origen.periodicidad || 'mensual';
    const plazoTxt = valorInicialNumero(origen.plazo_meses, '');
    const esImplicita = Boolean(origen.es_tasa_implicita);
    const tasaTxt = esImplicita ? '' : valorInicialTasa(origen.tasa_anual_nominal, '');
    const escalonadaActiva = Boolean(origen.tiene_tasa_escalonada);
    const tasaEscalonadaTxt = escalonadaActiva
      ? valorInicialTasa(origen.tasa_escalonada_anual, '')
      : '';
    const mesEscalonadaTxt = escalonadaActiva
      ? valorInicialNumero(origen.mes_inicio_escalonada, '')
      : '';

    setNombreProducto(origen.nombre_producto || '');
    setComercioNombre(origen.comercio_nombre || '');
    setCedulaJuridica(origen.cedula_juridica ?? origen.identificacion_tributaria ?? '');
    setMoneda(monedaNorm);
    setPrecioContado(precioTxt);
    setPrima(primaTxt);
    setCuota(cuotaTxt);
    setPeriodicidad(perVal);
    setPlazoMeses(plazoTxt);
    setTasaAnualNominal(tasaTxt);
    setTieneEscalonada(escalonadaActiva);
    setTasaEscalonadaAnual(tasaEscalonadaTxt);
    setMesInicioEscalonada(mesEscalonadaTxt);
    setAvisoRecalculo(null);
    setCampoAutocalculado(null);
    ultimoCampoPlanRef.current = null;
    setErrorForm('');

    const precioNum = parsearNumeroFormateado(precioTxt);
    const primaNum = primaTxt === '' ? 0 : parsearNumeroFormateado(primaTxt);
    const cuotaNum = parsearNumeroFormateado(cuotaTxt);
    const plazoNum = parsearNumeroFormateado(plazoTxt);
    const tasaNum = tasaTxt !== '' ? parsearNumeroFormateado(tasaTxt) : null;
    const tasaRespaldoOrigen = esTasaValida(origen.tasa_anual_nominal)
      ? Number(origen.tasa_anual_nominal)
      : null;
    const tasaRefInicial = resolverTasaInicial({
      precioNum,
      primaNum,
      cuotaNum,
      plazoNum,
      perVal,
      tasaNum,
    });

    referenciaFinancieraRef.current = {
      tasaAnualReferencia: tasaRefInicial !== null ? tasaRefInicial : tasaRespaldoOrigen,
      plazoBase: plazoNum !== null && plazoNum >= 1 ? Math.round(plazoNum) : null,
      periodicidadBase: perVal,
      cuotaBase: cuotaNum !== null && cuotaNum > 0 ? cuotaNum : null,
    };
  }, [datosIniciales, versionExtraccion]);

  useEffect(() => {
    if (!tieneEscalonada || mesInicioEscalonada === '') {
      return;
    }
    const plazoNum = parsearNumeroFormateado(plazoMeses);
    const mesEscNum = parsearNumeroFormateado(mesInicioEscalonada);
    if (plazoNum === null || !Number.isInteger(plazoNum) || plazoNum < 1) {
      return;
    }
    if (plazoNum < 3) {
      setMesInicioEscalonada('');
      return;
    }
    if (mesEscNum !== null && mesEscNum >= plazoNum) {
      setMesInicioEscalonada(String(Math.min(480, plazoNum - 1)));
    }
  }, [tieneEscalonada, plazoMeses, mesInicioEscalonada]);

  const coherenciaCuota = useMemo(() => {
    const precioNum = parsearNumeroFormateado(precioContado);
    const primaNum = prima === '' ? 0 : parsearNumeroFormateado(prima);
    const cuotaNum = parsearNumeroFormateado(cuota);
    const plazoNum = parsearNumeroFormateado(plazoMeses);

    if (
      precioNum === null ||
      precioNum <= 0 ||
      primaNum === null ||
      primaNum < 0 ||
      primaNum >= precioNum ||
      cuotaNum === null ||
      cuotaNum <= 0 ||
      plazoNum === null ||
      !Number.isInteger(plazoNum) ||
      plazoNum < 1
    ) {
      return null;
    }

    return verificarCoherenciaCuota({
      precioContado: precioNum,
      prima: primaNum,
      cuota: cuotaNum,
      plazoMeses: plazoNum,
      periodicidad,
    });
  }, [precioContado, prima, cuota, plazoMeses, periodicidad]);

  const validacionPrimaContado = useMemo(() => {
    const contadoNum = parsearNumeroFormateado(precioContado);
    const primaNum = prima === '' ? 0 : parsearNumeroFormateado(prima);
    const supera =
      contadoNum !== null &&
      contadoNum > 0 &&
      primaNum !== null &&
      primaNum >= contadoNum;
    return { supera, contadoNum, primaNum };
  }, [precioContado, prima]);

  const primaSuperaContado = validacionPrimaContado.supera;

  const vistaPreviaOferta = useMemo(() => {
    if (primaSuperaContado || !coherenciaCuota || !coherenciaCuota.valida) {
      return null;
    }
    const contadoNum = parsearNumeroFormateado(precioContado);
    const primaNum = prima === '' ? 0 : parsearNumeroFormateado(prima);
    const cuotaNum = parsearNumeroFormateado(cuota);
    const plazoNum = parsearNumeroFormateado(plazoMeses);

    if (
      contadoNum === null ||
      contadoNum <= 0 ||
      primaNum === null ||
      primaNum < 0 ||
      primaNum >= contadoNum ||
      cuotaNum === null ||
      cuotaNum <= 0 ||
      plazoNum === null ||
      !Number.isInteger(plazoNum) ||
      plazoNum < 1 ||
      plazoNum > 480
    ) {
      return null;
    }

    const capitalFinanciado = Number((contadoNum - primaNum).toFixed(2));
    const numeroCuotas = calcularNumeroCuotas(plazoNum, periodicidad);
    const costoTotalEstimado = Number((primaNum + cuotaNum * numeroCuotas).toFixed(2));
    const interesesEstimados = Math.max(0, Math.round((costoTotalEstimado - contadoNum) * 100) / 100);
    const porcentajeSobreFinanciado =
      capitalFinanciado > 0 ? Math.round((interesesEstimados / capitalFinanciado) * 10000) / 100 : 0;
    const cuotaSinInteres =
      numeroCuotas > 0 ? Math.round((capitalFinanciado / numeroCuotas) * 100) / 100 : null;
    const tasaExplicita = parsearTasaExplicita(tasaAnualNominal);

    let tasaAproximada = null;
    if (tasaExplicita !== null) {
      tasaAproximada = tasaExplicita;
    } else {
      const impl = despejarTasaAnualImplicita({
        montoFinanciado: capitalFinanciado,
        cuota: cuotaNum,
        plazoMeses: plazoNum,
        periodicidad,
      });
      if (impl.coherente && esTasaValida(impl.tasaAnualNominal)) {
        tasaAproximada = Number(impl.tasaAnualNominal);
      }
    }

    if (tasaAproximada === null || !Number.isFinite(tasaAproximada) || tasaAproximada < 0) {
      return null;
    }

    let nivelConsejo = 'muy_alto';
    if (tasaAproximada === 0) {
      nivelConsejo = 'sin_recargo';
    } else if (tasaAproximada <= 25) {
      nivelConsejo = 'moderado';
    } else if (tasaAproximada <= 40) {
      nivelConsejo = 'elevado';
    }

    return {
      capitalFinanciado,
      interesesEstimados,
      porcentajeSobreFinanciado,
      costoTotalEstimado,
      tasaAproximada,
      numeroCuotas,
      cuotaSinInteres,
      cuotaActual: cuotaNum,
      plazoMesesNum: plazoNum,
      esPlazoCorto: plazoNum <= 6,
      plazoFueAutocalculado: campoAutocalculado === 'plazo',
      nivelConsejo,
      moneda: normalizarMoneda(moneda),
    };
  }, [
    primaSuperaContado,
    coherenciaCuota,
    precioContado,
    prima,
    cuota,
    plazoMeses,
    periodicidad,
    tasaAnualNominal,
    moneda,
    campoAutocalculado,
  ]);

  const sincronizarReferenciaManual = ({
    precioTxt = precioContado,
    primaTxt = prima,
    cuotaTxt = cuota,
    plazoTxt = plazoMeses,
    perVal = periodicidad,
    tasaTxt = tasaAnualNominal,
  }) => {
    const precioNum = parsearNumeroFormateado(precioTxt);
    const primaNum = primaTxt === '' ? 0 : parsearNumeroFormateado(primaTxt);
    const cuotaNum = parsearNumeroFormateado(cuotaTxt);
    const plazoNum = parsearNumeroFormateado(plazoTxt);
    const tasaExplicita = parsearTasaExplicita(tasaTxt);

    if (tasaExplicita !== null) {
      return;
    }

    if (
      precioNum !== null &&
      precioNum > 0 &&
      primaNum !== null &&
      primaNum >= 0 &&
      primaNum < precioNum &&
      cuotaNum !== null &&
      cuotaNum > 0 &&
      plazoNum !== null &&
      plazoNum >= 1
    ) {
      const impl = despejarTasaAnualImplicita({
        montoFinanciado: precioNum - primaNum,
        cuota: cuotaNum,
        plazoMeses: plazoNum,
        periodicidad: perVal,
      });

      if (impl.coherente === true && esTasaValida(impl.tasaAnualNominal)) {
        referenciaFinancieraRef.current = {
          tasaAnualReferencia: Number(impl.tasaAnualNominal),
          plazoBase: Math.round(plazoNum),
          periodicidadBase: perVal,
          cuotaBase: cuotaNum,
        };
      }
    }
  };

  const recalcularCuotaParaCambio = ({ plazoObjetivoTxt, periodicidadObjetivo }) => {
    const plazoObjetivo = parsearNumeroFormateado(plazoObjetivoTxt);
    const precioNum = parsearNumeroFormateado(precioContado);
    const primaNum = prima === '' ? 0 : parsearNumeroFormateado(prima);

    if (
      plazoObjetivo === null ||
      !Number.isInteger(plazoObjetivo) ||
      plazoObjetivo < 1 ||
      plazoObjetivo > 480 ||
      precioNum === null ||
      precioNum <= 0 ||
      primaNum === null ||
      primaNum < 0 ||
      primaNum >= precioNum
    ) {
      return;
    }

    const montoFinanciado = precioNum - primaNum;
    const tasaExplicita = parsearTasaExplicita(tasaAnualNominal);

    let tasaRef =
      tasaExplicita !== null
        ? tasaExplicita
        : esTasaValida(referenciaFinancieraRef.current.tasaAnualReferencia)
          ? Number(referenciaFinancieraRef.current.tasaAnualReferencia)
          : null;

    const plazoPrevActual = parsearNumeroFormateado(plazoMeses);
    const cuotaPrevActual = parsearNumeroFormateado(cuota);

    if (
      (tasaRef === null || tasaRef === undefined) &&
      cuotaPrevActual !== null &&
      cuotaPrevActual > 0 &&
      plazoPrevActual !== null &&
      plazoPrevActual >= 1
    ) {
      const impl = despejarTasaAnualImplicita({
        montoFinanciado,
        cuota: cuotaPrevActual,
        plazoMeses: plazoPrevActual,
        periodicidad,
      });
      if (impl.coherente && impl.tasaAnualNominal !== null && impl.tasaAnualNominal >= 0) {
        tasaRef = impl.tasaAnualNominal;
        referenciaFinancieraRef.current = {
          tasaAnualReferencia: tasaRef,
          plazoBase: Math.round(plazoPrevActual),
          periodicidadBase: periodicidad,
          cuotaBase: cuotaPrevActual,
        };
      }
    }

    if (tasaRef === null || tasaRef === undefined || !Number.isFinite(tasaRef) || tasaRef < 0) {
      return;
    }

    const ref = referenciaFinancieraRef.current;
    const plazoBase =
      ref.plazoBase !== null && ref.plazoBase >= 1
        ? ref.plazoBase
        : plazoPrevActual !== null && plazoPrevActual >= 1
          ? Math.round(plazoPrevActual)
          : plazoObjetivo;
    const perBase = ref.periodicidadBase || periodicidad;
    const cuotaBase =
      ref.cuotaBase !== null && ref.cuotaBase > 0
        ? ref.cuotaBase
        : cuotaPrevActual !== null && cuotaPrevActual > 0
          ? cuotaPrevActual
          : null;

    if (plazoObjetivo === plazoBase && periodicidadObjetivo === perBase) {
      if (cuotaBase !== null) {
        setCuota(String(cuotaBase));
      }
      setAvisoRecalculo(null);
      return;
    }

    const resNuevo = calcularCuotaPorPlazo({
      montoFinanciado,
      tasaAnualNominal: tasaRef,
      plazoMeses: plazoObjetivo,
      periodicidad: periodicidadObjetivo,
    });
    if (!resNuevo) {
      return;
    }

    setCuota(String(resNuevo.cuota));

    if (cuotaBase !== null) {
      const cuotasBase = calcularNumeroCuotas(plazoBase, perBase);
      const costoTotalAnterior = Number((primaNum + cuotaBase * cuotasBase).toFixed(2));
      const costoTotalNuevo = Number((primaNum + resNuevo.cuota * resNuevo.numeroCuotas).toFixed(2));
      const tipoCambio =
        plazoBase === plazoObjetivo && perBase !== periodicidadObjetivo ? 'periodicidad' : 'plazo';
      setAvisoRecalculo({
        tipo: tipoCambio,
        plazoActual: plazoObjetivo,
        plazoAnterior: plazoBase,
        plazoNuevo: plazoObjetivo,
        periodicidadAnterior: perBase,
        periodicidadNueva: periodicidadObjetivo,
        cuotaAnterior: cuotaBase,
        cuotaNueva: resNuevo.cuota,
        costoTotalAnterior,
        costoTotalNuevo,
        moneda: normalizarMoneda(moneda),
        tasaReferencia: tasaRef,
      });
    }
  };

  const sugerenciasCoherencia = useMemo(() => {
    if (!coherenciaCuota || coherenciaCuota.valida) {
      return null;
    }
    const precioNum = parsearNumeroFormateado(precioContado);
    const primaNum = prima === '' ? 0 : parsearNumeroFormateado(prima);
    const cuotaNum = parsearNumeroFormateado(cuota);
    const plazoNum = parsearNumeroFormateado(plazoMeses);
    if (
      precioNum === null ||
      precioNum <= 0 ||
      primaNum === null ||
      primaNum < 0 ||
      primaNum >= precioNum
    ) {
      return null;
    }

    const montoFinanciar = Number((precioNum - primaNum).toFixed(2));
    const tasaExplicita = parsearTasaExplicita(tasaAnualNominal);
    const tasaGuardada = esTasaValida(referenciaFinancieraRef.current?.tasaAnualReferencia)
      ? Number(referenciaFinancieraRef.current.tasaAnualReferencia)
      : null;
    const tasaObjetivo =
      tasaExplicita !== null ? tasaExplicita : tasaGuardada !== null ? tasaGuardada : 0;

    let plazoSugerido = null;
    if (cuotaNum !== null && cuotaNum > 0) {
      const resPlazo = calcularPlazoPorCuota({
        montoFinanciar,
        cuota: cuotaNum,
        periodicidad,
        tasaAnualNominal: tasaObjetivo,
      });
      if (resPlazo.valido) {
        plazoSugerido = resPlazo.plazoMeses;
      }
    }

    let cuotaSugerida = null;
    if (plazoNum !== null && plazoNum >= 1) {
      const resCuota = calcularCuotaPorPlazo({
        montoFinanciado: montoFinanciar,
        tasaAnualNominal: tasaObjetivo,
        plazoMeses: plazoNum,
        periodicidad,
      });
      if (resCuota && Number.isFinite(resCuota.cuota) && resCuota.cuota > 0) {
        cuotaSugerida = resCuota.cuota;
      }
    }

    return {
      plazoSugerido,
      cuotaSugerida,
      tasaObjetivo,
      tieneTasaPrevia: tasaExplicita !== null || tasaGuardada !== null,
    };
  }, [coherenciaCuota, precioContado, prima, cuota, plazoMeses, periodicidad, tasaAnualNominal]);

  const calcularMontoFinanciarConValores = (precioTxt, primaTxt) => {
    const precioNum = parsearNumeroFormateado(precioTxt);
    const primaNum = primaTxt === '' ? 0 : parsearNumeroFormateado(primaTxt);
    if (
      precioNum === null ||
      precioNum <= 0 ||
      primaNum === null ||
      primaNum < 0 ||
      primaNum >= precioNum
    ) {
      return null;
    }
    return {
      precioNum,
      primaNum,
      montoFinanciar: Number((precioNum - primaNum).toFixed(2)),
    };
  };

  const sugerirPlazoDesdeCuota = ({
    precioTxt = precioContado,
    primaTxt = prima,
    cuotaTxt = cuota,
    perVal = periodicidad,
    tasaTxt = tasaAnualNominal,
    monedaVal = moneda,
  }) => {
    const fin = calcularMontoFinanciarConValores(precioTxt, primaTxt);
    const cuotaNum = parsearNumeroFormateado(cuotaTxt);
    if (!fin || cuotaNum === null || cuotaNum <= 0) {
      return false;
    }
    const tasaExplicita = parsearTasaExplicita(tasaTxt);
    const tasaUso = tasaExplicita !== null ? tasaExplicita : 0;
    const resPlazo = calcularPlazoPorCuota({
      montoFinanciar: fin.montoFinanciar,
      cuota: cuotaNum,
      periodicidad: perVal,
      tasaAnualNominal: tasaUso,
    });
    if (!resPlazo.valido) {
      return false;
    }
    setPlazoMeses(String(resPlazo.plazoMeses));
    setCampoAutocalculado('plazo');
    setAvisoRecalculo({
      tipo: 'auto_plazo',
      plazoNuevo: resPlazo.plazoMeses,
      cuotaSugerida: cuotaNum,
      moneda: normalizarMoneda(monedaVal),
    });
    return true;
  };

  const sugerirCuotaDesdePlazo = ({
    precioTxt = precioContado,
    primaTxt = prima,
    plazoTxt = plazoMeses,
    perVal = periodicidad,
    tasaTxt = tasaAnualNominal,
    monedaVal = moneda,
  }) => {
    const fin = calcularMontoFinanciarConValores(precioTxt, primaTxt);
    const plazoNum = parsearNumeroFormateado(plazoTxt);
    if (
      !fin ||
      plazoNum === null ||
      !Number.isInteger(plazoNum) ||
      plazoNum < 1 ||
      plazoNum > 480
    ) {
      return false;
    }
    const tasaExplicita = parsearTasaExplicita(tasaTxt);
    const tasaGuardada = esTasaValida(referenciaFinancieraRef.current?.tasaAnualReferencia)
      ? Number(referenciaFinancieraRef.current.tasaAnualReferencia)
      : null;
    const tasaUso =
      tasaExplicita !== null ? tasaExplicita : tasaGuardada !== null ? tasaGuardada : 0;
    const resCuota = calcularCuotaPorPlazo({
      montoFinanciado: fin.montoFinanciar,
      tasaAnualNominal: tasaUso,
      plazoMeses: plazoNum,
      periodicidad: perVal,
    });
    if (!resCuota || !Number.isFinite(resCuota.cuota) || resCuota.cuota <= 0) {
      return false;
    }
    setCuota(String(resCuota.cuota));
    setCampoAutocalculado('cuota');
    setAvisoRecalculo({
      tipo: 'auto_cuota',
      plazoNuevo: plazoNum,
      cuotaSugerida: resCuota.cuota,
      moneda: normalizarMoneda(monedaVal),
    });
    return true;
  };

  const manejarCambioPrecio = (nuevoPrecio) => {
    setPrecioContado(nuevoPrecio);
    if (campoAutocalculado === 'plazo' && cuota !== '') {
      const aplicado = sugerirPlazoDesdeCuota({ precioTxt: nuevoPrecio });
      if (!aplicado) setAvisoRecalculo(null);
      return;
    }
    if (campoAutocalculado === 'cuota' && plazoMeses !== '') {
      const aplicado = sugerirCuotaDesdePlazo({ precioTxt: nuevoPrecio });
      if (!aplicado) setAvisoRecalculo(null);
      return;
    }
    setAvisoRecalculo(null);
    sincronizarReferenciaManual({ precioTxt: nuevoPrecio });
  };

  const manejarCambioPrima = (nuevaPrima) => {
    setPrima(nuevaPrima);
    if (campoAutocalculado === 'plazo' && cuota !== '') {
      const aplicado = sugerirPlazoDesdeCuota({ primaTxt: nuevaPrima });
      if (!aplicado) setAvisoRecalculo(null);
      return;
    }
    if (campoAutocalculado === 'cuota' && plazoMeses !== '') {
      const aplicado = sugerirCuotaDesdePlazo({ primaTxt: nuevaPrima });
      if (!aplicado) setAvisoRecalculo(null);
      return;
    }
    setAvisoRecalculo(null);
    sincronizarReferenciaManual({ primaTxt: nuevaPrima });
  };

  const manejarCambioCuota = (nuevaCuota) => {
    ultimoCampoPlanRef.current = 'cuota';
    setCuota(nuevaCuota);

    if (nuevaCuota === '') {
      if (campoAutocalculado === 'plazo') {
        setPlazoMeses('');
        setCampoAutocalculado(null);
      } else if (campoAutocalculado === 'cuota') {
        setCampoAutocalculado(null);
      }
      setAvisoRecalculo(null);
      return;
    }

    if (plazoMeses === '' || campoAutocalculado === 'plazo') {
      const aplicado = sugerirPlazoDesdeCuota({ cuotaTxt: nuevaCuota });
      if (!aplicado && campoAutocalculado === 'plazo') {
        setPlazoMeses('');
        setCampoAutocalculado(null);
        setAvisoRecalculo(null);
      } else if (!aplicado) {
        setAvisoRecalculo(null);
      }
      return;
    }

    if (campoAutocalculado === 'cuota') {
      setCampoAutocalculado(null);
    }
    setAvisoRecalculo(null);
    sincronizarReferenciaManual({ cuotaTxt: nuevaCuota });
  };

  const manejarCambioTasa = (nuevaTasa) => {
    setTasaAnualNominal(nuevaTasa);
    if (campoAutocalculado === 'plazo' && cuota !== '') {
      sugerirPlazoDesdeCuota({ tasaTxt: nuevaTasa });
      return;
    }
    if (campoAutocalculado === 'cuota' && plazoMeses !== '') {
      sugerirCuotaDesdePlazo({ tasaTxt: nuevaTasa });
      return;
    }
    setAvisoRecalculo(null);
    sincronizarReferenciaManual({ tasaTxt: nuevaTasa });
  };

  const manejarCambioPlazo = (nuevoPlazo) => {
    ultimoCampoPlanRef.current = 'plazo';
    setPlazoMeses(nuevoPlazo);

    if (nuevoPlazo === '') {
      if (campoAutocalculado === 'cuota') {
        setCuota('');
        setCampoAutocalculado(null);
      } else if (campoAutocalculado === 'plazo') {
        setCampoAutocalculado(null);
      }
      setAvisoRecalculo(null);
      return;
    }

    if (cuota === '' || campoAutocalculado === 'cuota') {
      const aplicado = sugerirCuotaDesdePlazo({ plazoTxt: nuevoPlazo });
      if (!aplicado && campoAutocalculado === 'cuota') {
        setCuota('');
        setCampoAutocalculado(null);
        setAvisoRecalculo(null);
      } else if (!aplicado) {
        setAvisoRecalculo(null);
      }
      return;
    }

    // Usuario edita manualmente el plazo que habia sido autocalculado -> toma el control manual
    if (campoAutocalculado === 'plazo') {
      setCampoAutocalculado(null);
      setAvisoRecalculo(null);
      sincronizarReferenciaManual({ plazoTxt: nuevoPlazo });
      return;
    }

    const tieneTasaRef =
      parsearTasaExplicita(tasaAnualNominal) !== null ||
      esTasaValida(referenciaFinancieraRef.current?.tasaAnualReferencia);
    if (!tieneTasaRef) {
      sincronizarReferenciaManual({ plazoTxt: nuevoPlazo });
      return;
    }
    recalcularCuotaParaCambio({
      plazoObjetivoTxt: nuevoPlazo,
      periodicidadObjetivo: periodicidad,
    });
  };

  const manejarCambioPeriodicidad = (nuevaPer) => {
    setPeriodicidad(nuevaPer);
    if (campoAutocalculado === 'plazo' && cuota !== '') {
      sugerirPlazoDesdeCuota({ perVal: nuevaPer });
      return;
    }
    if (campoAutocalculado === 'cuota' && plazoMeses !== '') {
      sugerirCuotaDesdePlazo({ perVal: nuevaPer });
      return;
    }
    const tieneTasaRef =
      parsearTasaExplicita(tasaAnualNominal) !== null ||
      esTasaValida(referenciaFinancieraRef.current?.tasaAnualReferencia);
    if (!tieneTasaRef) {
      sincronizarReferenciaManual({ perVal: nuevaPer });
      return;
    }
    recalcularCuotaParaCambio({
      plazoObjetivoTxt: plazoMeses,
      periodicidadObjetivo: nuevaPer,
    });
  };

  const manejarAjustarPlazoCoherente = () => {
    if (!sugerenciasCoherencia || !sugerenciasCoherencia.plazoSugerido) {
      return;
    }
    const plazoSugerido = sugerenciasCoherencia.plazoSugerido;
    const cuotaActualNum = parsearNumeroFormateado(cuota);
    setPlazoMeses(String(plazoSugerido));
    setCampoAutocalculado(null);
    setAvisoRecalculo({
      tipo: 'auto_plazo',
      plazoNuevo: plazoSugerido,
      cuotaSugerida: cuotaActualNum || 0,
      moneda: normalizarMoneda(moneda),
    });
  };

  const manejarRecalcularCuotaCoherente = () => {
    const precioNum = parsearNumeroFormateado(precioContado);
    const primaNum = prima === '' ? 0 : parsearNumeroFormateado(prima);
    const plazoNum = parsearNumeroFormateado(plazoMeses);
    if (
      precioNum === null ||
      precioNum <= 0 ||
      primaNum === null ||
      primaNum < 0 ||
      primaNum >= precioNum ||
      plazoNum === null ||
      plazoNum < 1
    ) {
      return;
    }

    const tasaExplicita = parsearTasaExplicita(tasaAnualNominal);
    const tasaGuardada = esTasaValida(referenciaFinancieraRef.current?.tasaAnualReferencia)
      ? Number(referenciaFinancieraRef.current.tasaAnualReferencia)
      : null;

    let tasaObjetivo = 0;
    let tipoAviso = 'coherencia_minima';
    if (tasaExplicita !== null) {
      tasaObjetivo = tasaExplicita;
      tipoAviso = 'coherencia_tasa';
    } else if (tasaGuardada !== null) {
      tasaObjetivo = tasaGuardada;
      tipoAviso = 'coherencia_tasa';
    }

    const montoFinanciado = precioNum - primaNum;
    const res = calcularCuotaPorPlazo({
      montoFinanciado,
      tasaAnualNominal: tasaObjetivo,
      plazoMeses: plazoNum,
      periodicidad,
    });
    if (!res) return;

    const cuotaPrevia = parsearNumeroFormateado(cuota);
    const plazoEntero = Math.round(plazoNum);
    setCuota(String(res.cuota));
    setCampoAutocalculado(null);
    referenciaFinancieraRef.current = {
      tasaAnualReferencia: tasaObjetivo,
      plazoBase: plazoEntero,
      periodicidadBase: periodicidad,
      cuotaBase: res.cuota,
    };

    if (cuotaPrevia !== null && cuotaPrevia > 0) {
      const nActual = calcularNumeroCuotas(plazoEntero, periodicidad);
      setAvisoRecalculo({
        tipo: tipoAviso,
        plazoActual: plazoEntero,
        plazoAnterior: plazoEntero,
        plazoNuevo: plazoEntero,
        periodicidadAnterior: periodicidad,
        periodicidadNueva: periodicidad,
        cuotaAnterior: cuotaPrevia,
        cuotaNueva: res.cuota,
        costoTotalAnterior: Number((primaNum + cuotaPrevia * nActual).toFixed(2)),
        costoTotalNuevo: Number((primaNum + res.cuota * res.numeroCuotas).toFixed(2)),
        moneda: normalizarMoneda(moneda),
        tasaReferencia: tasaObjetivo,
      });
    }
  };

  const requiereValidar = (campo) =>
    confianzaCampos?.[campo] === 'baja' || camposFaltantes.includes(campo);

  const manejarSubmit = async (e) => {
    e.preventDefault();
    setErrorForm('');
    if (primaSuperaContado) {
      return;
    }

    const precioNum = parsearNumeroFormateado(precioContado);
    const primaNum = prima === '' ? 0 : parsearNumeroFormateado(prima);
    const cuotaNum = parsearNumeroFormateado(cuota);
    const plazoNum = parsearNumeroFormateado(plazoMeses);
    const tasaNum = tasaAnualNominal !== '' ? parsearNumeroFormateado(tasaAnualNominal) : null;
    const tasaEscNum =
      tieneEscalonada && tasaEscalonadaAnual !== ''
        ? parsearNumeroFormateado(tasaEscalonadaAnual)
        : null;
    const mesEscNum =
      tieneEscalonada && mesInicioEscalonada !== ''
        ? parsearNumeroFormateado(mesInicioEscalonada)
        : null;

    if (!nombreProducto.trim() || nombreProducto.trim().length < 2) {
      setErrorForm(t('escaner.form.errorProducto'));
      return;
    }
    if (precioNum === null || precioNum <= 0) {
      setErrorForm(t('escaner.form.errorPrecio'));
      return;
    }
    if (primaNum === null || primaNum < 0 || primaNum >= precioNum) {
      setErrorForm(t('escaner.form.errorPrima'));
      return;
    }
    if (cuotaNum === null || cuotaNum <= 0) {
      setErrorForm(t('escaner.form.errorCuota'));
      return;
    }
    if (plazoNum === null || !Number.isInteger(plazoNum) || plazoNum <= 0) {
      setErrorForm(t('escaner.form.errorPlazo'));
      return;
    }
    if (tieneEscalonada) {
      if (tasaEscNum === null || tasaEscNum < 0) {
        setErrorForm(t('escaner.form.errorTasaEscalonada'));
        return;
      }
      if (mesEscNum === null || !Number.isInteger(mesEscNum) || mesEscNum <= 1 || mesEscNum >= plazoNum) {
        setErrorForm(t('escaner.form.errorMesEscalonada'));
        return;
      }
    }

    const payload = {
      nombre_producto: nombreProducto.trim(),
      comercio_nombre: comercioNombre.trim() || null,
      cedula_juridica: cedulaJuridica.trim() || null,
      moneda: normalizarMoneda(moneda),
      precio_contado: precioNum,
      prima: primaNum,
      cuota: cuotaNum,
      periodicidad,
      plazo_meses: plazoNum,
      tasa_anual_nominal: tasaNum,
      tiene_tasa_escalonada: tieneEscalonada,
      tasa_escalonada_anual: tieneEscalonada ? tasaEscNum : null,
      mes_inicio_escalonada: tieneEscalonada ? mesEscNum : null,
    };

    const enviarFormulario = onEnviar || onCalcular;
    try {
      if (typeof enviarFormulario === 'function') {
        await enviarFormulario(payload);
      }
    } catch (err) {
      setErrorForm(err?.mensaje || t('escaner.form.errorCalculo'));
    }
  };

  return (
    <form onSubmit={manejarSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {errorForm && <div className="alert alert-error">{errorForm}</div>}

      <div className="form-grid">
        <div className="field">
          <label className="field-label" htmlFor="conf-producto">
            {t('escaner.form.producto')}
          </label>
          <input
            id="conf-producto"
            className="input"
            value={nombreProducto}
            onChange={(e) => setNombreProducto(e.target.value)}
            placeholder={t('escaner.form.placeholderProducto')}
            required
          />
          {requiereValidar('nombre_producto') && <DatoPorValidarBadge detalle={t('escaner.form.confirmeCampo')} />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-comercio">
            {t('escaner.form.comercio')}
          </label>
          <input
            id="conf-comercio"
            className="input"
            value={comercioNombre}
            onChange={(e) => setComercioNombre(e.target.value)}
            placeholder={t('escaner.form.placeholderComercio')}
          />
          <span className="field-help">{t('escaner.form.ayudaOpcional')}</span>
          {requiereValidar('comercio_nombre') && <DatoPorValidarBadge detalle={t('escaner.form.confirmeCampo')} />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-cedula-jur">
            {t('escaner.form.cedulaJuridica')}
          </label>
          <input
            id="conf-cedula-jur"
            ref={cedulaInputRef}
            className="input font-mono"
            value={cedulaJuridica}
            onChange={(e) => setCedulaJuridica(e.target.value)}
            placeholder={t('escaner.form.placeholderCedulaJuridica')}
          />
          <span className="field-help">{t('escaner.form.ayudaCedulaJuridica')}</span>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-moneda">
            {t('escaner.form.moneda')}
          </label>
          <select
            id="conf-moneda"
            className="select"
            value={moneda}
            onChange={(e) => {
              const nuevaMoneda = normalizarMoneda(e.target.value);
              setMoneda(nuevaMoneda);
              setAvisoRecalculo((prev) => (prev ? { ...prev, moneda: nuevaMoneda } : null));
            }}
          >
            <option value="CRC">{t('escaner.form.monedaCrc')}</option>
            <option value="USD">{t('escaner.form.monedaUsd')}</option>
          </select>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-precio">
            {t('escaner.form.precioContado')}
          </label>
          <MontoInput
            id="conf-precio"
            value={precioContado}
            onChange={manejarCambioPrecio}
            placeholder={t('escaner.form.placeholderPrecio')}
            required
          />
          {requiereValidar('precio_contado') && <DatoPorValidarBadge detalle={t('escaner.form.confirmeCampo')} />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-prima">
            {t('escaner.form.prima')}
          </label>
          <MontoInput
            id="conf-prima"
            value={prima}
            onChange={manejarCambioPrima}
            placeholder={t('escaner.form.placeholderPrima')}
          />
          {requiereValidar('prima') && <DatoPorValidarBadge detalle={t('escaner.form.confirmeCampo')} />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-cuota">
            {t('escaner.form.cuota')}
          </label>
          <MontoInput
            id="conf-cuota"
            value={cuota}
            onChange={manejarCambioCuota}
            onFocus={(e) => {
              if (campoAutocalculado === 'cuota') e.target.select();
            }}
            placeholder={t('escaner.form.placeholderCuota')}
            required
          />
          {requiereValidar('cuota') && <DatoPorValidarBadge detalle={t('escaner.form.confirmeCampo')} />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-periodicidad">
            {t('escaner.form.periodicidad')}
          </label>
          <select
            id="conf-periodicidad"
            className="select"
            value={periodicidad}
            onChange={(e) => manejarCambioPeriodicidad(e.target.value)}
          >
            <option value="mensual">{t('escaner.periodicidad.mensual')}</option>
            <option value="quincenal">{t('escaner.periodicidad.quincenal')}</option>
            <option value="semanal">{t('escaner.periodicidad.semanal')}</option>
          </select>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-plazo">
            {t('escaner.form.plazo')}
          </label>
          <MontoInput
            id="conf-plazo"
            permitirDecimales={false}
            usarSeparadorMiles={false}
            maxDigitos={3}
            maxValor={480}
            value={plazoMeses}
            onChange={manejarCambioPlazo}
            onFocus={(e) => {
              if (campoAutocalculado === 'plazo') e.target.select();
            }}
            placeholder={t('escaner.form.placeholderPlazo')}
            required
          />
          <span className="field-help">{t('escaner.plazoAyudaMax')}</span>
          {requiereValidar('plazo_meses') && <DatoPorValidarBadge detalle={t('escaner.form.confirmeCampo')} />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-tasa">
            {t('escaner.form.tasa')}
          </label>
          <input
            id="conf-tasa"
            type="number"
            step="0.01"
            min="0"
            max="500"
            className="input font-mono"
            value={tasaAnualNominal}
            onChange={(e) => manejarCambioTasa(e.target.value)}
            placeholder={t('escaner.form.placeholderTasa')}
          />
          <span className="field-help">{t('escaner.form.ayudaTasa')}</span>
        </div>
      </div>

      {primaSuperaContado && (
        <div className="alerta-coherencia-cuota" role="alert">
          <div className="recalculo-cuota-head">
            <AlertTriangle size={16} aria-hidden="true" style={{ color: 'var(--dti-riesgo-alto)', flexShrink: 0 }} />
            <strong>{t('escaner.primaInvalida.titulo')}</strong>
          </div>
          <p className="recalculo-cuota-texto">
            {t('escaner.primaInvalida.detalle')
              .replace('{prima}', formatearMoneda(validacionPrimaContado.primaNum, moneda))
              .replace('{contado}', formatearMoneda(validacionPrimaContado.contadoNum, moneda))}
          </p>
        </div>
      )}

      {avisoRecalculo && (
        <div
          className="recalculo-cuota-banner"
          role={
            avisoRecalculo.tipo === 'auto_plazo' || avisoRecalculo.tipo === 'auto_cuota'
              ? undefined
              : 'status'
          }
          aria-live="polite"
        >
          <div className="recalculo-cuota-head">
            <RefreshCw size={16} aria-hidden="true" style={{ color: 'var(--ac)', flexShrink: 0 }} />
            <strong>
              {avisoRecalculo.tipo === 'auto_plazo'
                ? t('escaner.recalculo.tituloAutoPlazo')
                : avisoRecalculo.tipo === 'auto_cuota'
                  ? t('escaner.recalculo.tituloAutoCuota')
                  : avisoRecalculo.tipo === 'coherencia_tasa'
                    ? t('escaner.recalculo.tituloCoherenciaTasa')
                    : avisoRecalculo.tipo === 'coherencia_minima'
                      ? t('escaner.recalculo.tituloCoherenciaMinima')
                      : t('escaner.recalculo.titulo')}
            </strong>
          </div>
          <p className="recalculo-cuota-texto">
            {avisoRecalculo.tipo === 'auto_plazo'
              ? t('escaner.recalculo.detalleAutoPlazo')
                  .replace('{cuota}', formatearMoneda(avisoRecalculo.cuotaSugerida, avisoRecalculo.moneda))
                  .replace('{plazo}', String(avisoRecalculo.plazoNuevo))
              : avisoRecalculo.tipo === 'auto_cuota'
                ? t('escaner.recalculo.detalleAutoCuota')
                    .replace('{plazo}', String(avisoRecalculo.plazoNuevo))
                    .replace('{cuota}', formatearMoneda(avisoRecalculo.cuotaSugerida, avisoRecalculo.moneda))
                : avisoRecalculo.tipo === 'coherencia_tasa'
                  ? t('escaner.recalculo.detalleCoherenciaTasa')
                      .replace('{plazo}', String(avisoRecalculo.plazoActual))
                      .replace('{cuotaAnterior}', formatearMoneda(avisoRecalculo.cuotaAnterior, avisoRecalculo.moneda))
                      .replace('{cuotaNueva}', formatearMoneda(avisoRecalculo.cuotaNueva, avisoRecalculo.moneda))
                  : avisoRecalculo.tipo === 'coherencia_minima'
                    ? t('escaner.recalculo.detalleCoherenciaMinima')
                        .replace('{plazo}', String(avisoRecalculo.plazoActual))
                        .replace('{cuotaAnterior}', formatearMoneda(avisoRecalculo.cuotaAnterior, avisoRecalculo.moneda))
                        .replace('{cuotaNueva}', formatearMoneda(avisoRecalculo.cuotaNueva, avisoRecalculo.moneda))
                    : avisoRecalculo.tipo === 'periodicidad'
                      ? t('escaner.recalculo.detallePeriodicidad')
                          .replace(
                            '{periodicidadAnterior}',
                            t(`escaner.periodicidad.${avisoRecalculo.periodicidadAnterior}`)
                          )
                          .replace(
                            '{periodicidadNueva}',
                            t(`escaner.periodicidad.${avisoRecalculo.periodicidadNueva}`)
                          )
                          .replace('{plazoNuevo}', String(avisoRecalculo.plazoNuevo))
                          .replace('{cuotaAnterior}', formatearMoneda(avisoRecalculo.cuotaAnterior, avisoRecalculo.moneda))
                          .replace('{cuotaNueva}', formatearMoneda(avisoRecalculo.cuotaNueva, avisoRecalculo.moneda))
                      : t('escaner.recalculo.detallePlazo')
                          .replace('{plazoAnterior}', String(avisoRecalculo.plazoAnterior))
                          .replace('{plazoNuevo}', String(avisoRecalculo.plazoNuevo))
                          .replace('{cuotaAnterior}', formatearMoneda(avisoRecalculo.cuotaAnterior, avisoRecalculo.moneda))
                          .replace('{cuotaNueva}', formatearMoneda(avisoRecalculo.cuotaNueva, avisoRecalculo.moneda))}
          </p>
          {avisoRecalculo.tipo !== 'auto_plazo' && avisoRecalculo.tipo !== 'auto_cuota' && (
            <p className="recalculo-cuota-texto">
              {t('escaner.recalculo.detalleCosto')
                .replace('{costoAnterior}', formatearMoneda(avisoRecalculo.costoTotalAnterior, avisoRecalculo.moneda))
                .replace('{costoNuevo}', formatearMoneda(avisoRecalculo.costoTotalNuevo, avisoRecalculo.moneda))}
            </p>
          )}
          <p className="field-help" style={{ margin: 0 }}>
            {t('escaner.recalculo.notaManual')}
          </p>
        </div>
      )}

      {coherenciaCuota && !coherenciaCuota.valida && (
        <div className="alerta-coherencia-cuota" role="alert">
          <div className="recalculo-cuota-head">
            <AlertTriangle size={16} aria-hidden="true" style={{ color: 'var(--dti-riesgo-alto)', flexShrink: 0 }} />
            <strong>{t('escaner.coherencia.titulo')}</strong>
          </div>
          <p className="recalculo-cuota-texto">
            {t('escaner.coherencia.detalle')
              .replace('{totalCuotas}', formatearMoneda(coherenciaCuota.totalCuotas, moneda))
              .replace('{montoFinanciado}', formatearMoneda(coherenciaCuota.montoFinanciado, moneda))}
          </p>
          <div className="alerta-coherencia-actions">
            {sugerenciasCoherencia?.plazoSugerido && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={manejarAjustarPlazoCoherente}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>
                  {t('escaner.coherencia.btnAjustarPlazo').replace(
                    '{plazo}',
                    String(sugerenciasCoherencia.plazoSugerido)
                  )}
                </span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={manejarRecalcularCuotaCoherente}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>
                {sugerenciasCoherencia?.cuotaSugerida
                  ? t('escaner.coherencia.btnAjustarCuota').replace(
                      '{cuota}',
                      formatearMoneda(sugerenciasCoherencia.cuotaSugerida, moneda)
                    )
                  : t('escaner.coherencia.btnRecalcular')}
              </span>
            </button>
          </div>
        </div>
      )}

      {vistaPreviaOferta &&
        (!avisoRecalculo ||
          avisoRecalculo.tipo === 'auto_plazo' ||
          avisoRecalculo.tipo === 'auto_cuota') &&
        !primaSuperaContado && (
        <div
          className="resumen-previo-oferta"
          data-nivel={vistaPreviaOferta.nivelConsejo}
          role="status"
          aria-live="polite"
        >
          <div className="resumen-previo-head">
            <div className="recalculo-cuota-head">
              {vistaPreviaOferta.nivelConsejo === 'sin_recargo' ? (
                <CheckCircle2 size={17} aria-hidden="true" className="resumen-previo-icono" />
              ) : vistaPreviaOferta.nivelConsejo === 'moderado' ? (
                <Info size={17} aria-hidden="true" className="resumen-previo-icono" />
              ) : vistaPreviaOferta.nivelConsejo === 'elevado' ? (
                <AlertTriangle size={17} aria-hidden="true" className="resumen-previo-icono" />
              ) : (
                <ShieldAlert size={17} aria-hidden="true" className="resumen-previo-icono" />
              )}
              <strong>{t('escaner.vistaPrevia.titulo')}</strong>
            </div>
            <span className="resumen-previo-badge" data-nivel={vistaPreviaOferta.nivelConsejo}>
              {vistaPreviaOferta.nivelConsejo === 'sin_recargo'
                ? t('escaner.vistaPrevia.badgeSinRecargo')
                : vistaPreviaOferta.nivelConsejo === 'moderado'
                  ? t('escaner.vistaPrevia.badgeModerado')
                  : vistaPreviaOferta.nivelConsejo === 'elevado'
                    ? t('escaner.vistaPrevia.badgeElevado')
                    : t('escaner.vistaPrevia.badgeMuyAlto')}
            </span>
          </div>
          <div className="resumen-previo-grid">
            <div className="resumen-previo-item">
              <span className="field-help">{t('escaner.vistaPrevia.montoFinanciar')}</span>
              <span className="font-mono tabular-nums resumen-previo-cifra">
                {formatearMoneda(vistaPreviaOferta.capitalFinanciado, vistaPreviaOferta.moneda)}
              </span>
            </div>
            <div className="resumen-previo-item">
              <span className="field-help">{t('escaner.vistaPrevia.interesesEstimados')}</span>
              <span
                className={
                  vistaPreviaOferta.interesesEstimados > 0
                    ? 'font-mono tabular-nums resumen-previo-cifra resumen-previo-valor-interes'
                    : 'font-mono tabular-nums resumen-previo-cifra'
                }
              >
                {formatearMoneda(
                  vistaPreviaOferta.interesesEstimados !== undefined &&
                    vistaPreviaOferta.interesesEstimados !== null
                    ? vistaPreviaOferta.interesesEstimados
                    : 0,
                  vistaPreviaOferta.moneda
                )}
              </span>
            </div>
            <div className="resumen-previo-item">
              <span className="field-help">{t('escaner.vistaPrevia.costoTotal')}</span>
              <span className="font-mono tabular-nums resumen-previo-cifra">
                {formatearMoneda(vistaPreviaOferta.costoTotalEstimado, vistaPreviaOferta.moneda)}
              </span>
            </div>
            <div className="resumen-previo-item">
              <span className="field-help">{t('escaner.vistaPrevia.tasaAproximada')}</span>
              <span className="font-mono tabular-nums resumen-previo-cifra">
                {formatearPorcentaje(vistaPreviaOferta.tasaAproximada)}
              </span>
            </div>
          </div>
          <p className="resumen-previo-consejo">
            {(vistaPreviaOferta.nivelConsejo === 'sin_recargo'
              ? t('escaner.vistaPrevia.consejoSinRecargo')
              : vistaPreviaOferta.nivelConsejo === 'moderado'
                ? t('escaner.vistaPrevia.consejoModerado')
                : vistaPreviaOferta.nivelConsejo === 'elevado'
                  ? t('escaner.vistaPrevia.consejoElevado')
                  : t('escaner.vistaPrevia.consejoMuyAlto')
            )
              .replace(
                '{intereses}',
                formatearMoneda(vistaPreviaOferta.interesesEstimados, vistaPreviaOferta.moneda)
              )
              .replace('{plazo}', String(vistaPreviaOferta.plazoMesesNum))}
          </p>
          <div className="resumen-previo-acciones">
            <strong className="resumen-previo-acciones-titulo">
              {t('escaner.vistaPrevia.accionesTitulo')}
            </strong>
            <ul className="resumen-previo-lista">
              {vistaPreviaOferta.nivelConsejo === 'muy_alto' ||
              vistaPreviaOferta.nivelConsejo === 'elevado' ? (
                <>
                  {vistaPreviaOferta.cuotaSinInteres !== null && (
                    <li>
                      {t('escaner.vistaPrevia.accionVerificarCuota')
                        .replace(
                          '{cuota}',
                          formatearMoneda(vistaPreviaOferta.cuotaActual, vistaPreviaOferta.moneda)
                        )
                        .replace('{plazo}', String(vistaPreviaOferta.plazoMesesNum))
                        .replace(
                          '{cuotaSinInteres}',
                          formatearMoneda(vistaPreviaOferta.cuotaSinInteres, vistaPreviaOferta.moneda)
                        )}
                    </li>
                  )}
                  <li>
                    {t('escaner.vistaPrevia.accionAlternativaContado')
                      .replace(
                        '{montoFinanciar}',
                        formatearMoneda(vistaPreviaOferta.capitalFinanciado, vistaPreviaOferta.moneda)
                      )
                      .replace(
                        '{intereses}',
                        formatearMoneda(vistaPreviaOferta.interesesEstimados, vistaPreviaOferta.moneda)
                      )}
                  </li>
                  <li>{t('escaner.vistaPrevia.accionConfirmarComparar')}</li>
                </>
              ) : vistaPreviaOferta.nivelConsejo === 'moderado' ? (
                <>
                  <li>
                    {t('escaner.vistaPrevia.accionModeradoPrima').replace(
                      '{intereses}',
                      formatearMoneda(vistaPreviaOferta.interesesEstimados, vistaPreviaOferta.moneda)
                    )}
                  </li>
                  <li>{t('escaner.vistaPrevia.accionModeradoComparar')}</li>
                </>
              ) : (
                <li>
                  {t('escaner.vistaPrevia.accionSinRecargoPresupuesto').replace(
                    '{cuota}',
                    formatearMoneda(vistaPreviaOferta.cuotaActual, vistaPreviaOferta.moneda)
                  )}
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      <div className="surface-2" style={{ padding: '1rem' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontWeight: 600, fontSize: '0.9rem' }}>
          <input
            type="checkbox"
            checked={tieneEscalonada}
            onChange={(e) => setTieneEscalonada(e.target.checked)}
          />
          <span>{t('escaner.form.tieneEscalonada')}</span>
        </label>

        {tieneEscalonada && (
          <div className="form-grid" style={{ marginTop: '1rem' }}>
            <div className="field">
              <label className="field-label" htmlFor="conf-tasa-esc">
                {t('escaner.form.tasaEscalonada')}
              </label>
              <input
                id="conf-tasa-esc"
                type="number"
                step="0.01"
                min="0"
                max="500"
                className="input font-mono"
                value={tasaEscalonadaAnual}
                onChange={(e) => setTasaEscalonadaAnual(e.target.value)}
                placeholder={t('escaner.form.placeholderTasaEscalonada')}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="conf-mes-esc">
                {t('escaner.form.mesEscalonada')}
              </label>
              <MontoInput
                id="conf-mes-esc"
                permitirDecimales={false}
                usarSeparadorMiles={false}
                maxDigitos={3}
                maxValor={
                  parsearNumeroFormateado(plazoMeses) !== null &&
                  Number.isInteger(parsearNumeroFormateado(plazoMeses)) &&
                  parsearNumeroFormateado(plazoMeses) >= 3
                    ? Math.min(480, parsearNumeroFormateado(plazoMeses) - 1)
                    : 480
                }
                value={mesInicioEscalonada}
                onChange={setMesInicioEscalonada}
                placeholder={t('escaner.form.placeholderMesEscalonada')}
              />
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '0.65rem' }}>
        {typeof onCancelar === 'function' && (
          <button type="button" className="btn btn-secondary" onClick={onCancelar} disabled={estaEnviando}>
            {t('analisis.editar.cancelar')}
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={estaEnviando || primaSuperaContado}>
          {estaEnviando
            ? esModoEdicion
              ? t('analisis.editar.guardando')
              : t('escaner.form.calculando')
            : textoBotonEnviar || (esModoEdicion ? t('analisis.editar.guardar') : t('escaner.form.enviar'))}
        </button>
      </div>
    </form>
  );
}
