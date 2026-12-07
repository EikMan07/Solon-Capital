import { describe, expect, test } from 'vitest';
import { traducir } from '../i18n';
import { traducirResumenBitacora } from '../utils/etiquetasI18n';
import {
  extraerAgentesUnicosBitacora,
  FILTROS_BAJAS_INICIALES,
  FILTROS_BITACORA_INICIALES,
  FILTROS_CONSENTIMIENTOS_INICIALES,
  filtrarBitacoraIa,
  filtrarConsentimientos,
  filtrarSolicitudesBaja,
  hayFiltrosAuditoriaActivos,
  obtenerFechaLocalIso,
} from '../utils/filtrosAuditoria';

function construirIsoLocal(anio, mes, dia, hora, min, seg) {
  return new Date(anio, mes - 1, dia, hora, min, seg).toISOString();
}

describe('filtrosAuditoria.js', () => {
  const registrosBitacora = Object.freeze([
    Object.freeze({
      id: 1,
      codigo_agente: 'AGENTE_6_SALUD_FINANCIERA',
      modelo_groq: 'llama-3.3-70b-versatile',
      estado: 'exito',
      latencia_ms: 0,
      resumen_sin_pii: 'Evaluación completada sin datos personales',
      created_at: construirIsoLocal(2026, 12, 3, 9, 15, 30),
    }),
    Object.freeze({
      id: 2,
      codigo_agente: 'AGENTE_8_CUMPLIMIENTO',
      modelo_groq: 'llama-3.3-70b-versatile',
      estado: 'degradado',
      latencia_ms: 420,
      resumen_sin_pii: 'Plantilla de respaldo aplicada con éxito',
      created_at: construirIsoLocal(2026, 12, 4, 14, 5, 12),
    }),
    Object.freeze({
      id: 3,
      codigo_agente: 'AGENTE_3_COMPARADOR',
      modelo_groq: 'groq/compound-mini',
      estado: 'rate_limit',
      latencia_ms: 150,
      resumen_sin_pii: 'Cuota temporal alcanzada',
      created_at: construirIsoLocal(2026, 12, 4, 16, 40, 0),
    }),
  ]);

  const registrosConsentimientos = Object.freeze([
    Object.freeze({
      id: 10,
      tipo: 'terminos_privacidad',
      version_documento: 'v1.0',
      otorgado: true,
      otorgado_en: construirIsoLocal(2026, 12, 2, 8, 0, 0),
      revocado_en: null,
      hash_usuario_anonimo: null,
    }),
    Object.freeze({
      id: 11,
      tipo: 'acompanamiento_asesor',
      version_documento: 'v2.1',
      otorgado: false,
      otorgado_en: construirIsoLocal(2026, 12, 3, 11, 20, 45),
      revocado_en: construirIsoLocal(2026, 12, 3, 18, 10, 0),
      hash_usuario_anonimo: null,
    }),
    Object.freeze({
      id: 12,
      tipo: 'terminos_privacidad',
      version_documento: 'v1.0',
      otorgado: true,
      otorgado_en: construirIsoLocal(2026, 12, 4, 10, 30, 15),
      revocado_en: null,
      hash_usuario_anonimo: 'abcdef1234567890abcdef1234567890',
    }),
  ]);

  const registrosBajas = Object.freeze([
    Object.freeze({
      id: 21,
      hash_usuario_anonimo: '9f8e7d6c5b4a32109f8e7d6c5b4a3210',
      estado: 'completada_sin_correo',
      webhook_n8n_enviado: false,
      ejecutada_en: construirIsoLocal(2026, 12, 4, 9, 10, 5),
    }),
    Object.freeze({
      id: 22,
      hash_usuario_anonimo: '11223344556677889900aabbccddeeff',
      estado: 'completada',
      webhook_n8n_enviado: true,
      ejecutada_en: construirIsoLocal(2026, 12, 4, 23, 55, 59),
    }),
  ]);

  test('obtenerFechaLocalIso, extraerAgentesUnicosBitacora y hayFiltrosAuditoriaActivos operan con pureza', () => {
    expect(obtenerFechaLocalIso(construirIsoLocal(2026, 12, 4, 23, 55, 59))).toBe('2026-12-04');
    expect(obtenerFechaLocalIso(null)).toBe('');
    expect(obtenerFechaLocalIso('invalido')).toBe('');

    expect(hayFiltrosAuditoriaActivos(FILTROS_BITACORA_INICIALES)).toBe(false);
    expect(hayFiltrosAuditoriaActivos(FILTROS_CONSENTIMIENTOS_INICIALES)).toBe(false);
    expect(hayFiltrosAuditoriaActivos(FILTROS_BAJAS_INICIALES)).toBe(false);
    expect(hayFiltrosAuditoriaActivos({ ...FILTROS_BAJAS_INICIALES, busqueda: '#21' })).toBe(true);
    expect(hayFiltrosAuditoriaActivos({ ...FILTROS_BAJAS_INICIALES, fechaDesde: '2026-12-04' })).toBe(true);

    const agentes = extraerAgentesUnicosBitacora(registrosBitacora);
    expect(agentes).toHaveLength(3);
    expect(agentes.map((a) => a.valor)).toContain('AGENTE_6_SALUD_FINANCIERA');
    expect(extraerAgentesUnicosBitacora(null)).toEqual([]);
  });

  test('filtrarBitacoraIa soporta busqueda insensible a tildes, agente, estado y rango de fechas', () => {
    expect(filtrarBitacoraIa(null)).toEqual([]);

    const porTexto = filtrarBitacoraIa(registrosBitacora, {
      ...FILTROS_BITACORA_INICIALES,
      busqueda: 'evaluacion completada',
    });
    expect(porTexto.map((r) => r.id)).toEqual([1]);

    const porEstadoRespaldo = filtrarBitacoraIa(registrosBitacora, {
      ...FILTROS_BITACORA_INICIALES,
      estado: 'respaldo_activo',
    });
    expect(porEstadoRespaldo.map((r) => r.id)).toEqual([2]);

    const porAgenteYFecha = filtrarBitacoraIa(registrosBitacora, {
      ...FILTROS_BITACORA_INICIALES,
      agente: 'AGENTE_3_COMPARADOR',
      fechaDesde: '2026-12-04',
      fechaHasta: '2026-12-04',
    });
    expect(porAgenteYFecha.map((r) => r.id)).toEqual([3]);

    const sinCoincidencias = filtrarBitacoraIa(registrosBitacora, {
      ...FILTROS_BITACORA_INICIALES,
      busqueda: 'inexistente-xyz',
    });
    expect(sinCoincidencias).toEqual([]);
  });

  test('filtrarConsentimientos filtra por tipo, otorgado, estado, hash anonimo y fecha local', () => {
    expect(filtrarConsentimientos([])).toEqual([]);

    const porHash = filtrarConsentimientos(registrosConsentimientos, {
      ...FILTROS_CONSENTIMIENTOS_INICIALES,
      busqueda: 'abcdef1234',
      estado: 'anonimizado',
    });
    expect(porHash.map((r) => r.id)).toEqual([12]);

    const revocados = filtrarConsentimientos(registrosConsentimientos, {
      ...FILTROS_CONSENTIMIENTOS_INICIALES,
      tipo: 'acompanamiento_asesor',
      otorgado: 'no',
      estado: 'revocado',
    });
    expect(revocados.map((r) => r.id)).toEqual([11]);

    const vigentes = filtrarConsentimientos(registrosConsentimientos, {
      ...FILTROS_CONSENTIMIENTOS_INICIALES,
      otorgado: 'si',
      estado: 'vigente',
      fechaDesde: '2026-12-02',
      fechaHasta: '2026-12-02',
    });
    expect(vigentes.map((r) => r.id)).toEqual([10]);
  });

  test('filtrarSolicitudesBaja filtra por #ID parcial, hash, estado, notificacion y rango de fechas', () => {
    expect(filtrarSolicitudesBaja(undefined)).toEqual([]);

    const porId = filtrarSolicitudesBaja(registrosBajas, {
      ...FILTROS_BAJAS_INICIALES,
      busqueda: '#21',
    });
    expect(porId.map((r) => r.id)).toEqual([21]);

    const porHashYNotif = filtrarSolicitudesBaja(registrosBajas, {
      ...FILTROS_BAJAS_INICIALES,
      busqueda: '11223344',
      estado: 'completada',
      notificacion: 'confirmada',
      fechaDesde: '2026-12-04',
      fechaHasta: '2026-12-04',
    });
    expect(porHashYNotif.map((r) => r.id)).toEqual([22]);

    const sinCorreoPendiente = filtrarSolicitudesBaja(registrosBajas, {
      ...FILTROS_BAJAS_INICIALES,
      estado: 'completada_sin_correo',
      notificacion: 'pendiente',
    });
    expect(sinCorreoPendiente.map((r) => r.id)).toEqual([21]);
  });

  test('busqueda en filtrosAuditoria coincide con etiquetas traducidas en ingles y japones', () => {
    const tEn = (clave) => traducir('en', clave);
    const tJa = (clave) => traducir('ja', clave);

    expect(
      filtrarBitacoraIa(
        registrosBitacora,
        { ...FILTROS_BITACORA_INICIALES, busqueda: 'Financial health assessment' },
        { t: tEn }
      ).map((r) => r.id)
    ).toEqual([1]);

    expect(
      filtrarBitacoraIa(
        registrosBitacora,
        { ...FILTROS_BITACORA_INICIALES, busqueda: '正常完了' },
        { t: tJa }
      ).map((r) => r.id)
    ).toEqual([1]);

    expect(
      filtrarConsentimientos(
        registrosConsentimientos,
        { ...FILTROS_CONSENTIMIENTOS_INICIALES, busqueda: 'Active account' },
        { t: tEn }
      ).map((r) => r.id)
    ).toEqual([10, 11]);

    expect(
      filtrarSolicitudesBaja(
        registrosBajas,
        { ...FILTROS_BAJAS_INICIALES, busqueda: '削除完了' },
        { t: tJa }
      ).map((r) => r.id)
    ).toEqual([22]);

    expect(
      filtrarBitacoraIa(registrosBitacora, {
        ...FILTROS_BITACORA_INICIALES,
        fechaDesde: '2026-12-05',
        fechaHasta: '2026-12-01',
      })
    ).toEqual([]);
  });

  test('traducirResumenBitacora traduce resumenes reales en en/ja incluyendo herramientas=0 y alimenta busqueda', () => {
    const tEn = (clave) => traducir('en', clave);
    const tJa = (clave) => traducir('ja', clave);

    expect(
      traducirResumenBitacora('Busqueda web ejecutada en AGENTE_3_COMPARADOR (herramientas=0)', tEn)
    ).toBe('Web search executed in Price comparator · 0 tools');
    expect(
      traducirResumenBitacora('Ejecucion exitosa de AGENTE_6_SALUD_FINANCIERA', tJa)
    ).toBe('財務健全性診断 の処理が正常に完了しました');
    expect(
      traducirResumenBitacora('Respuesta fail-closed en RAG: 0 fichas coincidentes', tEn)
    ).toBe('Safe bounded response with zero matching regulatory records');

    const registros = [
      {
        id: 77,
        codigo_agente: 'AGENTE_3_COMPARADOR',
        modelo_groq: 'groq/compound-mini',
        estado: 'exito',
        latencia_ms: 0,
        resumen_sin_pii: 'Busqueda web ejecutada en AGENTE_3_COMPARADOR (herramientas=0)',
        created_at: construirIsoLocal(2026, 12, 4, 12, 0, 0),
      },
    ];
    expect(
      filtrarBitacoraIa(
        registros,
        { ...FILTROS_BITACORA_INICIALES, busqueda: '0 tools' },
        { t: tEn }
      ).map((r) => r.id)
    ).toEqual([77]);
  });
});
