import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import DatoPorValidarBadge from './DatoPorValidarBadge';
import MontoInput from './MontoInput';
import { usePreferences } from '../hooks/usePreferences';
import {
  calcularCuotaPorPlazo,
  calcularNumeroCuotas,
  despejarTasaAnualImplicita,
  verificarCoherenciaCuota,
} from '../utils/calculoCuotaCliente';
import {
  formatearMoneda,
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
}) {
  const { t } = usePreferences();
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
  const [errorForm, setErrorForm] = useState('');

  const referenciaFinancieraRef = useRef({
    tasaAnualReferencia: null,
    plazoBase: null,
    periodicidadBase: 'mensual',
    cuotaBase: null,
  });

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

  const manejarCambioPrecio = (nuevoPrecio) => {
    setPrecioContado(nuevoPrecio);
    setAvisoRecalculo(null);
    sincronizarReferenciaManual({ precioTxt: nuevoPrecio });
  };

  const manejarCambioPrima = (nuevaPrima) => {
    setPrima(nuevaPrima);
    setAvisoRecalculo(null);
    sincronizarReferenciaManual({ primaTxt: nuevaPrima });
  };

  const manejarCambioCuota = (nuevaCuota) => {
    setCuota(nuevaCuota);
    setAvisoRecalculo(null);
    sincronizarReferenciaManual({ cuotaTxt: nuevaCuota });
  };

  const manejarCambioTasa = (nuevaTasa) => {
    setTasaAnualNominal(nuevaTasa);
    setAvisoRecalculo(null);
    sincronizarReferenciaManual({ tasaTxt: nuevaTasa });
  };

  const manejarCambioPlazo = (nuevoPlazo) => {
    recalcularCuotaParaCambio({
      plazoObjetivoTxt: nuevoPlazo,
      periodicidadObjetivo: periodicidad,
    });
    setPlazoMeses(nuevoPlazo);
  };

  const manejarCambioPeriodicidad = (nuevaPer) => {
    recalcularCuotaParaCambio({
      plazoObjetivoTxt: plazoMeses,
      periodicidadObjetivo: nuevaPer,
    });
    setPeriodicidad(nuevaPer);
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
      setErrorForm('Indique el nombre del producto o crédito con al menos 2 caracteres.');
      return;
    }
    if (precioNum === null || precioNum <= 0) {
      setErrorForm('El precio de contado debe ser mayor a cero.');
      return;
    }
    if (primaNum === null || primaNum < 0 || primaNum >= precioNum) {
      setErrorForm('La prima debe ser igual o mayor a cero y menor al precio de contado.');
      return;
    }
    if (cuotaNum === null || cuotaNum <= 0) {
      setErrorForm('El monto de la cuota debe ser mayor a cero.');
      return;
    }
    if (plazoNum === null || !Number.isInteger(plazoNum) || plazoNum <= 0) {
      setErrorForm('El plazo en meses debe ser un número entero positivo.');
      return;
    }
    if (tieneEscalonada) {
      if (tasaEscNum === null || tasaEscNum < 0) {
        setErrorForm('Indique la tasa anual escalonada posterior al período promocional.');
        return;
      }
      if (mesEscNum === null || !Number.isInteger(mesEscNum) || mesEscNum <= 1 || mesEscNum >= plazoNum) {
        setErrorForm('El mes de cambio de tasa debe ser mayor a 1 y menor al plazo total.');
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
      setErrorForm(err?.mensaje || 'No se pudo completar el cálculo financiero.');
    }
  };

  return (
    <form onSubmit={manejarSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {errorForm && <div className="alert alert-error">{errorForm}</div>}

      <div className="form-grid">
        <div className="field">
          <label className="field-label" htmlFor="conf-producto">
            Nombre del producto o crédito
          </label>
          <input
            id="conf-producto"
            className="input"
            value={nombreProducto}
            onChange={(e) => setNombreProducto(e.target.value)}
            placeholder="Ej. Refrigeradora 14 pies"
            required
          />
          {requiereValidar('nombre_producto') && <DatoPorValidarBadge detalle="Confirme este campo" />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-comercio">
            Comercio
          </label>
          <input
            id="conf-comercio"
            className="input"
            value={comercioNombre}
            onChange={(e) => setComercioNombre(e.target.value)}
            placeholder="Ej. Comercial del Valle"
          />
          <span className="field-help">Opcional.</span>
          {requiereValidar('comercio_nombre') && <DatoPorValidarBadge detalle="Confirme este campo" />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-cedula-jur">
            Cédula jurídica del comercio
          </label>
          <input
            id="conf-cedula-jur"
            className="input font-mono"
            value={cedulaJuridica}
            onChange={(e) => setCedulaJuridica(e.target.value)}
            placeholder="Ej. 3-101-000000"
          />
          <span className="field-help">Opcional · permite consultar su situación tributaria en Hacienda.</span>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-moneda">
            Moneda de la oferta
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
            <option value="CRC">Colones · CRC</option>
            <option value="USD">Dólares · USD</option>
          </select>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-precio">
            Precio de contado
          </label>
          <MontoInput
            id="conf-precio"
            value={precioContado}
            onChange={manejarCambioPrecio}
            placeholder="Ej. 650,000"
            required
          />
          {requiereValidar('precio_contado') && <DatoPorValidarBadge detalle="Confirme este campo" />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-prima">
            Prima inicial
          </label>
          <MontoInput
            id="conf-prima"
            value={prima}
            onChange={manejarCambioPrima}
            placeholder="Ej. 0"
          />
          {requiereValidar('prima') && <DatoPorValidarBadge detalle="Confirme este campo" />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-cuota">
            Monto de cada cuota
          </label>
          <MontoInput
            id="conf-cuota"
            value={cuota}
            onChange={manejarCambioCuota}
            placeholder="Ej. 32,000"
            required
          />
          {requiereValidar('cuota') && <DatoPorValidarBadge detalle="Confirme este campo" />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-periodicidad">
            Periodicidad de pago
          </label>
          <select
            id="conf-periodicidad"
            className="select"
            value={periodicidad}
            onChange={(e) => manejarCambioPeriodicidad(e.target.value)}
          >
            <option value="mensual">Mensual</option>
            <option value="quincenal">Quincenal</option>
            <option value="semanal">Semanal</option>
          </select>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-plazo">
            Plazo total en meses
          </label>
          <MontoInput
            id="conf-plazo"
            permitirDecimales={false}
            value={plazoMeses}
            onChange={manejarCambioPlazo}
            placeholder="Ej. 24"
            required
          />
          {requiereValidar('plazo_meses') && <DatoPorValidarBadge detalle="Confirme este campo" />}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conf-tasa">
            Tasa anual nominal en porcentaje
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
            placeholder="Vacío para cálculo automático"
          />
          <span className="field-help">Si la etiqueta omite la tasa, calcularemos automáticamente la tasa real de su crédito.</span>
        </div>
      </div>

      {avisoRecalculo && (
        <div className="recalculo-cuota-banner" role="status" aria-live="polite">
          <div className="recalculo-cuota-head">
            <RefreshCw size={16} aria-hidden="true" style={{ color: 'var(--ac)', flexShrink: 0 }} />
            <strong>
              {avisoRecalculo.tipo === 'coherencia_tasa'
                ? t('escaner.recalculo.tituloCoherenciaTasa')
                : avisoRecalculo.tipo === 'coherencia_minima'
                  ? t('escaner.recalculo.tituloCoherenciaMinima')
                  : t('escaner.recalculo.titulo')}
            </strong>
          </div>
          <p className="recalculo-cuota-texto">
            {avisoRecalculo.tipo === 'coherencia_tasa'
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
          <p className="recalculo-cuota-texto">
            {t('escaner.recalculo.detalleCosto')
              .replace('{costoAnterior}', formatearMoneda(avisoRecalculo.costoTotalAnterior, avisoRecalculo.moneda))
              .replace('{costoNuevo}', formatearMoneda(avisoRecalculo.costoTotalNuevo, avisoRecalculo.moneda))}
          </p>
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
            <button
              type="button"
              className="btn btn-secondary"
              onClick={manejarRecalcularCuotaCoherente}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>{t('escaner.coherencia.btnRecalcular')}</span>
            </button>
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
          <span>Esta oferta incluye tasa promocional inicial y salto de tasa posterior</span>
        </label>

        {tieneEscalonada && (
          <div className="form-grid" style={{ marginTop: '1rem' }}>
            <div className="field">
              <label className="field-label" htmlFor="conf-tasa-esc">
                Tasa anual escalonada posterior en porcentaje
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
                placeholder="Ej. 38"
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="conf-mes-esc">
                Mes en que inicia la tasa escalonada
              </label>
              <input
                id="conf-mes-esc"
                type="number"
                min="2"
                step="1"
                className="input font-mono"
                value={mesInicioEscalonada}
                onChange={(e) => setMesInicioEscalonada(e.target.value)}
                placeholder="Ej. 7"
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
        <button type="submit" className="btn btn-primary" disabled={estaEnviando}>
          {estaEnviando
            ? esModoEdicion
              ? t('analisis.editar.guardando')
              : 'Calculando diagnóstico...'
            : textoBotonEnviar || (esModoEdicion ? t('analisis.editar.guardar') : 'Confirmar y calcular costo real')}
        </button>
      </div>
    </form>
  );
}
