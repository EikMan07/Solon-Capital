import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Archive, CheckCircle2, CreditCard, Trash2, X } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences';
import { formatearMoneda, normalizarMoneda, tieneValorNumerico } from '../utils/formatters';
import ModalAerospaceShell from './ModalAerospaceShell';
import VistaExitoOrbitalDeuda from './VistaExitoOrbitalDeuda';

const DURACION_AUTOCIERRE_MS = {
  pago: 3400,
  liquidada: 4400,
  archivar: 3400,
  eliminar: 3400,
};

export default function ModalConfirmacionAccionDeuda({
  abierto,
  confirmacion,
  procesando = false,
  onCancelar,
  onConfirmar,
  eventoExito = null,
  onCerrarExito,
}) {
  const { t } = usePreferences();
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
  const restanteMsRef = useRef(DURACION_AUTOCIERRE_MS.pago);
  const ultimoEventoTimerRef = useRef(null);
  const hoverActivoRef = useRef(false);
  const focoInternoActivoRef = useRef(false);
  const ignorandoEnfoqueInicialRef = useRef(false);
  const onCerrarExitoRef = useRef(onCerrarExito);
  onCerrarExitoRef.current = onCerrarExito;

  const tieneConfirmacion = Boolean(abierto && confirmacion);
  const tieneExito = Boolean(eventoExito);
  const estaAbierto = tieneConfirmacion || tieneExito;
  const fase = tieneExito ? 'exito' : 'confirmar';

  const escenaExito =
    eventoExito?.tipo && DURACION_AUTOCIERRE_MS[eventoExito.tipo] ? eventoExito.tipo : 'pago';
  const duracionMs = DURACION_AUTOCIERRE_MS[escenaExito] || DURACION_AUTOCIERRE_MS.pago;
  const eventoExitoId = eventoExito?.idEvento ?? null;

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
    if (!tieneExito) {
      ultimoEventoTimerRef.current = null;
      setPausado(false);
      return undefined;
    }

    if (ultimoEventoTimerRef.current !== eventoExitoId) {
      ultimoEventoTimerRef.current = eventoExitoId;
      restanteMsRef.current = duracionMs;
      setPausado(false);
    }

    if (pausado) {
      return undefined;
    }

    const espera = Math.max(50, restanteMsRef.current);
    inicioTimerRef.current = Date.now();
    timerCierreRef.current = window.setTimeout(() => {
      restanteMsRef.current = 0;
      onCerrarExitoRef.current?.();
    }, espera);

    return () => {
      if (timerCierreRef.current !== null) {
        window.clearTimeout(timerCierreRef.current);
        timerCierreRef.current = null;
      }
      const transcurrido = Date.now() - inicioTimerRef.current;
      restanteMsRef.current = Math.max(0, restanteMsRef.current - transcurrido);
    };
  }, [tieneExito, eventoExitoId, duracionMs, pausado]);

  const sincronizarPausa = () => {
    if (!tieneExito) return;
    setPausado(hoverActivoRef.current || focoInternoActivoRef.current);
  };

  const manejarCerrarModal = () => {
    if (fase === 'exito') {
      onCerrarExitoRef.current?.();
      return;
    }
    if (!procesando) {
      onCancelar?.();
    }
  };

  const tipoConfirmacion = confirmacion?.tipo || 'pago';
  const deudaConfirmacion = confirmacion?.deuda;
  const esHistorial = Boolean(confirmacion?.esHistorial);
  const moneda = normalizarMoneda(deudaConfirmacion?.moneda);
  const tieneSaldo = tieneValorNumerico(deudaConfirmacion?.saldo_pendiente);
  const tieneMeses = tieneValorNumerico(deudaConfirmacion?.meses_restantes);
  const saldoActual = tieneSaldo ? Number(deudaConfirmacion.saldo_pendiente) : null;
  const montoNum = Number(confirmacion?.montoPago);
  const saldoEstimado =
    tieneSaldo && Number.isFinite(montoNum)
      ? Math.max(0, Number((saldoActual - montoNum).toFixed(2)))
      : null;
  const liquidaraDeuda =
    (saldoEstimado !== null && saldoEstimado <= 0.005) ||
    (!tieneSaldo && tieneMeses && Number(deudaConfirmacion.meses_restantes) <= 1);
  const pagosRegistrados = tieneValorNumerico(deudaConfirmacion?.pagos_registrados)
    ? Number(deudaConfirmacion.pagos_registrados)
    : 0;

  let badgeTexto = t('deudas.modalConfirmacion.badgePago');
  let titulo = t('deudas.modalConfirmacion.tituloPago');
  let descripcion = t('deudas.modalConfirmacion.descPago');
  let claseBotonConfirmar = 'btn btn-primary';
  let textoConfirmar = procesando
    ? t('deudas.modalConfirmacion.procesandoPago')
    : t('deudas.modalConfirmacion.btnConfirmarPago');
  let IconoCabecera = CreditCard;
  let IconoBoton = CreditCard;

  if (tipoConfirmacion === 'archivar') {
    badgeTexto = t('deudas.modalConfirmacion.badgeArchivar');
    titulo = t('deudas.modalConfirmacion.tituloArchivar');
    descripcion = t('deudas.modalConfirmacion.descArchivar');
    claseBotonConfirmar = 'btn btn-deuda-archivar-confirm';
    textoConfirmar = procesando
      ? t('deudas.modalConfirmacion.procesandoArchivar')
      : t('deudas.modalConfirmacion.btnConfirmarArchivar');
    IconoCabecera = Archive;
    IconoBoton = Archive;
  } else if (tipoConfirmacion === 'eliminar') {
    badgeTexto = t('deudas.modalConfirmacion.badgeEliminar');
    titulo = esHistorial
      ? t('deudas.modalConfirmacion.tituloEliminarHistorial')
      : t('deudas.modalConfirmacion.tituloEliminar');
    descripcion = esHistorial
      ? t('deudas.modalConfirmacion.descEliminarHistorial')
      : t('deudas.modalConfirmacion.descEliminar');
    claseBotonConfirmar = 'btn btn-deuda-eliminar-confirm';
    textoConfirmar = procesando
      ? t('deudas.modalConfirmacion.procesandoEliminar')
      : esHistorial
        ? t('deudas.modalConfirmacion.btnConfirmarEliminarHistorial')
        : t('deudas.modalConfirmacion.btnConfirmarEliminar');
    IconoCabecera = AlertTriangle;
    IconoBoton = Trash2;
  }

  const clasePanel =
    fase === 'exito'
      ? `modal-exito-deuda modal-exito-deuda--${escenaExito}`
      : `modal-deuda-accion modal-deuda-accion--${tipoConfirmacion}`;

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
      initialFocusRef={fase === 'confirmar' && tipoConfirmacion === 'eliminar' ? btnCancelarRef : panelRef}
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
          <VistaExitoOrbitalDeuda
            key={`fase-exito-${String(eventoExitoId)}`}
            evento={eventoExito}
            onCerrar={() => onCerrarExitoRef.current?.()}
            pausado={pausado}
            duracionMs={duracionMs}
            tituloId={tituloExitoId}
            descId={descExitoId}
            botonCerrarRef={btnContinuarRef}
          />
        ) : confirmacion ? (
          <motion.div
            key="fase-confirmar"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: '1 1 auto' }}
          >
            <div className="modal-header" style={{ flexShrink: 0 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <span className="modal-deuda-badge" data-variante={tipoConfirmacion}>
                  <IconoCabecera size={14} aria-hidden="true" />
                  <span>{badgeTexto}</span>
                </span>
                <h2 id={tituloConfirmarId} style={{ margin: 0, fontSize: '1.08rem' }}>
                  {titulo}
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
                {descripcion}
              </p>

              <div className="modal-deuda-resumen">
                <div className="modal-deuda-resumen-fila">
                  <span className="field-help">{t('deudas.modalConfirmacion.etiquetaDeuda')}</span>
                  <strong style={{ textAlign: 'right' }}>{deudaConfirmacion?.descripcion}</strong>
                </div>

                <div className="modal-deuda-resumen-fila">
                  <span className="field-help">{t('deudas.modalConfirmacion.etiquetaMoneda')}</span>
                  <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                    {moneda}
                  </span>
                </div>

                <div className="modal-deuda-resumen-fila">
                  <span className="field-help">{t('deudas.modalConfirmacion.etiquetaCuota')}</span>
                  <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                    {formatearMoneda(deudaConfirmacion?.cuota_mensual, moneda)}
                  </span>
                </div>

                {tipoConfirmacion === 'pago' && Number.isFinite(montoNum) && (
                  <div className="modal-deuda-resumen-fila modal-deuda-resumen-fila--destacada">
                    <span className="field-help">{t('deudas.modalConfirmacion.etiquetaMontoPago')}</span>
                    <span className="font-mono tabular-nums" style={{ fontWeight: 700, color: 'var(--gold)' }}>
                      {formatearMoneda(montoNum, moneda)}
                    </span>
                  </div>
                )}

                {tipoConfirmacion === 'pago' && tieneSaldo && (
                  <>
                    <div className="modal-deuda-resumen-fila">
                      <span className="field-help">{t('deudas.modalConfirmacion.etiquetaSaldoActual')}</span>
                      <span className="font-mono tabular-nums" style={{ fontWeight: 600 }}>
                        {formatearMoneda(saldoActual, moneda)}
                      </span>
                    </div>
                    {saldoEstimado !== null && (
                      <div className="modal-deuda-resumen-fila">
                        <span className="field-help">{t('deudas.modalConfirmacion.etiquetaSaldoEstimado')}</span>
                        <span className="font-mono tabular-nums" style={{ fontWeight: 700, color: 'var(--ac)' }}>
                          {formatearMoneda(saldoEstimado, moneda)}
                        </span>
                      </div>
                    )}
                  </>
                )}

                {tipoConfirmacion === 'archivar' && tieneSaldo && (
                  <div className="modal-deuda-resumen-fila">
                    <span className="field-help">{t('deudas.modalConfirmacion.etiquetaSaldoResguardado')}</span>
                    <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                      {formatearMoneda(saldoActual, moneda)}
                    </span>
                  </div>
                )}

                {(tipoConfirmacion === 'archivar' || tipoConfirmacion === 'eliminar') && (
                  <div className="modal-deuda-resumen-fila">
                    <span className="field-help">{t('deudas.modalConfirmacion.etiquetaPagosRegistrados')}</span>
                    <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                      {pagosRegistrados}
                    </span>
                  </div>
                )}

                {tipoConfirmacion === 'eliminar' && tieneSaldo && (
                  <div className="modal-deuda-resumen-fila">
                    <span className="field-help">{t('deudas.modalConfirmacion.etiquetaSaldoPendiente')}</span>
                    <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                      {formatearMoneda(saldoActual, moneda)}
                    </span>
                  </div>
                )}
              </div>

              {tipoConfirmacion === 'pago' && liquidaraDeuda && (
                <div className="modal-deuda-aviso-liquidacion" role="status" aria-live="polite">
                  <CheckCircle2 size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span>{t('deudas.modalConfirmacion.avisoLiquidacion')}</span>
                </div>
              )}

              {tipoConfirmacion === 'eliminar' && (
                <div className="modal-deuda-aviso-peligro" role="alert">
                  <AlertTriangle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span>
                    {esHistorial
                      ? t('deudas.modalConfirmacion.avisoPeligroHistorial')
                      : t('deudas.modalConfirmacion.avisoPeligroVigente')}
                  </span>
                </div>
              )}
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
                className={claseBotonConfirmar}
                disabled={procesando}
                onClick={onConfirmar}
              >
                <IconoBoton size={15} aria-hidden="true" />
                <span>{textoConfirmar}</span>
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </ModalAerospaceShell>
  );
}
