import { useEffect, useRef } from 'react';
import {
  PALETAS_BOVEDA,
  calcularGeometriaBoveda,
  emitirEstadoBoveda,
  normalizarNivelBoveda,
} from '../utils/estadoBoveda';

const CLAVES_COLOR = [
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

const PARAMETROS_DINAMICOS = Object.freeze({
  saludable: Object.freeze({
    velRotacion: 0.085,
    velContra: 0.11,
    pulsoVel: 0.9,
    pulsoAmp: 0.035,
    contrasteTicks: 0.24,
  }),
  atencion: Object.freeze({
    velRotacion: 0.125,
    velContra: 0.15,
    pulsoVel: 1.25,
    pulsoAmp: 0.055,
    contrasteTicks: 0.3,
  }),
  riesgo_alto: Object.freeze({
    velRotacion: 0.165,
    velContra: 0.21,
    pulsoVel: 1.65,
    pulsoAmp: 0.075,
    contrasteTicks: 0.36,
  }),
  critico: Object.freeze({
    velRotacion: 0.2,
    velContra: 0.3,
    pulsoVel: 2.15,
    pulsoAmp: 0.1,
    contrasteTicks: 0.44,
  }),
});

function clonarPaleta(paleta) {
  const copia = {};
  for (const clave of CLAVES_COLOR) {
    copia[clave] = [...paleta[clave]];
  }
  return copia;
}

function crearParticulasOrbitales(cantidad = 36) {
  const lista = [];
  for (let i = 0; i < cantidad; i += 1) {
    const anillo = i % 4;
    const angulo = (i * 2.399963229728653) % (Math.PI * 2);
    const velocidad = (anillo === 2 ? -1 : 1) * (0.045 + (i % 5) * 0.014);
    const radioBase = 1.0 - anillo * 0.2 + ((i % 3) - 1) * 0.018;
    const tamano = 1.15 + (i % 3) * 0.55;
    const fase = i * 0.72;
    lista.push({
      anillo,
      angulo,
      velocidad,
      radioBase,
      tamano,
      fase,
      esAcento: i % 2 === 0,
      desvX: 0,
      desvY: 0,
    });
  }
  return lista;
}

function obtenerNavbarOffset() {
  if (typeof document === 'undefined') return 76;
  const header = document.querySelector('.brand-header');
  if (!header || typeof header.getBoundingClientRect !== 'function') return 76;
  const rect = header.getBoundingClientRect();
  if (!Number.isFinite(rect.height) || rect.height <= 0) return 76;
  return Math.round(Math.min(92, Math.max(64, rect.height)));
}

function rgbStr(rgb, alpha = 1) {
  const r = Math.round(Math.min(255, Math.max(0, rgb[0])));
  const g = Math.round(Math.min(255, Math.max(0, rgb[1])));
  const b = Math.round(Math.min(255, Math.max(0, rgb[2])));
  if (alpha >= 0.999) {
    return `rgb(${r}, ${g}, ${b})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(4)})`;
}

function mezclarRgb(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function notificarEstadoBoveda(detail) {
  emitirEstadoBoveda(detail);
}

export default function BovedaSolonCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let ancho = 0;
    let alto = 0;
    let dpr = 1;
    let animId = null;
    let ultimoTiempo = performance.now();

    const mediaReducedMotion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const esPunteroFino =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches;

    const leerTemaOscuro = () =>
      document.documentElement.getAttribute('data-theme') !== 'light';
    const leerReducedPref = () =>
      Boolean(mediaReducedMotion?.matches) ||
      document.documentElement.getAttribute('data-reduced-motion') === 'true';
    const leerSpotlightHtml = () =>
      document.documentElement.getAttribute('data-spotlight') !== 'off';

    const esOscuroInicial = leerTemaOscuro();
    const paletaInicial = PALETAS_BOVEDA[esOscuroInicial ? 'dark' : 'light'].saludable;

    const estado = {
      esOscuro: esOscuroInicial,
      cursorHabilitado: true,
      spotlightHabilitado: leerSpotlightHtml(),
      fondoAnimadoHabilitado: true,
      animacionesInterfazHabilitadas: !leerReducedPref(),
      prefersReducedMotion: Boolean(mediaReducedMotion?.matches),
      mode: 'app',
      nivelBase: 'saludable',
      nivelObjetivo: 'saludable',
      vaultLocked: false,
      lockMix: 0,
      saludableMix: 1,
      scaleActual: 1,
      rotacion: 0,
      rotacionContra: 0,
      faseRespiracion: 0,
      paletaActual: clonarPaleta(paletaInicial),
      nebulosaFactorActual:
        typeof paletaInicial.nebulosaFactor === 'number'
          ? paletaInicial.nebulosaFactor
          : 1,
      dinamicaActual: { ...PARAMETROS_DINAMICOS.saludable },
      cursorActivo: false,
      targetX: 0,
      targetY: 0,
      curX: 0,
      curY: 0,
      paralajeSuaveX: 0,
      paralajeSuaveY: 0,
      particulas: crearParticulasOrbitales(36),
      pulsos: [],
      ondasNivel: [],
    };

    const animacionActiva = () =>
      !estado.prefersReducedMotion &&
      estado.animacionesInterfazHabilitadas &&
      estado.fondoAnimadoHabilitado;

    const seguimientoPunteroActivo = () =>
      esPunteroFino && estado.cursorHabilitado && estado.spotlightHabilitado;

    const redimensionar = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      ancho = window.innerWidth;
      alto = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(ancho * dpr));
      canvas.height = Math.max(1, Math.floor(alto * dpr));
      canvas.style.width = `${ancho}px`;
      canvas.style.height = `${alto}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!estado.cursorActivo) {
        estado.curX = ancho * 0.5;
        estado.curY = alto * 0.5;
        estado.targetX = estado.curX;
        estado.targetY = estado.curY;
      }
    };

    const dibujarCuadro = (ahora, forzarInstantaneo = false) => {
      const dt = Math.min(0.05, Math.max(0.001, (ahora - ultimoTiempo) / 1000));
      ultimoTiempo = ahora;

      const enAnimacion = animacionActiva();
      const sinTransicionGradual = forzarInstantaneo || !enAnimacion;
      const factorRgb = sinTransicionGradual ? 1 : 1 - Math.exp(-dt * 3.2);
      const factorMotion = sinTransicionGradual ? 1 : 1 - Math.exp(-dt * 5.2);

      // Mezcla por bloqueo en pantallas de autenticacion
      const objetivoLock = estado.vaultLocked ? 1 : 0;
      const objetivoScale = estado.vaultLocked ? 0.94 : 1.0;
      estado.lockMix += (objetivoLock - estado.lockMix) * factorMotion;
      estado.scaleActual += (objetivoScale - estado.scaleActual) * factorMotion;

      // Interpolacion de dinamica por nivel
      const dinObj =
        PARAMETROS_DINAMICOS[estado.nivelObjetivo] || PARAMETROS_DINAMICOS.saludable;
      for (const key of Object.keys(dinObj)) {
        estado.dinamicaActual[key] +=
          (dinObj[key] - estado.dinamicaActual[key]) * factorRgb;
      }

      if (enAnimacion) {
        estado.rotacion +=
          dt * (estado.dinamicaActual.velRotacion + estado.lockMix * 0.08);
        estado.rotacionContra +=
          dt * (estado.dinamicaActual.velContra + estado.lockMix * 0.09);
        estado.faseRespiracion += dt * estado.dinamicaActual.pulsoVel;
      }

      // Interpolacion RGB continua de las 10 claves de paleta
      const temaClave = estado.esOscuro ? 'dark' : 'light';
      const paletaBase =
        PALETAS_BOVEDA[temaClave][estado.nivelObjetivo] ||
        PALETAS_BOVEDA[temaClave].saludable;
      const goldRgb = estado.esOscuro ? [224, 179, 84] : [182, 139, 46];
      const mixOroLock = estado.lockMix;

      const factorNebulosaObjetivo =
        typeof paletaBase.nebulosaFactor === 'number'
          ? paletaBase.nebulosaFactor
          : 1;
      estado.nebulosaFactorActual +=
        (factorNebulosaObjetivo - estado.nebulosaFactorActual) * factorRgb;

      const objetivoSaludable = estado.nivelObjetivo === 'saludable' ? 1 : 0;
      estado.saludableMix += (objetivoSaludable - estado.saludableMix) * factorRgb;

      for (const clave of CLAVES_COLOR) {
        let dest = paletaBase[clave];
        if (
          mixOroLock > 0.001 &&
          (clave === 'anilloPrimario' ||
            clave === 'anilloSecundario' ||
            clave === 'acentoArco' ||
            clave === 'nebulosaSecundaria' ||
            clave === 'columnaLuz' ||
            clave === 'particula' ||
            clave === 'particulaAcento' ||
            clave === 'pulso')
        ) {
          dest = mezclarRgb(dest, goldRgb, mixOroLock * 0.85);
        }
        const cur = estado.paletaActual[clave];
        cur[0] += (dest[0] - cur[0]) * factorRgb;
        cur[1] += (dest[1] - cur[1]) * factorRgb;
        cur[2] += (dest[2] - cur[2]) * factorRgb;
      }

      // Seguimiento del puntero con inercia
      const punteroVisible =
        seguimientoPunteroActivo() && estado.cursorActivo;
      const objetivoNormX =
        punteroVisible && ancho > 0 ? (estado.curX / ancho - 0.5) * 2 : 0;
      const objetivoNormY =
        punteroVisible && alto > 0 ? (estado.curY / alto - 0.5) * 2 : 0;

      if (enAnimacion) {
        estado.curX += (estado.targetX - estado.curX) * Math.min(1, dt * 8.4);
        estado.curY += (estado.targetY - estado.curY) * Math.min(1, dt * 8.4);
        estado.paralajeSuaveX +=
          (objetivoNormX - estado.paralajeSuaveX) * Math.min(1, dt * 5.2);
        estado.paralajeSuaveY +=
          (objetivoNormY - estado.paralajeSuaveY) * Math.min(1, dt * 5.2);
      } else {
        estado.curX = estado.targetX;
        estado.curY = estado.targetY;
        estado.paralajeSuaveX = 0;
        estado.paralajeSuaveY = 0;
      }

      const pal = estado.paletaActual;
      const navbarOffset = obtenerNavbarOffset();
      const geo = calcularGeometriaBoveda(ancho, alto, navbarOffset);

      // Paralaje acotado matematicamente dentro del margen seguro
      const margenLibreX = Math.max(0, geo.cx - geo.radioExterior - 6);
      const margenLibreY = Math.max(
        0,
        Math.min(
          geo.cy - geo.radioExterior - (navbarOffset + 6),
          alto - 6 - (geo.cy + geo.radioExterior)
        )
      );
      const offsetArmilarX = enAnimacion
        ? estado.paralajeSuaveX * Math.min(12, margenLibreX)
        : 0;
      const offsetArmilarY = enAnimacion
        ? estado.paralajeSuaveY * Math.min(10, margenLibreY)
        : 0;

      const cx = geo.cx + offsetArmilarX;
      const cy = geo.cy + offsetArmilarY;
      const R = geo.radioExterior * estado.scaleActual;
      const r2 = geo.r2 * estado.scaleActual;
      const r3 = geo.r3 * estado.scaleActual;
      const r4 = geo.r4 * estado.scaleActual;

      // CAPA 1: Gradiente radial completo del fondo
      const radioFondo = Math.max(ancho, alto) * 0.85;
      const gradFondo = ctx.createRadialGradient(
        cx,
        cy,
        Math.max(20, R * 0.1),
        cx,
        cy,
        radioFondo
      );
      gradFondo.addColorStop(0, rgbStr(pal.fondoCentro, 1));
      gradFondo.addColorStop(1, rgbStr(pal.fondoBorde, 1));
      ctx.fillStyle = gradFondo;
      ctx.fillRect(0, 0, ancho, alto);

      // CAPA 2: Doble nebulosa envolvente + rejilla geometrica sutil
      const factorNeb = estado.nebulosaFactorActual;
      const mezclaSaludableOscuro = estado.esOscuro ? estado.saludableMix : 0;
      const pulsoRespiracion = enAnimacion
        ? (Math.sin(estado.faseRespiracion) + 1) * 0.5
        : 0.45;
      const opNebPrimaria = estado.esOscuro
        ? (0.36 + pulsoRespiracion * estado.dinamicaActual.pulsoAmp) * factorNeb
        : (0.1 + pulsoRespiracion * 0.025) * factorNeb;
      const radioNebPrimaria =
        Math.max(ancho, alto) * (0.78 + mezclaSaludableOscuro * 0.18);
      const gradNeb1 = ctx.createRadialGradient(
        cx,
        cy,
        R * (0.14 + mezclaSaludableOscuro * 0.14),
        cx,
        cy,
        radioNebPrimaria
      );
      gradNeb1.addColorStop(
        0,
        rgbStr(pal.nebulosaPrimaria, opNebPrimaria * (0.72 - mezclaSaludableOscuro * 0.36))
      );
      gradNeb1.addColorStop(
        0.32 + mezclaSaludableOscuro * 0.08,
        rgbStr(pal.nebulosaPrimaria, opNebPrimaria * (1 - mezclaSaludableOscuro * 0.3))
      );
      gradNeb1.addColorStop(
        0.64 + mezclaSaludableOscuro * 0.06,
        rgbStr(
          pal.nebulosaSecundaria,
          estado.esOscuro
            ? opNebPrimaria * (0.44 - mezclaSaludableOscuro * 0.14)
            : opNebPrimaria * 0.34
        )
      );
      gradNeb1.addColorStop(1, rgbStr(pal.fondoBorde, 0));
      ctx.fillStyle = gradNeb1;
      ctx.fillRect(0, 0, ancho, alto);

      // Nebulosa secundaria orbital
      const orbX =
        cx + Math.cos(estado.rotacion * 0.45) * Math.min(ancho, alto) * 0.16;
      const orbY =
        cy + Math.sin(estado.rotacion * 0.35) * Math.min(ancho, alto) * 0.12;
      const radioNebSec = Math.max(ancho, alto) * 0.56;
      const gradNeb2 = ctx.createRadialGradient(
        orbX,
        orbY,
        10,
        orbX,
        orbY,
        radioNebSec
      );
      gradNeb2.addColorStop(
        0,
        rgbStr(
          pal.nebulosaSecundaria,
          (estado.esOscuro ? 0.24 + estado.lockMix * 0.1 : 0.075) * factorNeb
        )
      );
      gradNeb2.addColorStop(
        0.55,
        rgbStr(pal.nebulosaPrimaria, (estado.esOscuro ? 0.09 : 0.03) * factorNeb)
      );
      gradNeb2.addColorStop(1, rgbStr(pal.fondoBorde, 0));
      ctx.fillStyle = gradNeb2;
      ctx.fillRect(0, 0, ancho, alto);

      // Rejilla sutil calibrada con el nivel activo
      const pasoRejilla = ancho >= 768 ? 96 : 72;
      ctx.save();
      ctx.strokeStyle = rgbStr(
        pal.anilloPrimario,
        estado.esOscuro ? 0.032 : 0.028
      );
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = pasoRejilla; gx < ancho; gx += pasoRejilla) {
        ctx.moveTo(gx, navbarOffset);
        ctx.lineTo(gx, alto);
      }
      for (let gy = navbarOffset + pasoRejilla; gy < alto; gy += pasoRejilla) {
        ctx.moveTo(0, gy);
        ctx.lineTo(ancho, gy);
      }
      ctx.stroke();
      ctx.restore();

      // Vineta perimetral oscura limpia + velado izquierdo para alto contraste WCAG AA
      if (estado.esOscuro) {
        const radioVineta = Math.max(ancho, alto) * 0.84;
        const gradVineta = ctx.createRadialGradient(
          cx,
          cy,
          Math.max(40, R * 0.58),
          cx,
          cy,
          radioVineta
        );
        gradVineta.addColorStop(0, rgbStr(pal.fondoBorde, 0));
        gradVineta.addColorStop(0.68, rgbStr(pal.fondoBorde, 0.18));
        gradVineta.addColorStop(1, rgbStr(pal.fondoBorde, 0.48));
        ctx.fillStyle = gradVineta;
        ctx.fillRect(0, 0, ancho, alto);

        const gradVeladoIzq = ctx.createLinearGradient(0, 0, ancho * 0.56, 0);
        gradVeladoIzq.addColorStop(0, rgbStr(pal.fondoBorde, 0.32));
        gradVeladoIzq.addColorStop(0.65, rgbStr(pal.fondoBorde, 0.12));
        gradVeladoIzq.addColorStop(1, rgbStr(pal.fondoBorde, 0));
        ctx.fillStyle = gradVeladoIzq;
        ctx.fillRect(0, 0, ancho * 0.56, alto);
      }

      // CAPA 3: 6 Columnas arquitectonicas de luz vertical con paralaje
      const totalColumnas = 6;
      const anchoCol = ancho / totalColumnas;
      const offsetColBase = enAnimacion ? estado.paralajeSuaveX * 14 : 0;

      for (let i = 1; i < totalColumnas; i += 1) {
        const profundidad = i % 2 === 0 ? 0.85 : -0.65;
        const x = i * anchoCol + offsetColBase * profundidad;
        const gradCol = ctx.createLinearGradient(x, navbarOffset, x, alto);
        if (estado.esOscuro) {
          gradCol.addColorStop(0, rgbStr(pal.columnaLuz, 0));
          gradCol.addColorStop(0.45, rgbStr(pal.columnaLuz, 0.14 * factorNeb));
          gradCol.addColorStop(0.75, rgbStr(pal.acentoArco, 0.08 * factorNeb));
          gradCol.addColorStop(1, rgbStr(pal.acentoArco, 0));
        } else {
          gradCol.addColorStop(0, rgbStr(pal.columnaLuz, 0));
          gradCol.addColorStop(0.48, rgbStr(pal.columnaLuz, 0.075 * factorNeb));
          gradCol.addColorStop(1, rgbStr(pal.acentoArco, 0));
        }
        ctx.strokeStyle = gradCol;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x, navbarOffset);
        ctx.lineTo(x, alto);
        ctx.stroke();
      }

      // CAPA 4: Esfera armilar 3D en 4 anillos concentricos sin recortes y sin texto
      const inclinacionX =
        punteroVisible && enAnimacion
          ? 1 - Math.min(0.032, Math.abs(estado.paralajeSuaveX) * 0.03)
          : 1;
      const inclinacionY =
        punteroVisible && enAnimacion
          ? 1 - Math.min(0.036, Math.abs(estado.paralajeSuaveY) * 0.032)
          : 1;

      // Halo perimetral armilar contenido dentro del area util
      const radioHalo = R * 1.05;
      const gradHalo = ctx.createRadialGradient(
        cx,
        cy,
        r4 * 0.35,
        cx,
        cy,
        radioHalo
      );
      const opHalo = estado.esOscuro
        ? 0.16 * (1 - mezclaSaludableOscuro * 0.45) +
          estado.lockMix * 0.14 +
          pulsoRespiracion * 0.05 * (1 - mezclaSaludableOscuro * 0.35)
        : 0.08 + estado.lockMix * 0.06;
      gradHalo.addColorStop(0, rgbStr(pal.acentoArco, opHalo));
      gradHalo.addColorStop(
        0.58,
        rgbStr(pal.anilloPrimario, estado.esOscuro ? 0.1 : 0.04)
      );
      gradHalo.addColorStop(1, rgbStr(pal.fondoBorde, 0));
      ctx.fillStyle = gradHalo;
      ctx.beginPath();
      ctx.arc(cx, cy, radioHalo, 0, Math.PI * 2);
      ctx.fill();

      // Anillo 1 (R): trazo exterior completo + 24 marcas radiales hacia el interior
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(inclinacionX, inclinacionY);
      ctx.rotate(estado.rotacion * 0.3);

      ctx.strokeStyle = rgbStr(
        pal.anilloPrimario,
        estado.esOscuro ? 0.34 : 0.22
      );
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 24; i += 1) {
        const deg = i * 15;
        const rad = (deg * Math.PI) / 180;
        const esCardinal = deg % 90 === 0;
        const esCada45 = deg % 45 === 0;
        const largo = esCardinal
          ? Math.max(11, R * 0.062)
          : esCada45
            ? Math.max(8, R * 0.048)
            : Math.max(4, R * 0.025);
        ctx.strokeStyle = esCada45
          ? rgbStr(
              pal.acentoArco,
              estado.esOscuro
                ? (esCardinal ? 0.76 : 0.62) + estado.lockMix * 0.16
                : esCardinal
                  ? 0.62
                  : 0.46
            )
          : rgbStr(
              pal.anilloPrimario,
              estado.esOscuro
                ? estado.dinamicaActual.contrasteTicks + 0.1
                : 0.22
            );
        ctx.lineWidth = esCardinal ? 2.1 : esCada45 ? 1.75 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * (R - largo), Math.sin(rad) * (R - largo));
        ctx.lineTo(Math.cos(rad) * R, Math.sin(rad) * R);
        ctx.stroke();

        if (esCardinal) {
          const rx = Math.cos(rad) * R;
          const ry = Math.sin(rad) * R;
          ctx.fillStyle = rgbStr(pal.nodoCentro, estado.esOscuro ? 0.85 : 0.9);
          ctx.beginPath();
          ctx.arc(rx, ry, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Anillo 2 (r2): 3 arcos luminosos horarios con estela degradada y nodos en doble capa
      const cx2 = cx + offsetArmilarX * 0.22;
      const cy2 = cy + offsetArmilarY * 0.22;
      ctx.save();
      ctx.translate(cx2, cy2);
      ctx.scale(inclinacionX * 0.996, inclinacionY * 0.994);
      ctx.rotate(estado.rotacion * 0.72);

      const alphaArco = estado.esOscuro
        ? 0.52 + estado.lockMix * 0.2
        : 0.38 + estado.lockMix * 0.18;

      const sectores = [
        [0.12, 1.55],
        [2.22, 3.65],
        [4.32, 5.75],
      ];
      const pasosEstela = 6;
      sectores.forEach(([a1, a2]) => {
        for (let s = 0; s < pasosEstela; s += 1) {
          const t0 = s / pasosEstela;
          const t1 = (s + 1) / pasosEstela;
          const segInicio = a1 + (a2 - a1) * t0;
          const segFin = a1 + (a2 - a1) * t1;
          const peso = (t0 + t1) * 0.5;
          ctx.strokeStyle = rgbStr(
            pal.acentoArco,
            alphaArco * (0.28 + peso * 0.88)
          );
          ctx.lineWidth = 1.15 + peso * 1.15;
          ctx.beginPath();
          ctx.arc(0, 0, r2, segInicio, segFin);
          ctx.stroke();
        }

        const nx = Math.cos(a2) * r2;
        const ny = Math.sin(a2) * r2;
        const gradNodo = ctx.createRadialGradient(nx, ny, 0.5, nx, ny, 12);
        gradNodo.addColorStop(0, rgbStr(pal.acentoArco, Math.min(0.95, alphaArco + 0.36)));
        gradNodo.addColorStop(0.55, rgbStr(pal.acentoArco, alphaArco * 0.32));
        gradNodo.addColorStop(1, rgbStr(pal.acentoArco, 0));
        ctx.fillStyle = gradNodo;
        ctx.beginPath();
        ctx.arc(nx, ny, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = rgbStr(pal.acentoArco, Math.min(0.96, alphaArco + 0.35));
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(nx, ny, 4.4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = rgbStr(pal.nodoCentro, estado.esOscuro ? 0.96 : 0.98);
        ctx.beginPath();
        ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // Anillo 3 (r3): arcos antihorarios + 72 micro-marcas finas de alta nitidez
      const cx3 = cx + offsetArmilarX * 0.38;
      const cy3 = cy + offsetArmilarY * 0.38;
      ctx.save();
      ctx.translate(cx3, cy3);
      ctx.scale(inclinacionX * 0.99, inclinacionY * 0.986);
      ctx.rotate(-estado.rotacionContra);

      const alphaRing3 = estado.esOscuro
        ? 0.38 + estado.dinamicaActual.contrasteTicks * 0.3
        : 0.26;
      ctx.strokeStyle = rgbStr(pal.anilloSecundario, alphaRing3);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([24, 14, 8, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, r3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let m = 0; m < 72; m += 1) {
        const theta = (m / 72) * Math.PI * 2;
        const esMayor = m % 6 === 0;
        const len = esMayor ? Math.max(5.5, r3 * 0.048) : Math.max(2.6, r3 * 0.024);
        ctx.lineWidth = esMayor ? 1.25 : 0.8;
        ctx.strokeStyle = esMayor
          ? rgbStr(pal.acentoArco, Math.min(0.85, alphaRing3 + 0.16))
          : rgbStr(pal.anilloPrimario, alphaRing3 * 0.82);
        ctx.beginPath();
        ctx.moveTo(Math.cos(theta) * (r3 - len), Math.sin(theta) * (r3 - len));
        ctx.lineTo(Math.cos(theta) * r3, Math.sin(theta) * r3);
        ctx.stroke();
      }
      ctx.restore();

      // Anillo 4 (r4): nucleo punteado + 4 rombos cardinales bicolores (cero texto)
      const cx4 = cx + offsetArmilarX * 0.52;
      const cy4 = cy + offsetArmilarY * 0.52;
      ctx.save();
      ctx.translate(cx4, cy4);
      ctx.scale(inclinacionX * 0.985, inclinacionY * 0.98);
      ctx.rotate(estado.rotacion * 0.48);

      const alphaRing4 = estado.esOscuro ? 0.38 + estado.lockMix * 0.2 : 0.26;
      ctx.strokeStyle = rgbStr(pal.acentoArco, alphaRing4);
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, r4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let c = 0; c < 4; c += 1) {
        const ang = (c * Math.PI) / 2;
        const rx = Math.cos(ang) * r4;
        const ry = Math.sin(ang) * r4;
        ctx.fillStyle = rgbStr(pal.acentoArco, Math.min(0.9, alphaRing4 + 0.28));
        ctx.beginPath();
        ctx.moveTo(rx, ry - 3.6);
        ctx.lineTo(rx + 3.6, ry);
        ctx.lineTo(rx, ry + 3.6);
        ctx.lineTo(rx - 3.6, ry);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = rgbStr(pal.nodoCentro, estado.esOscuro ? 0.92 : 0.96);
        ctx.beginPath();
        ctx.arc(rx, ry, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // CAPA 5: Campo de 36 micro-particulas orbitales bicolor con nucleo especular
      const radiosAnillos = [R, r2, r3, r4];
      const centrosAnillos = [
        [cx, cy],
        [cx2, cy2],
        [cx3, cy3],
        [cx4, cy4],
      ];

      for (let i = 0; i < estado.particulas.length; i += 1) {
        const p = estado.particulas[i];
        if (enAnimacion) {
          p.angulo += dt * p.velocidad * (0.85 + estado.dinamicaActual.velRotacion * 4.5);
        }

        const radioObjetivo = radiosAnillos[p.anillo] * p.radioBase;
        const [centroX, centroY] = centrosAnillos[p.anillo];
        let px = centroX + Math.cos(p.angulo) * radioObjetivo * inclinacionX;
        let py = centroY + Math.sin(p.angulo) * radioObjetivo * inclinacionY;

        if (enAnimacion && punteroVisible) {
          const dx = px - estado.curX;
          const dy = py - estado.curY;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 150) {
            const empuje = ((150 - dist) / 150) * 18;
            const objetivoDesvX = (dx / dist) * empuje;
            const objetivoDesvY = (dy / dist) * empuje;
            p.desvX += (objetivoDesvX - p.desvX) * Math.min(1, dt * 10);
            p.desvY += (objetivoDesvY - p.desvY) * Math.min(1, dt * 10);
          } else {
            p.desvX += (0 - p.desvX) * Math.min(1, dt * 6);
            p.desvY += (0 - p.desvY) * Math.min(1, dt * 6);
          }
          px += p.desvX;
          py += p.desvY;
        }

        // Mantener cada particula visible debajo de la barra superior y dentro del borde
        if (py < navbarOffset + 4 || py > alto - 4 || px < 4 || px > ancho - 4) {
          continue;
        }

        const brilloBase = estado.esOscuro
          ? 0.48 + Math.sin(estado.faseRespiracion + p.fase) * 0.24
          : 0.3 + Math.sin(estado.faseRespiracion + p.fase) * 0.14;
        const opacidadParticula = Math.max(0.16, Math.min(0.92, brilloBase));
        const colorParticula = p.esAcento ? pal.particulaAcento : pal.particula;

        // Halo exterior fino de la particula
        ctx.fillStyle = rgbStr(colorParticula, opacidadParticula * 0.32);
        ctx.beginPath();
        ctx.arc(px, py, p.tamano * 2.1, 0, Math.PI * 2);
        ctx.fill();

        // Cuerpo de la particula en voz bicolor
        ctx.fillStyle = rgbStr(colorParticula, opacidadParticula);
        ctx.beginPath();
        ctx.arc(px, py, p.tamano, 0, Math.PI * 2);
        ctx.fill();

        // Centro puntual nitido mezclado con nodoCentro
        const centroMix = mezclarRgb(colorParticula, pal.nodoCentro, 0.72);
        ctx.fillStyle = rgbStr(centroMix, Math.min(0.98, opacidadParticula + 0.18));
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.65, p.tamano * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }

      // CAPA 6A: Ondas de choque cromaticas al cambiar de nivel
      if (enAnimacion && estado.ondasNivel.length > 0) {
        const duracionOnda = 950;
        const radioMaxOnda = Math.hypot(ancho, alto) * 0.65;
        estado.ondasNivel = estado.ondasNivel.filter(
          (onda) => ahora - onda.inicio < duracionOnda
        );
        estado.ondasNivel.forEach((onda) => {
          const t = Math.min(1, Math.max(0, (ahora - onda.inicio) / duracionOnda));
          const easeOut = 1 - Math.pow(1 - t, 3);
          const radioOnda = r4 + (radioMaxOnda - r4) * easeOut;
          const alphaOnda = Math.pow(1 - t, 3) * (estado.esOscuro ? 0.48 : 0.3);

          ctx.strokeStyle = rgbStr(onda.acento, alphaOnda);
          ctx.lineWidth = 2.4 - t * 1.4;
          ctx.beginPath();
          ctx.arc(cx, cy, radioOnda, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = rgbStr(onda.color, alphaOnda * 0.55);
          ctx.lineWidth = 10 * (1 - t * 0.6);
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(4, radioOnda - 8), 0, Math.PI * 2);
          ctx.stroke();
        });
      } else {
        estado.ondasNivel = [];
      }

      // CAPA 6B: Lente magnetica del cursor (pointer: fine y spotlight activo)
      if (punteroVisible) {
        const lx = estado.curX;
        const ly = estado.curY;
        const colorLente = estado.vaultLocked ? goldRgb : pal.pulso;

        const gradLente = ctx.createRadialGradient(lx, ly, 4, lx, ly, 190);
        gradLente.addColorStop(
          0,
          rgbStr(colorLente, estado.esOscuro ? 0.16 : 0.09)
        );
        gradLente.addColorStop(
          0.55,
          rgbStr(colorLente, estado.esOscuro ? 0.055 : 0.03)
        );
        gradLente.addColorStop(1, rgbStr(colorLente, 0));
        ctx.fillStyle = gradLente;
        ctx.beginPath();
        ctx.arc(lx, ly, 190, 0, Math.PI * 2);
        ctx.fill();

        // Aro interno continuo r=22px
        ctx.strokeStyle = rgbStr(
          colorLente,
          estado.esOscuro ? 0.38 : 0.26
        );
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(lx, ly, 22, 0, Math.PI * 2);
        ctx.stroke();

        // Aro externo r=34px en 4 segmentos en las esquinas
        ctx.strokeStyle = rgbStr(
          pal.acentoArco,
          estado.esOscuro ? 0.48 : 0.34
        );
        ctx.lineWidth = 1.3;
        const segs = [
          [0.2, 1.37],
          [1.77, 2.94],
          [3.34, 4.51],
          [4.91, 6.08],
        ];
        segs.forEach(([s1, s2]) => {
          ctx.beginPath();
          ctx.arc(lx, ly, 34, s1, s2);
          ctx.stroke();
        });

        // 4 micro-trazos de mira
        ctx.strokeStyle = rgbStr(
          pal.acentoArco,
          estado.esOscuro ? 0.68 : 0.5
        );
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(lx - 29, ly);
        ctx.lineTo(lx - 23, ly);
        ctx.moveTo(lx + 23, ly);
        ctx.lineTo(lx + 29, ly);
        ctx.moveTo(lx, ly - 29);
        ctx.lineTo(lx, ly - 23);
        ctx.moveTo(lx, ly + 23);
        ctx.lineTo(lx, ly + 29);
        ctx.stroke();
      }

      // CAPA 6C: Anillo expansivo calibrado al clic
      if (enAnimacion && estado.pulsos.length > 0) {
        estado.pulsos = estado.pulsos.filter((pulso) => ahora - pulso.inicio < 580);
        estado.pulsos.forEach((pulso) => {
          const progreso = (ahora - pulso.inicio) / 580;
          const radioPulso = 12 + progreso * 108;
          const alphaPulso =
            Math.pow(1 - progreso, 2) * (estado.esOscuro ? 0.52 : 0.34);
          ctx.strokeStyle = rgbStr(pal.pulso, alphaPulso);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(pulso.x, pulso.y, radioPulso, 0, Math.PI * 2);
          ctx.stroke();
        });
      } else if (!enAnimacion) {
        estado.pulsos = [];
      }
    };

    const detenerLoop = () => {
      if (animId !== null) {
        window.cancelAnimationFrame(animId);
        animId = null;
      }
    };

    const bucle = (ahora) => {
      if (!document.hidden) {
        dibujarCuadro(ahora, false);
      }
      if (animacionActiva()) {
        animId = window.requestAnimationFrame(bucle);
      } else {
        animId = null;
      }
    };

    const programarFrame = () => {
      if (animacionActiva() && animId === null) {
        ultimoTiempo = performance.now();
        animId = window.requestAnimationFrame(bucle);
      } else if (!animacionActiva()) {
        detenerLoop();
        dibujarCuadro(performance.now(), true);
      }
    };

    const dispararOndaSiCambia = (nivelPrevio, nivelSiguiente) => {
      if (nivelPrevio === nivelSiguiente || !animacionActiva()) return;
      const temaClave = estado.esOscuro ? 'dark' : 'light';
      const palDest =
        PALETAS_BOVEDA[temaClave][nivelSiguiente] ||
        PALETAS_BOVEDA[temaClave].saludable;
      estado.ondasNivel.push({
        inicio: performance.now(),
        color: [...palDest.nebulosaSecundaria],
        acento: [...palDest.pulso],
      });
      if (estado.ondasNivel.length > 3) {
        estado.ondasNivel.shift();
      }
    };

    const manejarPointerMove = (ev) => {
      if (!seguimientoPunteroActivo()) return;
      estado.cursorActivo = true;
      estado.targetX = ev.clientX;
      estado.targetY = ev.clientY;
      if (!animacionActiva()) {
        estado.curX = ev.clientX;
        estado.curY = ev.clientY;
        dibujarCuadro(performance.now(), true);
      }
    };

    const manejarPointerDown = (ev) => {
      if (!animacionActiva() || !seguimientoPunteroActivo()) return;
      estado.pulsos.push({ x: ev.clientX, y: ev.clientY, inicio: performance.now() });
      if (estado.pulsos.length > 6) {
        estado.pulsos.shift();
      }
    };

    const manejarPreferenciasCambio = (ev) => {
      const detail = ev?.detail || {};
      if (typeof detail.cursor_interactivo === 'boolean') {
        estado.cursorHabilitado = detail.cursor_interactivo;
      }
      if (typeof detail.efecto_spotlight === 'boolean') {
        estado.spotlightHabilitado = detail.efecto_spotlight;
      } else if (typeof detail.spotlight_activo === 'boolean') {
        estado.spotlightHabilitado = detail.spotlight_activo;
      }
      if (!seguimientoPunteroActivo()) {
        estado.cursorActivo = false;
        estado.pulsos = [];
      }
      if (typeof detail.fondo_animado === 'boolean') {
        estado.fondoAnimadoHabilitado = detail.fondo_animado;
      }
      if (typeof detail.animaciones_interfaz === 'boolean') {
        estado.animacionesInterfazHabilitadas =
          detail.animaciones_interfaz && !estado.prefersReducedMotion;
      }
      if (typeof detail.tema === 'string') {
        estado.esOscuro = detail.tema !== 'light';
      }
      dibujarCuadro(performance.now(), !animacionActiva());
      programarFrame();
    };

    const manejarEstadoBoveda = (ev) => {
      const detail = ev?.detail || {};
      const nivelPrevio = estado.nivelObjetivo;

      if (detail.origen === 'global' && detail.nivel !== undefined) {
        estado.nivelBase = normalizarNivelBoveda(detail.nivel);
      }

      if (detail.soloBase === true) {
        return;
      }

      if (detail.restaurarBase === true) {
        estado.mode = typeof detail.mode === 'string' ? detail.mode : 'app';
        estado.vaultLocked = false;
        estado.nivelObjetivo = estado.nivelBase;
      } else if (detail.mode === 'error') {
        estado.mode = 'error';
        estado.vaultLocked = false;
        estado.nivelObjetivo = normalizarNivelBoveda(detail.variant || detail.nivel || 'egeo');
      } else if (detail.mode === 'auth') {
        estado.mode = 'auth';
        if (typeof detail.vaultLocked === 'boolean') {
          estado.vaultLocked = detail.vaultLocked;
        }
        estado.nivelObjetivo =
          typeof detail.nivel === 'string'
            ? normalizarNivelBoveda(detail.nivel)
            : 'saludable';
      } else {
        if (typeof detail.mode === 'string') {
          estado.mode = detail.mode;
        }
        if (typeof detail.vaultLocked === 'boolean') {
          estado.vaultLocked = detail.vaultLocked;
        }
        const rawNivel =
          detail.nivel !== undefined
            ? detail.nivel
            : detail.tier !== undefined
              ? detail.tier
              : detail.tramo;
        if (detail.mode === 'default' && (!rawNivel || rawNivel === 'default')) {
          estado.mode = 'app';
          estado.vaultLocked = false;
          estado.nivelObjetivo = estado.nivelBase;
        } else if (typeof rawNivel === 'string') {
          estado.nivelObjetivo = normalizarNivelBoveda(rawNivel);
        }
      }

      dispararOndaSiCambia(nivelPrevio, estado.nivelObjetivo);

      if (!animacionActiva()) {
        dibujarCuadro(performance.now(), true);
      }
    };

    const manejarVisibilidad = () => {
      ultimoTiempo = performance.now();
      if (document.hidden) {
        detenerLoop();
      } else {
        if (!animacionActiva()) {
          dibujarCuadro(ultimoTiempo, true);
        } else {
          programarFrame();
        }
      }
    };

    const manejarReducedMotionMedia = (ev) => {
      estado.prefersReducedMotion = Boolean(ev.matches);
      if (estado.prefersReducedMotion) {
        estado.animacionesInterfazHabilitadas = false;
      } else {
        estado.animacionesInterfazHabilitadas =
          document.documentElement.getAttribute('data-reduced-motion') !== 'true';
      }
      programarFrame();
    };

    const manejarResize = () => {
      redimensionar();
      dibujarCuadro(performance.now(), !animacionActiva());
    };

    const observadorHtml = new MutationObserver(() => {
      estado.esOscuro = leerTemaOscuro();
      estado.spotlightHabilitado = leerSpotlightHtml();
      estado.animacionesInterfazHabilitadas = !leerReducedPref();
      if (!seguimientoPunteroActivo()) {
        estado.cursorActivo = false;
        estado.pulsos = [];
      }
      if (!animacionActiva()) {
        detenerLoop();
        dibujarCuadro(performance.now(), true);
      } else {
        programarFrame();
      }
    });

    observadorHtml.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-reduced-motion', 'data-spotlight'],
    });

    redimensionar();
    window.addEventListener('resize', manejarResize, { passive: true });
    if (esPunteroFino) {
      window.addEventListener('pointermove', manejarPointerMove, { passive: true });
    }
    window.addEventListener('pointerdown', manejarPointerDown, { passive: true });
    window.addEventListener('solon:vault-state', manejarEstadoBoveda);
    window.addEventListener('solon:prefs-change', manejarPreferenciasCambio);
    document.addEventListener('visibilitychange', manejarVisibilidad);
    mediaReducedMotion?.addEventListener?.('change', manejarReducedMotionMedia);

    dibujarCuadro(performance.now(), true);
    programarFrame();

    return () => {
      detenerLoop();
      observadorHtml.disconnect();
      window.removeEventListener('resize', manejarResize);
      window.removeEventListener('pointermove', manejarPointerMove);
      window.removeEventListener('pointerdown', manejarPointerDown);
      window.removeEventListener('solon:vault-state', manejarEstadoBoveda);
      window.removeEventListener('solon:prefs-change', manejarPreferenciasCambio);
      document.removeEventListener('visibilitychange', manejarVisibilidad);
      mediaReducedMotion?.removeEventListener?.('change', manejarReducedMotionMedia);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="vault-canvas" />;
}
