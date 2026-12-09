import {
  formatearMoneda,
  formatearNumeroConComas,
  formatearPorcentaje,
} from './formatters';

function numeroSeguro(valor, respaldo = 0) {
  if (valor === undefined || valor === null || valor === '') {
    return respaldo;
  }
  const num = Number(valor);
  return Number.isFinite(num) ? num : respaldo;
}

function textoTraducido(t, clave) {
  return typeof t === 'function' ? t(clave) : clave;
}

function interpolarTexto(plantilla, reemplazos = {}) {
  let salida = String(plantilla ?? '');
  for (const [clave, valor] of Object.entries(reemplazos)) {
    salida = salida.split(`{${clave}}`).join(String(valor ?? ''));
  }
  return salida;
}

function construirEjemploDeudor({ estadoContexto, datos, t }) {
  const moneda = datos.moneda === 'USD' ? 'USD' : 'CRC';
  if (datos.tiene_perfil_financiero !== true) {
    return {
      titulo: textoTraducido(t, 'consejoDiario.ejemplo.tituloIlustrativo'),
      texto: interpolarTexto(textoTraducido(t, 'consejoDiario.ejemplo.deudorIlustrativo'), {
        ingresoEjemplo: formatearMoneda(800000, 'CRC'),
        limiteEjemplo: formatearMoneda(200000, 'CRC'),
      }),
      esConDatosPropios: false,
    };
  }

  const ingreso = numeroSeguro(datos.ingreso_neto, 0);
  const limite25 =
    datos.limite_saludable_25 !== undefined && datos.limite_saludable_25 !== null
      ? numeroSeguro(datos.limite_saludable_25, 0)
      : Number((ingreso * 0.25).toFixed(2));
  const cuotas = numeroSeguro(datos.cuotas_vigentes, 0);
  const margen25 =
    datos.margen_seguro_25 !== undefined && datos.margen_seguro_25 !== null
      ? numeroSeguro(datos.margen_seguro_25, 0)
      : Number(Math.max(0, limite25 - cuotas).toFixed(2));
  const exceso25 =
    datos.exceso_sobre_25 !== undefined && datos.exceso_sobre_25 !== null
      ? numeroSeguro(datos.exceso_sobre_25, 0)
      : Number(Math.max(0, cuotas - limite25).toFixed(2));
  const gastos = numeroSeguro(datos.gastos_esenciales, 0);
  const excedente =
    datos.excedente_libre !== undefined && datos.excedente_libre !== null
      ? numeroSeguro(datos.excedente_libre, 0)
      : Number((ingreso - gastos - cuotas).toFixed(2));
  const porcentaje =
    datos.porcentaje_comprometido !== undefined && datos.porcentaje_comprometido !== null
      ? numeroSeguro(datos.porcentaje_comprometido, 0)
      : ingreso > 0
        ? Number(((cuotas / ingreso) * 100).toFixed(1))
        : 0;

  const titulo = textoTraducido(t, 'consejoDiario.ejemplo.tituloPropio');

  if (estadoContexto === 'deudor_cambiario') {
    const cuotasOtra = numeroSeguro(datos.cuotas_otra_moneda, 0);
    const impacto = numeroSeguro(datos.impacto_subida_tc_20, 0);
    if (cuotasOtra > 0 && impacto > 0) {
      return {
        titulo,
        texto: interpolarTexto(textoTraducido(t, 'consejoDiario.ejemplo.deudorCambiario'), {
          cuotasOtra: formatearMoneda(cuotasOtra, datos.otra_moneda === 'CRC' ? 'CRC' : 'USD'),
          deltaTc: formatearMoneda(20, 'CRC'),
          impacto: formatearMoneda(impacto, moneda),
          margen25: formatearMoneda(margen25, moneda),
        }),
        esConDatosPropios: true,
      };
    }
    return {
      titulo,
      texto: interpolarTexto(textoTraducido(t, 'consejoDiario.ejemplo.deudorCambiarioGeneral'), {
        ingreso: formatearMoneda(ingreso, moneda),
        limite25: formatearMoneda(limite25, moneda),
        excedente: formatearMoneda(excedente, moneda),
      }),
      esConDatosPropios: true,
    };
  }

  if (estadoContexto === 'deudor_critico') {
    return {
      titulo,
      texto: interpolarTexto(textoTraducido(t, 'consejoDiario.ejemplo.deudorCritico'), {
        ingreso: formatearMoneda(ingreso, moneda),
        cuotas: formatearMoneda(cuotas, moneda),
        porcentaje: formatearPorcentaje(porcentaje, 1),
        limite25: formatearMoneda(limite25, moneda),
        exceso25: formatearMoneda(exceso25, moneda),
        excedente: formatearMoneda(excedente, moneda),
      }),
      esConDatosPropios: true,
    };
  }

  if (estadoContexto === 'deudor_atencion' || estadoContexto === 'deudor_riesgo_alto') {
    return {
      titulo,
      texto: interpolarTexto(textoTraducido(t, 'consejoDiario.ejemplo.deudorAtencion'), {
        ingreso: formatearMoneda(ingreso, moneda),
        cuotas: formatearMoneda(cuotas, moneda),
        porcentaje: formatearPorcentaje(porcentaje, 1),
        limite25: formatearMoneda(limite25, moneda),
        excedente: formatearMoneda(excedente, moneda),
      }),
      esConDatosPropios: true,
    };
  }

  if (estadoContexto === 'deudor_sin_deudas' || cuotas === 0) {
    return {
      titulo,
      texto: interpolarTexto(textoTraducido(t, 'consejoDiario.ejemplo.deudorSinDeudas'), {
        ingreso: formatearMoneda(ingreso, moneda),
        limite25: formatearMoneda(limite25, moneda),
        excedente: formatearMoneda(excedente, moneda),
      }),
      esConDatosPropios: true,
    };
  }

  return {
    titulo,
    texto: interpolarTexto(textoTraducido(t, 'consejoDiario.ejemplo.deudorSaludable'), {
      ingreso: formatearMoneda(ingreso, moneda),
      limite25: formatearMoneda(limite25, moneda),
      cuotas: formatearMoneda(cuotas, moneda),
      margen25: formatearMoneda(margen25, moneda),
    }),
    esConDatosPropios: true,
  };
}

