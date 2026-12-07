import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  NIVELES_BOVEDA,
  PALETAS_BOVEDA,
  calcularGeometriaBoveda,
  emitirEstadoBoveda,
  mapearContextoANivelBoveda,
  mapearDtiANivelBoveda,
  normalizarNivelBoveda,
} from '../utils/estadoBoveda';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function calcularLuminanciaRelativaWcag([r, g, b]) {
  const linearizar = (canal) => {
    const s = canal / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * linearizar(r) +
    0.7152 * linearizar(g) +
    0.0722 * linearizar(b)
  );
}

function calcularRatioContrasteWcag(rgbA, rgbB) {
  const lA = calcularLuminanciaRelativaWcag(rgbA);
  const lB = calcularLuminanciaRelativaWcag(rgbB);
  const mayor = Math.max(lA, lB);
  const menor = Math.min(lA, lB);
  return (mayor + 0.05) / (menor + 0.05);
}

function calcularDistanciaEuclidianaRgb(rgbA, rgbB) {
  return Math.hypot(
    rgbA[0] - rgbB[0],
    rgbA[1] - rgbB[1],
    rgbA[2] - rgbB[2]
  );
}

describe('estadoBoveda', () => {
  it('expone exactamente los 4 niveles oficiales de la Boveda de Solon', () => {
    expect(NIVELES_BOVEDA).toEqual([
      'saludable',
      'atencion',
      'riesgo_alto',
      'critico',
    ]);
  });

  it('mapea DTI y excedente protegiendo 0 anti-falsy en todos los umbrales', () => {
    expect(mapearDtiANivelBoveda(0)).toBe('saludable');
    expect(mapearDtiANivelBoveda(0, 0)).toBe('saludable');
    expect(mapearDtiANivelBoveda(12, 250000)).toBe('saludable');
    expect(mapearDtiANivelBoveda(24.99)).toBe('saludable');

    expect(mapearDtiANivelBoveda(25)).toBe('atencion');
    expect(mapearDtiANivelBoveda(34.99, 10000)).toBe('atencion');

    expect(mapearDtiANivelBoveda(35)).toBe('riesgo_alto');
    expect(mapearDtiANivelBoveda(49.99, 1000)).toBe('riesgo_alto');

    expect(mapearDtiANivelBoveda(50)).toBe('critico');
    expect(mapearDtiANivelBoveda(180)).toBe('critico');
    expect(mapearDtiANivelBoveda(15, -25000)).toBe('critico');
    expect(mapearDtiANivelBoveda(0, -1)).toBe('critico');

    expect(mapearDtiANivelBoveda(null)).toBe('saludable');
    expect(mapearDtiANivelBoveda(undefined)).toBe('saludable');
    expect(mapearDtiANivelBoveda(Number.NaN)).toBe('saludable');
  });

  it('mapea los 16 estados de contexto para los 4 roles oficiales', () => {
    const casos = [
      ['deudor_critico', 'critico'],
      ['asesor_urgente', 'critico'],
      ['deudor_riesgo_alto', 'riesgo_alto'],
      ['admin_bccr_desactualizado', 'riesgo_alto'],
      ['auditor_incidencias_ia', 'riesgo_alto'],
      ['deudor_atencion', 'atencion'],
      ['deudor_cambiario', 'atencion'],
      ['deudor_sin_perfil', 'atencion'],
      ['asesor_pendientes', 'atencion'],
      ['admin_alerta_cambiaria', 'atencion'],
      ['auditor_bajas_recientes', 'atencion'],
      ['deudor_saludable', 'saludable'],
      ['deudor_sin_deudas', 'saludable'],
      ['asesor_al_dia', 'saludable'],
      ['admin_operacion_estable', 'saludable'],
      ['auditor_cumplimiento_estable', 'saludable'],
    ];

    expect(casos).toHaveLength(16);
    casos.forEach(([estadoContexto, nivelEsperado]) => {
      expect(mapearContextoANivelBoveda(estadoContexto)).toBe(nivelEsperado);
    });

    expect(mapearContextoANivelBoveda('desconocido')).toBe('saludable');
    expect(mapearContextoANivelBoveda(null)).toBe('saludable');
  });

  it('normaliza niveles canonicos, alias heredados y variantes de error', () => {
    expect(normalizarNivelBoveda('saludable')).toBe('saludable');
    expect(normalizarNivelBoveda('bajo')).toBe('saludable');
    expect(normalizarNivelBoveda('estable')).toBe('saludable');
    expect(normalizarNivelBoveda('egeo')).toBe('saludable');
    expect(normalizarNivelBoveda('default')).toBe('saludable');

    expect(normalizarNivelBoveda('atencion')).toBe('atencion');
    expect(normalizarNivelBoveda('precaucion')).toBe('atencion');
    expect(normalizarNivelBoveda('moderado')).toBe('atencion');
    expect(normalizarNivelBoveda('oro')).toBe('atencion');
    expect(normalizarNivelBoveda('ambar')).toBe('atencion');

    expect(normalizarNivelBoveda('riesgo_alto')).toBe('riesgo_alto');
    expect(normalizarNivelBoveda('alto')).toBe('riesgo_alto');
    expect(normalizarNivelBoveda('terracota')).toBe('riesgo_alto');

    expect(normalizarNivelBoveda('critico')).toBe('critico');
    expect(normalizarNivelBoveda('sobreendeudamiento_critico')).toBe('critico');
    expect(normalizarNivelBoveda('extremo')).toBe('critico');

    expect(normalizarNivelBoveda(null)).toBe('saludable');
  });

  it('calcula geometria completa sin recortes en escritorio, portatil, tablet y movil', () => {
    const viewports = [
      [1920, 1080],
      [1440, 900],
      [1366, 768],
      [1280, 720],
      [768, 1024],
      [360, 740],
    ];
    const navbarOffset = 76;

    viewports.forEach(([width, height]) => {
      const geo = calcularGeometriaBoveda(width, height, navbarOffset);
      expect(geo.cy - geo.radioExterior).toBeGreaterThanOrEqual(navbarOffset + 8);
      expect(geo.cy + geo.radioExterior).toBeLessThanOrEqual(height - 8);
      expect(geo.cx - geo.radioExterior).toBeGreaterThanOrEqual(8);
      expect(geo.cx + geo.radioExterior).toBeLessThanOrEqual(width - 8);
      expect(geo.radioExterior).toBeGreaterThan(geo.r2);
      expect(geo.r2).toBeGreaterThan(geo.r3);
      expect(geo.r3).toBeGreaterThan(geo.r4);
      expect(geo.r4).toBeGreaterThan(0);
    });
  });

  it('define paletas dark y light completas en 4 niveles sin tonos verde esmeralda', () => {
    const clavesRequeridas = [
      'fondoCentro',
      'fondoBorde',
      'nebulosaPrimaria',
      'nebulosaSecundaria',
      'anilloPrimario',
      'anilloSecundario',
      'acentoArco',
      'columnaLuz',
      'particula',
      'particulaAcento',
      'nodoCentro',
      'pulso',
    ];
    const prohibidosEsmeralda = [
      [16, 185, 129],
      [5, 150, 105],
      [34, 197, 94],
      [52, 211, 153],
      [13, 122, 95],
      [46, 230, 166],
    ];

    ['dark', 'light'].forEach((tema) => {
      expect(Object.keys(PALETAS_BOVEDA[tema])).toEqual(NIVELES_BOVEDA);
      NIVELES_BOVEDA.forEach((nivel) => {
        const pal = PALETAS_BOVEDA[tema][nivel];
        expect(typeof pal.nebulosaFactor).toBe('number');
        expect(pal.nebulosaFactor).toBeGreaterThan(0);
        expect(pal.nebulosaFactor).toBeLessThanOrEqual(1);
        clavesRequeridas.forEach((clave) => {
          const rgb = pal[clave];
          expect(Array.isArray(rgb)).toBe(true);
          expect(rgb).toHaveLength(3);
          rgb.forEach((c) => {
            expect(c).toBeGreaterThanOrEqual(0);
            expect(c).toBeLessThanOrEqual(255);
          });
          prohibidosEsmeralda.forEach((proh) => {
            expect(rgb).not.toEqual(proh);
          });
          // Evita dominancia verde esmeralda pura en cualquier canal
          const esVerdeDominante = rgb[1] > rgb[0] + 45 && rgb[1] > rgb[2] + 35;
          expect(esVerdeDominante).toBe(false);
        });
      });
    });
  });

  it('emite el evento solon:vault-state de forma segura', () => {
    const listener = vi.fn();
    window.addEventListener('solon:vault-state', listener);
    emitirEstadoBoveda({ mode: 'landing', nivel: 'critico', vaultLocked: false });
    window.removeEventListener('solon:vault-state', listener);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].detail).toEqual({
      mode: 'landing',
      nivel: 'critico',
      vaultLocked: false,
    });
  });

  it('confirma en static check que BovedaSolonCanvas.jsx no dibuja textos tecnicos ni importa capas prohibidas', () => {
    const rutaCanvas = path.resolve(__dirname, '../components/BovedaSolonCanvas.jsx');
    const contenido = fs.readFileSync(rutaCanvas, 'utf8');

    expect(contenido).not.toMatch(/LEY\s*8968/i);
    expect(contenido).not.toMatch(/\bBCCR\b/);
    expect(contenido).not.toMatch(/\bTIR\b/);
    expect(contenido).not.toMatch(/\bDTI\b/);
    expect(contenido).not.toMatch(/fillText/);
    expect(contenido).not.toMatch(/services\//);
    expect(contenido).not.toMatch(/apiClient/);
    expect(contenido).not.toMatch(/pages\//);
    expect(contenido).not.toMatch(/\bapiFetch\b|\bfetch\s*\(/);
  });

  it('mantiene luminancia relativa oscura WCAG <= 0.06 en los 4 niveles oscuros y distancia cromatica bicolor real >= 90 RGB', () => {
    const palSaludable = PALETAS_BOVEDA.dark.saludable;
    expect(calcularLuminanciaRelativaWcag(palSaludable.nebulosaPrimaria)).toBeLessThanOrEqual(0.06);
    expect(palSaludable.fondoCentro).toEqual([6, 15, 32]);
    expect(palSaludable.fondoBorde).toEqual([3, 7, 16]);
    expect(palSaludable.nebulosaPrimaria).toEqual([10, 34, 78]);
    expect(palSaludable.nebulosaSecundaria).toEqual([14, 52, 112]);
    expect(palSaludable.columnaLuz).toEqual([20, 68, 138]);
    expect(palSaludable.nebulosaFactor).toBe(0.52);
    expect(PALETAS_BOVEDA.dark.atencion.nebulosaFactor).toBe(0.84);
    expect(PALETAS_BOVEDA.dark.riesgo_alto.nebulosaFactor).toBe(0.85);
    expect(PALETAS_BOVEDA.dark.critico.nebulosaFactor).toBe(0.86);

    NIVELES_BOVEDA.forEach((nivel) => {
      const pal = PALETAS_BOVEDA.dark[nivel];
      expect(calcularLuminanciaRelativaWcag(pal.fondoBorde)).toBeLessThanOrEqual(0.06);
      expect(calcularLuminanciaRelativaWcag(pal.fondoCentro)).toBeLessThanOrEqual(0.06);
      expect(calcularRatioContrasteWcag([244, 246, 249], pal.fondoCentro)).toBeGreaterThanOrEqual(7);

      const distNebulosaAcento = calcularDistanciaEuclidianaRgb(pal.nebulosaPrimaria, pal.acentoArco);
      const distAnilloAcento = calcularDistanciaEuclidianaRgb(pal.anilloPrimario, pal.acentoArco);
      const distAnilloParticulaAcento = calcularDistanciaEuclidianaRgb(
        pal.anilloPrimario,
        pal.particulaAcento
      );

      expect(distNebulosaAcento).toBeGreaterThanOrEqual(90);
      expect(Math.max(distAnilloAcento, distAnilloParticulaAcento)).toBeGreaterThanOrEqual(90);
    });
  });
});
