import { useEffect, useRef } from 'react';

const PALETA_ACENTOS = {
  default: { rgb: [56, 189, 248], lightRgb: [22, 91, 138] },
  saludable: { rgb: [56, 189, 248], lightRgb: [22, 91, 138] },
  precaucion: { rgb: [245, 183, 59], lightRgb: [182, 139, 46] },
  riesgo_alto: { rgb: [249, 115, 22], lightRgb: [194, 65, 12] },
  sobreendeudamiento_critico: { rgb: [244, 63, 94], lightRgb: [185, 28, 28] },
  oro: { rgb: [223, 190, 111], lightRgb: [182, 139, 46] },
  terracota: { rgb: [249, 115, 22], lightRgb: [194, 65, 12] },
  egeo: { rgb: [56, 189, 248], lightRgb: [27, 94, 138] },
  ambar: { rgb: [245, 183, 59], lightRgb: [182, 139, 46] },
};

export function notificarEstadoBoveda(detail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('solon:vault-state', { detail }));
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

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const esPunteroFino =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches;

    const estado = {
      esOscuro: document.documentElement.getAttribute('data-theme') !== 'light',
      cursorHabilitado: true,
      fondoAnimadoHabilitado: !prefersReducedMotion,
      mode: 'default',
      tramo: 'default',
      vaultLocked: false,
      lockMix: 0,
      scaleActual: 1,
      rotacion: 0,
      colorActual: [...PALETA_ACENTOS.default.rgb],
      cursorActivo: false,
      targetX: 0,
      targetY: 0,
      curX: 0,
      curY: 0,
      pulsos: [],
    };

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
        estado.curX = ancho * 0.52;
        estado.curY = alto * 0.46;
        estado.targetX = estado.curX;
        estado.targetY = estado.curY;
      }
    };

    const dibujarCuadro = (ahora) => {
      const dt = Math.min(0.05, Math.max(0.001, (ahora - ultimoTiempo) / 1000));
      ultimoTiempo = ahora;

      if (estado.fondoAnimadoHabilitado && !prefersReducedMotion) {
        estado.rotacion += dt * (estado.vaultLocked ? 0.17 : 0.1);
      }

      const objetivoScale = estado.vaultLocked ? 0.92 : 1.0;
      estado.scaleActual += (objetivoScale - estado.scaleActual) * Math.min(1, dt * 6);
      estado.lockMix += ((estado.vaultLocked ? 1 : 0) - estado.lockMix) * Math.min(1, dt * 6);

      const confTramo = PALETA_ACENTOS[estado.tramo] || PALETA_ACENTOS.default;
      const baseRgb = estado.esOscuro ? confTramo.rgb : confTramo.lightRgb;
      const goldRgb = estado.esOscuro ? [224, 179, 84] : [182, 139, 46];

      const rgbDestino = [
        baseRgb[0] + (goldRgb[0] - baseRgb[0]) * estado.lockMix,
        baseRgb[1] + (goldRgb[1] - baseRgb[1]) * estado.lockMix,
        baseRgb[2] + (goldRgb[2] - baseRgb[2]) * estado.lockMix,
      ];

      for (let i = 0; i < 3; i += 1) {
        estado.colorActual[i] += (rgbDestino[i] - estado.colorActual[i]) * Math.min(1, dt * 5.5);
      }

      estado.curX += (estado.targetX - estado.curX) * Math.min(1, dt * 8.4);
      estado.curY += (estado.targetY - estado.curY) * Math.min(1, dt * 8.4);

      const ar = Math.round(estado.colorActual[0]);
      const ag = Math.round(estado.colorActual[1]);
      const ab = Math.round(estado.colorActual[2]);
      const [gr, gg, gb] = goldRgb;

      // 1. Atmósfera de fondo
      ctx.fillStyle = estado.esOscuro ? '#060D19' : '#F4F6FA';
      ctx.fillRect(0, 0, ancho, alto);

      const esCentrado = estado.mode === 'auth' || estado.mode === 'error';
      const cxGlow = ancho * 0.5;
      const cyGlow = esCentrado ? alto * 0.5 : alto * 0.28;
      const gradAtmosfera = ctx.createRadialGradient(
        cxGlow,
        cyGlow,
        20,
        cxGlow,
        cyGlow,
        Math.max(ancho, alto) * 0.72
      );
      if (estado.esOscuro) {
        gradAtmosfera.addColorStop(0, 'rgba(20, 62, 108, 0.28)');
        gradAtmosfera.addColorStop(0.55, 'rgba(10, 26, 52, 0.14)');
        gradAtmosfera.addColorStop(1, 'rgba(6, 13, 25, 0)');
      } else {
        gradAtmosfera.addColorStop(0, 'rgba(15, 41, 66, 0.06)');
        gradAtmosfera.addColorStop(1, 'rgba(244, 246, 250, 0)');
      }
      ctx.fillStyle = gradAtmosfera;
      ctx.fillRect(0, 0, ancho, alto);

      // 2. 6 Columnas de luz arquitectónicas verticales con sutil paralaje
      const paralajeNormX = ancho > 0 ? (estado.curX / ancho - 0.5) * 2 : 0;
      const paralajeNormY = alto > 0 ? (estado.curY / alto - 0.5) * 2 : 0;
      const offsetCol =
        esPunteroFino && estado.cursorHabilitado && estado.cursorActivo ? paralajeNormX * 14 : 0;
      const totalColumnas = 6;
      const anchoCol = ancho / totalColumnas;

      for (let i = 1; i < totalColumnas; i += 1) {
        const x = i * anchoCol + offsetCol * (i % 2 === 0 ? 0.8 : -0.6);
        const gradCol = ctx.createLinearGradient(x, 0, x, alto);
        if (estado.esOscuro) {
          gradCol.addColorStop(0, 'rgba(56, 189, 248, 0)');
          gradCol.addColorStop(0.45, `rgba(${ar}, ${ag}, ${ab}, 0.09)`);
          gradCol.addColorStop(1, 'rgba(224, 179, 84, 0)');
        } else {
          gradCol.addColorStop(0, 'rgba(15, 41, 66, 0)');
          gradCol.addColorStop(0.48, 'rgba(15, 41, 66, 0.05)');
          gradCol.addColorStop(1, 'rgba(182, 139, 46, 0)');
        }
        ctx.strokeStyle = gradCol;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, alto);
        ctx.stroke();
      }

      // 3. Centro dinámico de la Bóveda de Solón
      const esAuth = estado.mode === 'auth';
      const cxBase = esCentrado ? ancho * 0.5 : ancho * 0.52;
      const cyBase = esCentrado ? alto * 0.5 : alto * 0.46;
      const paralajeCentroX =
        !esCentrado && esPunteroFino && estado.cursorHabilitado && estado.cursorActivo
          ? paralajeNormX * 14
          : 0;
      const paralajeCentroY =
        !esCentrado && esPunteroFino && estado.cursorHabilitado && estado.cursorActivo
          ? paralajeNormY * 10
          : 0;
      const cx = cxBase + paralajeCentroX;
      const cy = cyBase + paralajeCentroY;
      const R = Math.min(ancho, alto) * (esCentrado ? 0.44 : 0.42) * estado.scaleActual;

      // Halo secundario suave (refuerzo dorado en vaultLocked)
      const gradHalo = ctx.createRadialGradient(cx, cy, R * 0.12, cx, cy, R * 1.15);
      const opHaloBase = estado.esOscuro ? 0.11 + estado.lockMix * 0.14 : 0.06 + estado.lockMix * 0.07;
      gradHalo.addColorStop(0, `rgba(${gr}, ${gg}, ${gb}, ${opHaloBase})`);
      gradHalo.addColorStop(0.55, `rgba(${ar}, ${ag}, ${ab}, ${estado.esOscuro ? 0.07 : 0.035})`);
      gradHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gradHalo;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Anillo 1 (R * 1.0): trazo continuo + 24 marcas radiales cada 15° (cada 45° en Oro Ático)
      const radio1 = R * 1.0;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(estado.rotacion * 0.25);

      ctx.strokeStyle = estado.esOscuro
        ? `rgba(${ar}, ${ag}, ${ab}, 0.22)`
        : 'rgba(15, 41, 66, 0.14)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, radio1, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 24; i += 1) {
        const deg = i * 15;
        const rad = (deg * Math.PI) / 180;
        const esCada45 = deg % 45 === 0;
        const largo = esCada45 ? 12 : 6;
        ctx.strokeStyle = esCada45
          ? `rgba(${gr}, ${gg}, ${gb}, ${estado.esOscuro ? 0.45 + estado.lockMix * 0.2 : 0.36})`
          : estado.esOscuro
            ? `rgba(${ar}, ${ag}, ${ab}, 0.24)`
            : 'rgba(15, 41, 66, 0.16)';
        ctx.lineWidth = esCada45 ? 1.7 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * (radio1 - largo), Math.sin(rad) * (radio1 - largo));
        ctx.lineTo(Math.cos(rad) * radio1, Math.sin(rad) * radio1);
        ctx.stroke();
      }
      ctx.restore();

      // Anillo 2 (R * 0.80): 3 arcos discontinuos horarios con 3 nodos luminosos
      const radio2 = R * 0.8;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(estado.rotacion * 0.65);

      const alphaGoldRing = estado.esOscuro
        ? 0.34 + estado.lockMix * 0.24
        : 0.28 + estado.lockMix * 0.2;
      ctx.strokeStyle = `rgba(${gr}, ${gg}, ${gb}, ${alphaGoldRing})`;
      ctx.lineWidth = 1.8;

      const sectores = [
        [0.12, 1.55],
        [2.22, 3.65],
        [4.32, 5.75],
      ];
      sectores.forEach(([a1, a2]) => {
        ctx.beginPath();
        ctx.arc(0, 0, radio2, a1, a2);
        ctx.stroke();

        const nx = Math.cos(a2) * radio2;
        const ny = Math.sin(a2) * radio2;
        ctx.fillStyle = `rgba(${gr}, ${gg}, ${gb}, ${Math.min(0.9, alphaGoldRing + 0.32)})`;
        ctx.beginPath();
        ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // Anillo 3 (R * 0.60): arcos antihorarios en acento activo + 72 micro-marcas finas
      const radio3 = R * 0.6;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-estado.rotacion * 0.85);

      const alphaAcentoRing = estado.esOscuro ? 0.28 : 0.2;
      ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${alphaAcentoRing})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([26, 14, 8, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, radio3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let m = 0; m < 72; m += 1) {
        const theta = (m / 72) * Math.PI * 2;
        const esMayor = m % 6 === 0;
        const len = esMayor ? 7 : 3.5;
        ctx.lineWidth = esMayor ? 1.15 : 0.7;
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${esMayor ? alphaAcentoRing + 0.08 : alphaAcentoRing * 0.7})`;
        ctx.beginPath();
        ctx.moveTo(Math.cos(theta) * (radio3 - len), Math.sin(theta) * (radio3 - len));
        ctx.lineTo(Math.cos(theta) * radio3, Math.sin(theta) * radio3);
        ctx.stroke();
      }
      ctx.restore();

      // Anillo 4 (R * 0.40): línea punteada + 4 micro-cotas en JetBrains Mono
      const radio4 = R * 0.4;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(estado.rotacion * 0.4);
      ctx.strokeStyle = `rgba(${gr}, ${gg}, ${gb}, ${estado.esOscuro ? 0.26 + estado.lockMix * 0.2 : 0.2})`;
      ctx.lineWidth = 1.15;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, radio4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      if (ancho >= 680) {
        ctx.save();
        ctx.font = '600 10px "JetBrains Mono", monospace';
        const opTexto = estado.esOscuro ? 0.2 : 0.16;
        ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${opTexto})`;
        ctx.textAlign = 'center';
        ctx.fillText('BCCR 317 · 318', cx + R * 0.68, cy - R * 0.62);
        ctx.fillText('TIR', cx - R * 0.74, cy - R * 0.28);
        ctx.fillStyle = `rgba(${gr}, ${gg}, ${gb}, ${opTexto})`;
        ctx.fillText('DTI', cx + R * 0.72, cy + R * 0.34);
        ctx.fillText('LEY 8968', cx - R * 0.64, cy + R * 0.66);
        ctx.restore();
      }

      // 4. Lente magnética de telemetría en cursor (pointer: fine)
      if (esPunteroFino && estado.cursorHabilitado && estado.cursorActivo) {
        const lx = estado.curX;
        const ly = estado.curY;
        const [lr, lg, lb] = esAuth || estado.vaultLocked ? goldRgb : [ar, ag, ab];

        const gradLente = ctx.createRadialGradient(lx, ly, 4, lx, ly, 180);
        gradLente.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${estado.esOscuro ? 0.12 : 0.08})`);
        gradLente.addColorStop(0.55, `rgba(${lr}, ${lg}, ${lb}, ${estado.esOscuro ? 0.04 : 0.025})`);
        gradLente.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = gradLente;
        ctx.beginPath();
        ctx.arc(lx, ly, 180, 0, Math.PI * 2);
        ctx.fill();

        // Aro interno continuo r=22px
        ctx.strokeStyle = `rgba(${lr}, ${lg}, ${lb}, ${estado.esOscuro ? 0.34 : 0.24})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(lx, ly, 22, 0, Math.PI * 2);
        ctx.stroke();

        // Aro externo r=34px en 4 segmentos en las esquinas
        ctx.strokeStyle = `rgba(${gr}, ${gg}, ${gb}, ${estado.esOscuro ? 0.42 : 0.32})`;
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

        // 4 micro-trazos de mira de 6px en Oro Ático
        ctx.strokeStyle = `rgba(${gr}, ${gg}, ${gb}, ${estado.esOscuro ? 0.65 : 0.5})`;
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

      // 5. Anillo expansivo calibrado al clic (12px -> 110px en 550ms)
      if (estado.pulsos.length > 0) {
        estado.pulsos = estado.pulsos.filter((pulso) => ahora - pulso.inicio < 550);
        estado.pulsos.forEach((pulso) => {
          const progreso = (ahora - pulso.inicio) / 550;
          const radioPulso = 12 + progreso * 98;
          const alphaPulso = (1 - progreso) * (estado.esOscuro ? 0.48 : 0.32);
          ctx.strokeStyle = `rgba(${gr}, ${gg}, ${gb}, ${Math.max(0, alphaPulso)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(pulso.x, pulso.y, radioPulso, 0, Math.PI * 2);
          ctx.stroke();
        });
      }
    };

    const bucle = (ahora) => {
      if (!document.hidden) {
        dibujarCuadro(ahora);
      }
      if (estado.fondoAnimadoHabilitado && !prefersReducedMotion) {
        animId = window.requestAnimationFrame(bucle);
      } else {
        animId = null;
      }
    };

    const programarFrame = () => {
      if (estado.fondoAnimadoHabilitado && !prefersReducedMotion && animId === null) {
        ultimoTiempo = performance.now();
        animId = window.requestAnimationFrame(bucle);
      }
    };

    const manejarPointerMove = (ev) => {
      if (!estado.cursorHabilitado) return;
      estado.cursorActivo = true;
      estado.targetX = ev.clientX;
      estado.targetY = ev.clientY;
      if (!estado.fondoAnimadoHabilitado || prefersReducedMotion) {
        estado.curX = ev.clientX;
        estado.curY = ev.clientY;
        dibujarCuadro(performance.now());
      }
    };

    const manejarPointerDown = (ev) => {
      if (prefersReducedMotion || !estado.cursorHabilitado || !estado.fondoAnimadoHabilitado) return;
      estado.pulsos.push({ x: ev.clientX, y: ev.clientY, inicio: performance.now() });
      if (estado.pulsos.length > 6) {
        estado.pulsos.shift();
      }
    };

    const manejarPreferenciasCambio = (ev) => {
      const detail = ev?.detail || {};
      if (typeof detail.cursor_interactivo === 'boolean') {
        estado.cursorHabilitado = detail.cursor_interactivo;
        if (!estado.cursorHabilitado) {
          estado.cursorActivo = false;
          estado.pulsos = [];
        }
      }
      if (typeof detail.fondo_animado === 'boolean') {
        estado.fondoAnimadoHabilitado = detail.fondo_animado && !prefersReducedMotion;
        if (!estado.fondoAnimadoHabilitado && animId !== null) {
          window.cancelAnimationFrame(animId);
          animId = null;
        }
      }
      if (typeof detail.tema === 'string') {
        estado.esOscuro = detail.tema !== 'light';
      }
      dibujarCuadro(performance.now());
      programarFrame();
    };

    const manejarEstadoBoveda = (ev) => {
      const detail = ev?.detail || {};
      if (typeof detail.mode === 'string') {
        estado.mode = detail.mode;
      }
      if (detail.mode === 'error') {
        estado.vaultLocked = false;
        estado.tramo =
          typeof detail.variant === 'string' && PALETA_ACENTOS[detail.variant]
            ? detail.variant
            : 'egeo';
      } else {
        const tramoNuevo = typeof detail.tier === 'string' ? detail.tier : detail.tramo;
        if (typeof tramoNuevo === 'string') {
          estado.tramo = tramoNuevo;
        } else if (detail.mode === 'default') {
          estado.tramo = 'default';
        }
        if (typeof detail.vaultLocked === 'boolean') {
          estado.vaultLocked = detail.vaultLocked;
        }
      }
      if (!estado.fondoAnimadoHabilitado || prefersReducedMotion) {
        dibujarCuadro(performance.now());
      }
    };

    const manejarVisibilidad = () => {
      ultimoTiempo = performance.now();
      if (!document.hidden && (!estado.fondoAnimadoHabilitado || prefersReducedMotion)) {
        dibujarCuadro(ultimoTiempo);
      }
    };

    const observadorTema = new MutationObserver(() => {
      estado.esOscuro = document.documentElement.getAttribute('data-theme') !== 'light';
      if (!estado.fondoAnimadoHabilitado || prefersReducedMotion) {
        dibujarCuadro(performance.now());
      }
    });
    observadorTema.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    redimensionar();
    window.addEventListener('resize', redimensionar, { passive: true });
    if (esPunteroFino) {
      window.addEventListener('pointermove', manejarPointerMove, { passive: true });
    }
    window.addEventListener('pointerdown', manejarPointerDown, { passive: true });
    window.addEventListener('solon:vault-state', manejarEstadoBoveda);
    window.addEventListener('solon:prefs-change', manejarPreferenciasCambio);
    document.addEventListener('visibilitychange', manejarVisibilidad);

    dibujarCuadro(performance.now());
    programarFrame();

    return () => {
      if (animId !== null) {
        window.cancelAnimationFrame(animId);
      }
      observadorTema.disconnect();
      window.removeEventListener('resize', redimensionar);
      window.removeEventListener('pointermove', manejarPointerMove);
      window.removeEventListener('pointerdown', manejarPointerDown);
      window.removeEventListener('solon:vault-state', manejarEstadoBoveda);
      window.removeEventListener('solon:prefs-change', manejarPreferenciasCambio);
      document.removeEventListener('visibilitychange', manejarVisibilidad);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="vault-canvas" />;
}
