import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { adquirirBloqueoScrollModal } from '../utils/bloqueoScrollModal';

const TRANSICION_BACKDROP = { duration: 0.2, ease: 'easeOut' };
const RESORTE_PANEL = { type: 'spring', stiffness: 360, damping: 28, mass: 0.85 };

export default function ModalAerospaceShell({
  abierto,
  onCerrar,
  bloquearCierre = false,
  layoutMorph = false,
  shinySweep = false,
  maxWidth = '480px',
  className = '',
  panelRef: externalPanelRef = null,
  initialFocusRef = null,
  desactivarAutoFoco = false,
  role = 'dialog',
  ariaLabelledBy,
  ariaDescribedBy,
  onMouseEnter,
  onMouseLeave,
  onFocusCapture,
  onBlurCapture,
  children,
}) {
  const innerPanelRef = useRef(null);
  const resolvedPanelRef = externalPanelRef || innerPanelRef;
  const elementoPrevioRef = useRef(null);
  const backdropMouseDownRef = useRef(false);
  const onCerrarRef = useRef(onCerrar);
  onCerrarRef.current = onCerrar;

  useEffect(() => {
    if (!abierto || typeof window === 'undefined') return undefined;

    const manejarTecla = (ev) => {
      if (ev.key === 'Escape' && !bloquearCierre) {
        onCerrarRef.current?.();
      }
    };

    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [abierto, bloquearCierre]);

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
    if (!abierto || desactivarAutoFoco || typeof window === 'undefined') return undefined;

    const timerFocus = window.setTimeout(() => {
      const destino = initialFocusRef?.current || resolvedPanelRef.current;
      if (destino instanceof HTMLElement) {
        try {
          destino.focus();
        } catch {
          // Ignora si el destino aun no acepta foco
        }
      }
    }, 0);

    return () => {
      window.clearTimeout(timerFocus);
    };
  }, [abierto, desactivarAutoFoco, initialFocusRef, resolvedPanelRef]);

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {abierto && (
        <motion.div
          key="modal-aerospace-backdrop"
          className="modal-backdrop modal-backdrop--aero"
          role={role}
          aria-modal="true"
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={TRANSICION_BACKDROP}
          onMouseDown={(ev) => {
            backdropMouseDownRef.current = ev.target === ev.currentTarget;
          }}
          onClick={(ev) => {
            const inicioEnFondo = backdropMouseDownRef.current;
            backdropMouseDownRef.current = false;
            if (!bloquearCierre && inicioEnFondo && ev.target === ev.currentTarget) {
              onCerrarRef.current?.();
            }
          }}
        >
          <motion.div
            ref={resolvedPanelRef}
            tabIndex={-1}
            layout={layoutMorph ? 'position' : false}
            className={`modal-panel modal-panel--aero ${className}`.trim()}
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={RESORTE_PANEL}
            onMouseDown={(ev) => ev.stopPropagation()}
            onClick={(ev) => ev.stopPropagation()}
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
            onFocusCapture={onFocusCapture}
            onBlurCapture={onBlurCapture}
            style={{
              maxWidth,
              maxHeight: 'calc(100dvh - 32px)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {shinySweep && <div className="modal-shiny-sweep" aria-hidden="true" />}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
