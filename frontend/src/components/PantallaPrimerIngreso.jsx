import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import bustoOscuro from '../assets/solon-busto-oscuro.jpg';
import bustoClaro from '../assets/solon-busto-claro.jpg';
import SolonLogo from './SolonLogo';
import { obtenerBienvenidaPorIndice } from '../constants/consejosDiarios';
import { adquirirBloqueoScrollModal } from '../utils/bloqueoScrollModal';
import { formatearFecha } from '../utils/formatters';

const ROLES_VALIDOS = new Set([
  'deudor',
  'asesor_financiero',
  'administrador',
  'auditor_gobernanza',
]);

const CURVA_AERO = [0.22, 1, 0.36, 1];

function traducirSeguro(t, clave) {
  return typeof t === 'function' ? t(clave) : clave;
}

function extraerPrimerNombre(nombreCompleto) {
  const limpio = String(nombreCompleto ?? '').trim();
  if (!limpio) return '';
  return limpio.split(/\s+/)[0] || '';
}

export default function PantallaPrimerIngreso({
  abierto = false,
  nombreUsuario = '',
  rol = 'deudor',
  tema = 'dark',
  locale = 'es-CR',
  animacionesInterfaz = true,
  bienvenidaIndice = 0,
  fechaHoy = null,
  onConfirmar,
  onAccionSecundaria,
  onCerrar,
  t,
}) {
  const tituloId = useId();
  const descId = useId();
  const btnPrimarioRef = useRef(null);
  const elementoPrevioRef = useRef(null);
  const escenarioRef = useRef(null);
  const procesandoRef = useRef(false);
  const onCerrarRef = useRef(onCerrar);
  const onConfirmarRef = useRef(onConfirmar);
  const onSecundariaRef = useRef(onAccionSecundaria);
  onCerrarRef.current = onCerrar;
  onConfirmarRef.current = onConfirmar;
  onSecundariaRef.current = onAccionSecundaria;

  const [procesando, setProcesando] = useState(false);
  const [paralaje, setParalaje] = useState({ x: 0, y: 0 });
  const prefersReducedSystem = useReducedMotion();

  const movimientoReducido =
    Boolean(prefersReducedSystem) || animacionesInterfaz === false;

  const indiceSeguro =
    bienvenidaIndice !== undefined &&
    bienvenidaIndice !== null &&
    Number.isInteger(Number(bienvenidaIndice))
      ? Number(bienvenidaIndice)
      : 0;

  const bienvenidaResuelta = useMemo(
    () => obtenerBienvenidaPorIndice(indiceSeguro),
    [indiceSeguro]
  );

  const rolSeguro = ROLES_VALIDOS.has(rol) ? rol : 'deudor';
  const mostrarRolInstitucional = rolSeguro !== 'deudor';
  const primerNombre = useMemo(() => extraerPrimerNombre(nombreUsuario), [nombreUsuario]);

  const pasosRol = useMemo(
    () =>
      ['01', '02', '03'].map((numero) => ({
        numero,
        titulo: traducirSeguro(t, `consejoDiario.bienvenida.pasos.${rolSeguro}.${numero}.titulo`),
        desc: traducirSeguro(t, `consejoDiario.bienvenida.pasos.${rolSeguro}.${numero}.desc`),
      })),
    [rolSeguro, t]
  );

  const saludoTexto = useMemo(() => {
    if (primerNombre) {
      return traducirSeguro(t, 'consejoDiario.bienvenida.saludoNombre').replace(
        '{nombre}',
        primerNombre
      );
    }
    return traducirSeguro(t, 'consejoDiario.bienvenida.saludoNeutro');
  }, [primerNombre, t]);

  useEffect(() => {
    if (!abierto) {
      procesandoRef.current = false;
      setProcesando(false);
      setParalaje({ x: 0, y: 0 });
    }
  }, [abierto]);

  useEffect(() => {
    if (!abierto || typeof document === 'undefined') return undefined;

    const liberarScroll = adquirirBloqueoScrollModal();
    elementoPrevioRef.current = document.activeElement;

    return () => {
      liberarScroll();
      const previo = elementoPrevioRef.current;
      if (
        previo instanceof HTMLElement &&
        previo.isConnected &&
        document.body.contains(previo)
      ) {
        try {
          previo.focus();
        } catch {
          // Ignora elementos no enfocables al cerrar
        }
      }
    };
  }, [abierto]);

  useEffect(() => {
    if (!abierto || typeof window === 'undefined') return undefined;

    const timerFoco = window.setTimeout(() => {
      if (btnPrimarioRef.current instanceof HTMLElement) {
        try {
          btnPrimarioRef.current.focus();
        } catch {
          // Ignora si el boton aun no acepta foco
        }
      }
    }, 0);

    const manejarEscape = (ev) => {
      if (ev.key === 'Escape' && !procesandoRef.current) {
        onCerrarRef.current?.();
      }
    };

    window.addEventListener('keydown', manejarEscape);
    return () => {
      window.clearTimeout(timerFoco);
      window.removeEventListener('keydown', manejarEscape);
    };
  }, [abierto]);

  const ejecutarAccionUnica = useCallback(async (callbackRef) => {
    if (procesandoRef.current) return;
    procesandoRef.current = true;
    setProcesando(true);
    try {
      await callbackRef.current?.();
    } finally {
      procesandoRef.current = false;
      setProcesando(false);
    }
  }, []);

  const manejarConfirmar = useCallback(
    () => ejecutarAccionUnica(onConfirmarRef),
    [ejecutarAccionUnica]
  );

  const manejarSecundaria = useCallback(
    () => ejecutarAccionUnica(onSecundariaRef),
    [ejecutarAccionUnica]
  );

  const manejarCerrar = useCallback(
    () => ejecutarAccionUnica(onCerrarRef),
    [ejecutarAccionUnica]
  );

  const manejarMovimientoEscenario = useCallback(
    (ev) => {
      if (movimientoReducido || typeof window === 'undefined') return;
      if (
        typeof window.matchMedia === 'function' &&
        !window.matchMedia('(pointer: fine)').matches
      ) {
        return;
      }
      const nodo = escenarioRef.current;
      if (!nodo) return;
      const rect = nodo.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const rx = (ev.clientX - rect.left) / rect.width - 0.5;
      const ry = (ev.clientY - rect.top) / rect.height - 0.5;
      setParalaje({
        x: Number((rx * 10).toFixed(1)),
        y: Number((ry * 8).toFixed(1)),
      });
    },
    [movimientoReducido]
  );

  const limpiarParalaje = useCallback(() => {
    setParalaje({ x: 0, y: 0 });
  }, []);

  if (typeof document === 'undefined') {
    return null;
  }

  const fechaTexto = formatearFecha(fechaHoy || new Date().toISOString(), locale);
  const imagenBusto = tema === 'light' ? bustoClaro : bustoOscuro;

  const variantesContenedor = {
    oculto: movimientoReducido ? { opacity: 1 } : { opacity: 0 },
    visible: {
      opacity: 1,
      transition: movimientoReducido
        ? { duration: 0 }
        : { staggerChildren: 0.07, delayChildren: 0.04 },
    },
  };

  const variantesBloque = {
    oculto: movimientoReducido ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: movimientoReducido
        ? { duration: 0 }
        : { duration: 0.45, ease: CURVA_AERO },
    },
  };

  return createPortal(
    <AnimatePresence>
      {abierto && (
        <motion.div
          key="pantalla-primer-ingreso-overlay"
          className="primer-ingreso-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby={tituloId}
          aria-describedby={descId}
          initial={movimientoReducido ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={movimientoReducido ? undefined : { opacity: 0 }}
          transition={{ duration: movimientoReducido ? 0 : 0.24, ease: CURVA_AERO }}
        >
          <div className="primer-ingreso-ejes" aria-hidden="true">
            <span className="primer-ingreso-eje-v1" />
            <span className="primer-ingreso-eje-v2" />
            <span className="primer-ingreso-eje-h1" />
            <span className="primer-ingreso-eje-h2" />
          </div>

          <div className="primer-ingreso-contenedor">
            <motion.header
              className="primer-ingreso-cabecera"
              initial={movimientoReducido ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: movimientoReducido ? 0 : 0.35, ease: CURVA_AERO }}
            >
              <div className="primer-ingreso-marca">
                <SolonLogo variant="horizontal" size={34} />
              </div>

              <div className="primer-ingreso-meta">
                <span className="primer-ingreso-insignia">
                  {traducirSeguro(t, 'consejoDiario.bienvenida.insignia')}
                </span>
                {mostrarRolInstitucional && (
                  <span className="primer-ingreso-rol-pill">
                    {traducirSeguro(t, `roles.${rolSeguro}`)}
                  </span>
                )}
                <span className="primer-ingreso-fecha font-mono">{fechaTexto}</span>
                <button
                  type="button"
                  className="primer-ingreso-cerrar-btn"
                  aria-label={traducirSeguro(t, 'consejoDiario.bienvenida.cerrarAria')}
                  disabled={procesando}
                  onClick={manejarCerrar}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </motion.header>

            <div className="primer-ingreso-grid">
              <motion.div
                className="primer-ingreso-narrativa"
                variants={variantesContenedor}
                initial="oculto"
                animate="visible"
              >
                <motion.div variants={variantesBloque} className="primer-ingreso-hero">
                  <div className="primer-ingreso-eyebrow">
                    <span>{traducirSeguro(t, 'consejoDiario.bienvenida.etiqueta')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{saludoTexto}</span>
                  </div>
                  <h1 id={tituloId} className="primer-ingreso-titulo">
                    {traducirSeguro(t, bienvenidaResuelta.claveTitulo)}
                  </h1>
                  <p className="primer-ingreso-contexto">
                    {traducirSeguro(t, 'consejoDiario.bienvenida.contexto')}
                  </p>
                </motion.div>

                <motion.blockquote
                  id={descId}
                  variants={variantesBloque}
                  className="primer-ingreso-cita-card"
                >
                  <p className="primer-ingreso-cita-texto">
                    {traducirSeguro(t, bienvenidaResuelta.claveCita)}
                  </p>
                  <footer className="primer-ingreso-cita-autor">
                    — {traducirSeguro(t, 'consejoDiario.bienvenida.autor')}
                  </footer>
                  <p className="primer-ingreso-cita-desc">
                    {traducirSeguro(t, bienvenidaResuelta.claveDescripcion)}
                  </p>
                </motion.blockquote>

                <motion.section
                  variants={variantesBloque}
                  className="primer-ingreso-pasos-bloque"
                  aria-label={traducirSeguro(t, 'consejoDiario.bienvenida.pasosTitulo')}
                >
                  <h2 className="primer-ingreso-pasos-eyebrow">
                    {traducirSeguro(t, 'consejoDiario.bienvenida.pasosTitulo')}
                  </h2>
                  <div className="primer-ingreso-pasos-grid">
                    {pasosRol.map((paso) => (
                      <article key={paso.numero} className="primer-ingreso-paso-card">
                        <span className="primer-ingreso-paso-num font-mono">{paso.numero}</span>
                        <h3 className="primer-ingreso-paso-titulo">{paso.titulo}</h3>
                        <p className="primer-ingreso-paso-desc">{paso.desc}</p>
                      </article>
                    ))}
                  </div>
                </motion.section>

                <motion.div variants={variantesBloque} className="primer-ingreso-acciones">
                  <button
                    ref={btnPrimarioRef}
                    type="button"
                    className="btn btn-primary primer-ingreso-cta-primario"
                    disabled={procesando}
                    onClick={manejarConfirmar}
                  >
                    <span>{traducirSeguro(t, 'consejoDiario.bienvenida.btnComenzar')}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>

                  {rolSeguro === 'deudor' && typeof onAccionSecundaria === 'function' && (
                    <button
                      type="button"
                      className="btn btn-secondary primer-ingreso-cta-secundario"
                      disabled={procesando}
                      onClick={manejarSecundaria}
                    >
                      {traducirSeguro(t, 'consejoDiario.bienvenida.btnConfigurarPerfil')}
                    </button>
                  )}
                </motion.div>

                <motion.p variants={variantesBloque} className="primer-ingreso-pie-legal">
                  {traducirSeguro(t, 'consejoDiario.bienvenida.notaPrivacidad')}
                </motion.p>
              </motion.div>

              <motion.figure
                ref={escenarioRef}
                className="primer-ingreso-museo"
                onMouseMove={manejarMovimientoEscenario}
                onMouseLeave={limpiarParalaje}
                initial={movimientoReducido ? false : { opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: movimientoReducido ? 0 : 0.65, ease: CURVA_AERO }}
              >
                <span className="primer-ingreso-esquina primer-ingreso-esquina--tl" aria-hidden="true" />
                <span className="primer-ingreso-esquina primer-ingreso-esquina--tr" aria-hidden="true" />
                <span className="primer-ingreso-esquina primer-ingreso-esquina--bl" aria-hidden="true" />
                <span className="primer-ingreso-esquina primer-ingreso-esquina--br" aria-hidden="true" />

                <div
                  className="primer-ingreso-museo-marco"
                  style={
                    movimientoReducido
                      ? undefined
                      : {
                          transform: `translate3d(${paralaje.x}px, ${paralaje.y}px, 0)`,
                        }
                  }
                >
                  <img
                    src={imagenBusto}
                    alt={traducirSeguro(t, 'consejoDiario.bienvenida.bustoAlt')}
                    className="primer-ingreso-busto-img"
                  />
                </div>

                <div className="primer-ingreso-mascara-izq" aria-hidden="true" />
                <div className="primer-ingreso-mascara-inf" aria-hidden="true" />

                <figcaption className="primer-ingreso-placa">
                  <div className="primer-ingreso-placa-nombre">
                    {traducirSeguro(t, 'consejoDiario.bienvenida.autor')}
                  </div>
                  <div className="primer-ingreso-placa-sub">
                    {traducirSeguro(t, 'consejoDiario.bienvenida.placaSubtitulo')}
                  </div>
                </figcaption>
              </motion.figure>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
