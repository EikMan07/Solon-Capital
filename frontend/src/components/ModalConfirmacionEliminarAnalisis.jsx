import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences';
import { formatearMoneda, normalizarMoneda, tieneValorNumerico } from '../utils/formatters';
import ModalAerospaceShell from './ModalAerospaceShell';
import SelloOrbitalAnimado from './SelloOrbitalAnimado';

const DURACION_AUTOCIERRE_MS = 3400;

const CONTENEDOR_EXITO = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.04,
    },
  },
};

const CAPA_EXITO = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function ModalConfirmacionEliminarAnalisis({
  analisis,
  procesando = false,
  eventoExito = null,
  onCancelar,
  onConfirmar,
  onCerrarExito,
}) {
  const { t, preferencias } = usePreferences();
  const prefersReducedSystem = useReducedMotion();
  const tituloConfirmarId = useId();
  const descConfirmarId = useId();
  const tituloExitoId = useId();
  const descExitoId = useId();

  const [pausado, setPausado] = useState(false);

  const panelRef = useRef(null);
  const btnCancelarRef = useRef(null);
  const btnContinuarRef = useRef(null);
  const timerCierreRef = useRef(null);
  const inicioTimerRef = useRef(0);
  const restanteMsRef = useRef(DURACION_AUTOCIERRE_MS);
  const ultimoEventoIdRef = useRef(null);
  const hoverActivoRef = useRef(false);
  const focoInternoActivoRef = useRef(false);
  const ignorandoEnfoqueInicialRef = useRef(false);
  const cierreExitoEmitidoRef = useRef(false);
  const onCerrarExitoRef = useRef(onCerrarExito);
  onCerrarExitoRef.current = onCerrarExito;

  const tieneExito = Boolean(eventoExito);
  const estaAbierto = Boolean(analisis || eventoExito);
  const fase = tieneExito ? 'exito' : 'confirmar';
  const eventoExitoId = eventoExito?.idEvento ?? null;
  const movimientoReducido =
    preferencias?.animaciones_interfaz === false || Boolean(prefersReducedSystem);

  const emitirCierreExito = () => {
    if (cierreExitoEmitidoRef.current) {
      return;
    }
    cierreExitoEmitidoRef.current = true;
    if (timerCierreRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(timerCierreRef.current);
      timerCierreRef.current = null;
    }
    restanteMsRef.current = 0;
    onCerrarExitoRef.current?.();
  };

  useEffect(() => {
    if (!tieneExito || typeof window === 'undefined') {
      return undefined;
    }

    hoverActivoRef.current = false;
    focoInternoActivoRef.current = false;
    let focusRafId = null;

    const focusTimer = window.setTimeout(() => {
      if (btnContinuarRef.current) {
        ignorandoEnfoqueInicialRef.current = true;
        try {
          btnContinuarRef.current.focus();
        } catch {
          // Ignora si el boton aun no acepta foco
        }
        focusRafId = window.requestAnimationFrame(() => {
          ignorandoEnfoqueInicialRef.current = false;
          focusRafId = null;
        });
      }
    }, 60);

    return () => {
      window.clearTimeout(focusTimer);
      if (focusRafId !== null) {
        window.cancelAnimationFrame(focusRafId);
      }
      ignorandoEnfoqueInicialRef.current = false;
    };
  }, [tieneExito, eventoExitoId]);

  useEffect(() => {
    if (!tieneExito || typeof window === 'undefined') {
      ultimoEventoIdRef.current = null;
      cierreExitoEmitidoRef.current = false;
      setPausado(false);
      return undefined;
    }

    if (ultimoEventoIdRef.current !== eventoExitoId) {
      ultimoEventoIdRef.current = eventoExitoId;
      cierreExitoEmitidoRef.current = false;
      restanteMsRef.current = DURACION_AUTOCIERRE_MS;
      setPausado(false);
    }

    if (pausado) {
      return undefined;
    }

    const espera = Math.max(50, restanteMsRef.current);
    inicioTimerRef.current = Date.now();
    timerCierreRef.current = window.setTimeout(() => {
      emitirCierreExito();
    }, espera);

    return () => {
      if (timerCierreRef.current !== null) {
        window.clearTimeout(timerCierreRef.current);
        timerCierreRef.current = null;
      }
      const transcurrido = Date.now() - inicioTimerRef.current;
      restanteMsRef.current = Math.max(0, restanteMsRef.current - transcurrido);
    };
  }, [tieneExito, eventoExitoId, pausado]);

  const sincronizarPausa = () => {
    if (!tieneExito) return;
    setPausado(hoverActivoRef.current || focoInternoActivoRef.current);
  };

  const manejarCerrarModal = () => {
    if (fase === 'exito') {
      emitirCierreExito();
      return;
    }
    if (!procesando) {
      onCancelar?.();
    }
  };

  const moneda = normalizarMoneda(analisis?.moneda);
  const costoVisible = tieneValorNumerico(analisis?.costo_total_real)
    ? formatearMoneda(Number(analisis.costo_total_real), moneda)
    : formatearMoneda(0, moneda);
  const comercioTexto =
    analisis?.comercio_nombre_detectado || t('analisis.modalEliminar.comercioNoIndicado');

  const clasePanel =
    fase === 'exito'
      ? 'modal-exito-deuda modal-exito-deuda--eliminar'
      : 'modal-deuda-accion modal-deuda-accion--eliminar';

  return (
    <ModalAerospaceShell
      abierto={estaAbierto}
      onCerrar={manejarCerrarModal}
      bloquearCierre={fase === 'confirmar' && procesando}
      layoutMorph
      shinySweep={fase === 'exito'}
      maxWidth={fase === 'exito' ? '470px' : '500px'}
      className={clasePanel}
      panelRef={panelRef}
      initialFocusRef={btnCancelarRef}
      desactivarAutoFoco={fase === 'exito'}
      ariaLabelledBy={fase === 'exito' ? tituloExitoId : tituloConfirmarId}
      ariaDescribedBy={fase === 'exito' ? descExitoId : descConfirmarId}
      onMouseEnter={() => {
        if (!tieneExito) return;
        hoverActivoRef.current = true;
        sincronizarPausa();
      }}
      onMouseLeave={() => {
        if (!tieneExito) return;
        hoverActivoRef.current = false;
        sincronizarPausa();
      }}
      onFocusCapture={() => {
        if (!tieneExito || ignorandoEnfoqueInicialRef.current) return;
        focoInternoActivoRef.current = true;
        sincronizarPausa();
      }}
      onBlurCapture={(ev) => {
        if (!tieneExito) return;
        const siguiente = ev.relatedTarget;
        if (!panelRef.current || !(siguiente instanceof Node) || !panelRef.current.contains(siguiente)) {
          focoInternoActivoRef.current = false;
          sincronizarPausa();
        }
      }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {fase === 'exito' && eventoExito ? (
          <motion.div
            key={`fase-exito-analisis-${String(eventoExitoId)}`}
            className="modal-exito-escena modal-exito-deuda--eliminar"
            variants={CONTENEDOR_EXITO}
            initial={movimientoReducido ? false : 'hidden'}
            animate="visible"
            style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: '1 1 auto' }}
          >
            <div className="modal-exito-header" style={{ flexShrink: 0 }}>
              <span className="modal-exito-badge" data-variante="eliminar">
                <Trash2 size={14} aria-hidden="true" />
                <span>{t('analisis.modalEliminar.exitoBadge')}</span>
              </span>

              <button
                type="button"
                className="btn modal-exito-close-x"
                onClick={emitirCierreExito}
                aria-label={t('deudas.animacionConfirmacion.cerrarVentana')}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <motion.div variants={CAPA_EXITO} style={{ flexShrink: 0 }}>
              <SelloOrbitalAnimado escena="eliminar" />
            </motion.div>

            <div className="modal-exito-body" style={{ overflowY: 'auto' }}>
              <motion.div variants={CAPA_EXITO} style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <h2 id={tituloExitoId} className="modal-exito-titulo">
                  {t('analisis.modalEliminar.exitoTitulo')}
                </h2>
                {eventoExito.nombreProducto && (
                  <div className="modal-exito-deuda-nombre">{eventoExito.nombreProducto}</div>
                )}
                <p id={descExitoId} className="modal-exito-desc">
                  {t('analisis.modalEliminar.exitoDesc')}
                </p>
              </motion.div>

              {tieneValorNumerico(eventoExito.costoTotalReal) && (
                <motion.div variants={CAPA_EXITO} className="modal-exito-telemetria">
                  <div className="modal-exito-fila">
                    <span className="field-help">{t('analisis.modalEliminar.etiquetaCosto')}</span>
                    <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                      {formatearMoneda(
                        Number(eventoExito.costoTotalReal),
                        normalizarMoneda(eventoExito.moneda)
                      )}
                    </span>
                  </div>
                </motion.div>
              )}
            </div>

            <motion.div variants={CAPA_EXITO} className="modal-exito-footer" style={{ flexShrink: 0 }}>
              <button
                ref={btnContinuarRef}
                type="button"
                className="btn btn-exito-continuar btn-exito-continuar--eliminar"
                onClick={emitirCierreExito}
              >
                {t('deudas.animacionConfirmacion.btnContinuar')}
              </button>
            </motion.div>

            {!movimientoReducido && (
              <div className="modal-exito-autocierre-track" aria-hidden="true">
                <div
                  key={`${String(eventoExitoId)}-${DURACION_AUTOCIERRE_MS}`}
                  className="modal-exito-autocierre-bar"
                  style={{
                    animationDuration: `${DURACION_AUTOCIERRE_MS}ms`,
                    animationPlayState: pausado ? 'paused' : 'running',
                  }}
                />
              </div>
            )}
          </motion.div>
        ) : analisis ? (
          <motion.div
            key="fase-confirmar-eliminar-analisis"
            initial={movimientoReducido ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={movimientoReducido ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: movimientoReducido ? 0 : 0.16, ease: 'easeOut' }}
            style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: '1 1 auto' }}
          >
            <div className="modal-header" style={{ flexShrink: 0 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <span className="modal-deuda-badge" data-variante="eliminar">
                  <AlertTriangle size={14} aria-hidden="true" />
                  <span>{t('analisis.modalEliminar.badge')}</span>
                </span>
                <h2 id={tituloConfirmarId} style={{ margin: 0, fontSize: '1.08rem' }}>
                  {t('analisis.modalEliminar.titulo')}
                </h2>
              </div>

              <button
                type="button"
                className="btn"
                disabled={procesando}
                onClick={onCancelar}
                aria-label={t('deudas.modalConfirmacion.cerrarVentana')}
                style={{ minHeight: '34px', padding: '0.35rem 0.6rem', alignSelf: 'flex-start' }}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div
              className="modal-body"
              style={{
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
              }}
            >
              <p
                id={descConfirmarId}
                style={{ margin: 0, color: 'var(--mu)', fontSize: '0.92rem', lineHeight: 1.58 }}
              >
                {t('analisis.modalEliminar.desc')}
              </p>

              <div className="modal-deuda-resumen">
                <div className="modal-deuda-resumen-fila">
                  <span className="field-help">{t('analisis.modalEliminar.etiquetaProducto')}</span>
                  <strong style={{ textAlign: 'right' }}>{analisis.nombre_producto}</strong>
                </div>

                <div className="modal-deuda-resumen-fila">
                  <span className="field-help">{t('analisis.modalEliminar.etiquetaComercio')}</span>
                  <span style={{ fontWeight: 600, textAlign: 'right' }}>{comercioTexto}</span>
                </div>

                <div className="modal-deuda-resumen-fila">
                  <span className="field-help">{t('analisis.modalEliminar.etiquetaCosto')}</span>
                  <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                    {costoVisible}
                  </span>
                </div>
              </div>

              <div className="modal-deuda-aviso-peligro" role="alert">
                <AlertTriangle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{t('analisis.modalEliminar.avisoPeligro')}</span>
              </div>
            </div>

            <div className="modal-deuda-footer" style={{ flexShrink: 0 }}>
              <button
                ref={btnCancelarRef}
                type="button"
                className="btn btn-secondary"
                disabled={procesando}
                onClick={onCancelar}
              >
                {t('deudas.modalConfirmacion.cancelar')}
              </button>

              <button
                type="button"
                className="btn btn-deuda-eliminar-confirm"
                disabled={procesando}
                onClick={onConfirmar}
              >
                <Trash2 size={15} aria-hidden="true" />
                <span>
                  {procesando
                    ? t('analisis.modalEliminar.procesando')
                    : t('analisis.modalEliminar.btnConfirmar')}
                </span>
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </ModalAerospaceShell>
  );
}