/**
 * Construye un ejemplo numerico editorial adaptado a los datos reales del usuario
 * sin exponer informacion personal identificable.
 *
 * @param {object} params
 * @param {object|null} params.consejoDiario
 * @param {Function} params.t
 * @returns {{ titulo: string, texto: string, esConDatosPropios: boolean } | null}
 */
export function construirEjemploConsejo({ consejoDiario, t }) {
  if (!consejoDiario) {
    return null;
  }

  const rolContexto = consejoDiario.rol_contexto || consejoDiario.rol || 'deudor';
  const estadoContexto = consejoDiario.estado_contexto || consejoDiario.estado || '';
  const datos =
    consejoDiario.ejemplo_datos && typeof consejoDiario.ejemplo_datos === 'object'
      ? consejoDiario.ejemplo_datos
      : {};

  if (rolContexto === 'asesor_financiero') {
    const pendientes = numeroSeguro(datos.casos_pendientes, 0);
    const activos = numeroSeguro(datos.casos_activos, 0);
    const totales = numeroSeguro(datos.casos_totales, 0);
    const clave =
      activos > 0 ? 'consejoDiario.ejemplo.asesorConCasos' : 'consejoDiario.ejemplo.asesorSinCasos';
    return {
      titulo: textoTraducido(t, 'consejoDiario.ejemplo.tituloPanel'),
      texto: interpolarTexto(textoTraducido(t, clave), {
        pendientes: formatearNumeroConComas(pendientes, { permitirDecimales: false }),
        activos: formatearNumeroConComas(activos, { permitirDecimales: false }),
        totales: formatearNumeroConComas(totales, { permitirDecimales: false }),
      }),
      esConDatosPropios: true,
    };
  }

  if (rolContexto === 'administrador') {
    const ventaUsd =
      datos.venta_usd !== undefined && datos.venta_usd !== null ? Number(datos.venta_usd) : null;
    const compraUsd =
      datos.compra_usd !== undefined && datos.compra_usd !== null
        ? Number(datos.compra_usd)
        : null;
    const usuarios = numeroSeguro(datos.usuarios_activos, 0);
    const analisis = numeroSeguro(datos.analisis_totales, 0);
    const tieneTc = ventaUsd !== null && Number.isFinite(ventaUsd) && ventaUsd > 0;

    return {
      titulo: textoTraducido(t, 'consejoDiario.ejemplo.tituloPanel'),
      texto: tieneTc
        ? interpolarTexto(textoTraducido(t, 'consejoDiario.ejemplo.adminConTc'), {
            ventaUsd: formatearMoneda(ventaUsd, 'CRC'),
            compraUsd: formatearMoneda(
              compraUsd !== null && Number.isFinite(compraUsd) ? compraUsd : ventaUsd,
              'CRC'
            ),
            usuarios: formatearNumeroConComas(usuarios, { permitirDecimales: false }),
            analisis: formatearNumeroConComas(analisis, { permitirDecimales: false }),
          })
        : interpolarTexto(textoTraducido(t, 'consejoDiario.ejemplo.adminSinTc'), {
            usuarios: formatearNumeroConComas(usuarios, { permitirDecimales: false }),
            analisis: formatearNumeroConComas(analisis, { permitirDecimales: false }),
          }),
      esConDatosPropios: true,
    };
  }

  if (rolContexto === 'auditor_gobernanza') {
    const eventos = numeroSeguro(datos.eventos_ia, 0);
    const consentimientos = numeroSeguro(datos.consentimientos_activos, 0);
    const bajas = numeroSeguro(datos.solicitudes_baja, 0);
    return {
      titulo: textoTraducido(t, 'consejoDiario.ejemplo.tituloPanel'),
      texto: interpolarTexto(textoTraducido(t, 'consejoDiario.ejemplo.auditorResumen'), {
        eventos: formatearNumeroConComas(eventos, { permitirDecimales: false }),
        consentimientos: formatearNumeroConComas(consentimientos, { permitirDecimales: false }),
        bajas: formatearNumeroConComas(bajas, { permitirDecimales: false }),
      }),
      esConDatosPropios: true,
    };
  }

  return construirEjemploDeudor({ estadoContexto, datos, t });
}
