import { motion, useReducedMotion } from 'framer-motion';
import { Archive, Award, CheckCircle2, CreditCard, Trash2, X } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences';
import { formatearMoneda, normalizarMoneda } from '../utils/formatters';
import CountUpNumero from './CountUpNumero';
import SelloOrbitalAnimado from './SelloOrbitalAnimado';

function esNumeroValido(valor) {
  return valor !== null && valor !== undefined && valor !== '' && Number.isFinite(Number(valor));
}

function acotarPorcentaje(valor) {
  if (!esNumeroValido(valor)) return 0;
  return Math.min(100, Math.max(0, Number(valor)));
}

const CONTENEDOR_STAGGER = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.04,
    },
  },
};

const CAPA_REVELACION = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function VistaExitoOrbitalDeuda({
  evento,
  onCerrar,
  pausado = false,
  duracionMs = 3400,
  tituloId,
  descId,
  botonCerrarRef,
}) {
  const { t, preferencias } = usePreferences();
  const prefersReducedSystem = useReducedMotion();

  if (!evento) {
    return null;
  }

  const escena =
    evento.tipo && ['pago', 'liquidada', 'archivar', 'eliminar'].includes(evento.tipo)
      ? evento.tipo
      : 'pago';
  const moneda = normalizarMoneda(evento.moneda);
  const origenHistorial = Boolean(evento.origenHistorial);
  const movimientoReducido =
    preferencias?.animaciones_interfaz === false || Boolean(prefersReducedSystem);

  const tieneMontoAplicado = esNumeroValido(evento.montoAplicado);
  const tieneSaldoAnterior = esNumeroValido(evento.saldoAnterior);
  const tieneSaldoNuevo = esNumeroValido(evento.saldoNuevo);
  const tieneSaldoResguardado = esNumeroValido(evento.saldoResguardado);
  const tieneCuota = esNumeroValido(evento.cuotaMensual);
  const tienePagos = esNumeroValido(evento.pagosRegistrados);
  const tieneProgreso =
    escena === 'liquidada' ||
    esNumeroValido(evento.progresoNuevo) ||
    esNumeroValido(evento.progresoAnterior);

  const progresoInicio = acotarPorcentaje(
    esNumeroValido(evento.progresoAnterior) ? evento.progresoAnterior : 0
  );
  const progresoFinal =
    escena === 'liquidada'
      ? 100
      : acotarPorcentaje(
          esNumeroValido(evento.progresoNuevo) ? evento.progresoNuevo : progresoInicio
        );
  const saldoInicioCountUp = tieneSaldoAnterior
    ? Number(evento.saldoAnterior)
    : tieneSaldoNuevo
      ? Number(evento.saldoNuevo)
      : 0;

  let badgeTexto = t('deudas.animacionConfirmacion.badgePago');
  let tituloTexto = t('deudas.animacionConfirmacion.tituloPago');
  let descTexto = t('deudas.animacionConfirmacion.descPago');
  let IconoBadge = CreditCard;

  if (escena === 'liquidada') {
    badgeTexto = t('deudas.animacionConfirmacion.badgeLiquidada');
    tituloTexto = t('deudas.animacionConfirmacion.tituloLiquidada');
    descTexto = t('deudas.animacionConfirmacion.descLiquidada');
    IconoBadge = Award;
  } else if (escena === 'archivar') {
    badgeTexto = t('deudas.animacionConfirmacion.badgeArchivar');
    tituloTexto = t('deudas.animacionConfirmacion.tituloArchivar');
    descTexto = t('deudas.animacionConfirmacion.descArchivar');
    IconoBadge = Archive;
  } else if (escena === 'eliminar') {
    badgeTexto = t('deudas.animacionConfirmacion.badgeEliminar');
    tituloTexto = origenHistorial
      ? t('deudas.animacionConfirmacion.tituloEliminarHistorial')
      : t('deudas.animacionConfirmacion.tituloEliminar');
    descTexto = origenHistorial
      ? t('deudas.animacionConfirmacion.descEliminarHistorial')
      : t('deudas.animacionConfirmacion.descEliminar');
    IconoBadge = Trash2;
  }

  return (
    <motion.div
      className={`modal-exito-escena modal-exito-deuda--${escena}`}
      variants={CONTENEDOR_STAGGER}
      initial={movimientoReducido ? false : 'hidden'}
      animate="visible"
      style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: '1 1 auto' }}
    >
      <div className="modal-exito-header" style={{ flexShrink: 0 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
          <span className="modal-exito-badge" data-variante={escena}>
            <IconoBadge size={14} aria-hidden="true" />
            <span>{badgeTexto}</span>
          </span>
          {escena === 'liquidada' && (
            <span className="modal-exito-insignia-cien font-mono tabular-nums">100%</span>
          )}
        </div>

        <button
          type="button"
          className="btn modal-exito-close-x"
          onClick={onCerrar}
          aria-label={t('deudas.animacionConfirmacion.cerrarVentana')}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <motion.div variants={CAPA_REVELACION} style={{ flexShrink: 0 }}>
        <SelloOrbitalAnimado escena={escena} />
      </motion.div>

      <div className="modal-exito-body" style={{ overflowY: 'auto' }}>
        <motion.div variants={CAPA_REVELACION} style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <h2 id={tituloId} className="modal-exito-titulo">
            {tituloTexto}
          </h2>
          {evento.descripcion && (
            <div className="modal-exito-deuda-nombre">{evento.descripcion}</div>
          )}
          <p id={descId} className="modal-exito-desc">
            {descTexto}
          </p>
        </motion.div>

        <motion.div variants={CAPA_REVELACION} className="modal-exito-telemetria">
          {escena === 'pago' && (
            <>
              {tieneMontoAplicado && (
                <div className="modal-exito-fila">
                  <span className="field-help">
                    {t('deudas.animacionConfirmacion.etiquetaMontoAplicado')}
                  </span>
                  <CountUpNumero
                    desde={0}
                    hasta={evento.montoAplicado}
                    formatear={(n) => formatearMoneda(n, moneda)}
                    className="font-mono modal-exito-valor-acento"
                  />
                </div>
              )}

              {tieneSaldoNuevo && (
                <div className="modal-exito-fila">
                  <span className="field-help">
                    {t('deudas.animacionConfirmacion.etiquetaSaldoActual')}
                  </span>
                  <CountUpNumero
                    desde={saldoInicioCountUp}
                    hasta={evento.saldoNuevo}
                    formatear={(n) => formatearMoneda(n, moneda)}
                    className="font-mono"
                  />
                </div>
              )}

              {tieneProgreso && (
                <div className="modal-exito-progreso-bloque">
                  <div className="modal-exito-fila">
                    <span className="field-help">
                      {t('deudas.animacionConfirmacion.etiquetaAvance')}
                    </span>
                    <span className="font-mono tabular-nums modal-exito-valor-secundario">
                      {progresoInicio}% →{' '}
                      <CountUpNumero
                        desde={progresoInicio}
                        hasta={progresoFinal}
                        formatear={(n) => `${Number(n.toFixed(1))}%`}
                      />
                    </span>
                  </div>
                  <div className="modal-exito-progreso-track" aria-hidden="true">
                    <motion.div
                      className="modal-exito-progreso-fill"
                      initial={movimientoReducido ? false : { width: `${progresoInicio}%` }}
                      animate={{ width: `${progresoFinal}%` }}
                      transition={
                        movimientoReducido
                          ? { duration: 0 }
                          : { duration: 0.68, ease: [0.16, 1, 0.3, 1] }
                      }
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {escena === 'liquidada' && (
            <>
              {tieneMontoAplicado && (
                <div className="modal-exito-fila">
                  <span className="field-help">
                    {t('deudas.animacionConfirmacion.etiquetaPagoFinal')}
                  </span>
                  <CountUpNumero
                    desde={0}
                    hasta={evento.montoAplicado}
                    formatear={(n) => formatearMoneda(n, moneda)}
                    className="font-mono modal-exito-valor-acento"
                  />
                </div>
              )}

              <div className="modal-exito-fila">
                <span className="field-help">
                  {t('deudas.animacionConfirmacion.etiquetaSaldoPendiente')}
                </span>
                <CountUpNumero
                  desde={saldoInicioCountUp}
                  hasta={tieneSaldoNuevo ? evento.saldoNuevo : 0}
                  formatear={(n) => formatearMoneda(n, moneda)}
                  className="font-mono"
                />
              </div>

              {tieneCuota && (
                <div className="modal-exito-fila">
                  <span className="field-help">
                    {t('deudas.animacionConfirmacion.etiquetaCuotaLiberada')}
                  </span>
                  <span className="font-mono tabular-nums modal-exito-valor-secundario">
                    {formatearMoneda(evento.cuotaMensual, moneda)}
                  </span>
                </div>
              )}

              <div className="modal-exito-progreso-bloque">
                <div className="modal-exito-fila">
                  <span className="field-help">
                    {t('deudas.animacionConfirmacion.etiquetaAvance')}
                  </span>
                  <span className="font-mono tabular-nums modal-exito-valor-acento">
                    {progresoInicio}% →{' '}
                    <CountUpNumero
                      desde={progresoInicio}
                      hasta={100}
                      formatear={(n) => `${Math.round(n)}%`}
                    />
                  </span>
                </div>
                <div className="modal-exito-progreso-track" aria-hidden="true">
                  <motion.div
                    className="modal-exito-progreso-fill"
                    initial={movimientoReducido ? false : { width: `${progresoInicio}%` }}
                    animate={{ width: '100%' }}
                    transition={
                      movimientoReducido
                        ? { duration: 0 }
                        : { duration: 0.72, ease: [0.16, 1, 0.3, 1] }
                    }
                  />
                </div>
              </div>

              <div className="modal-exito-nota-historial" role="status" aria-live="polite">
                <CheckCircle2 size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{t('deudas.animacionConfirmacion.notaHistorialLiquidada')}</span>
              </div>
            </>
          )}

          {escena === 'archivar' && (
            <>
              {tieneCuota && (
                <div className="modal-exito-fila">
                  <span className="field-help">
                    {t('deudas.animacionConfirmacion.etiquetaCuotaLiberada')}
                  </span>
                  <CountUpNumero
                    desde={0}
                    hasta={evento.cuotaMensual}
                    formatear={(n) => formatearMoneda(n, moneda)}
                    className="font-mono modal-exito-valor-acento"
                  />
                </div>
              )}

              {tieneSaldoResguardado && (
                <div className="modal-exito-fila">
                  <span className="field-help">
                    {t('deudas.animacionConfirmacion.etiquetaSaldoResguardado')}
                  </span>
                  <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                    {formatearMoneda(evento.saldoResguardado, moneda)}
                  </span>
                </div>
              )}

              {tienePagos && (
                <div className="modal-exito-fila">
                  <span className="field-help">
                    {t('deudas.animacionConfirmacion.etiquetaPagosRegistrados')}
                  </span>
                  <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                    {Number(evento.pagosRegistrados)}
                  </span>
                </div>
              )}
            </>
          )}

          {escena === 'eliminar' && (
            <>
              {tieneCuota && (
                <div className="modal-exito-fila">
                  <span className="field-help">
                    {t('deudas.animacionConfirmacion.etiquetaCuotaOriginal')}
                  </span>
                  <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                    {formatearMoneda(evento.cuotaMensual, moneda)}
                  </span>
                </div>
              )}

              {tienePagos && (
                <div className="modal-exito-fila">
                  <span className="field-help">
                    {t('deudas.animacionConfirmacion.etiquetaPagosRegistrados')}
                  </span>
                  <span className="font-mono tabular-nums" style={{ fontWeight: 700 }}>
                    {Number(evento.pagosRegistrados)}
                  </span>
                </div>
              )}
            </>
          )}
        </motion.div>
      </div>

      <motion.div variants={CAPA_REVELACION} className="modal-exito-footer" style={{ flexShrink: 0 }}>
        <button
          ref={botonCerrarRef}
          type="button"
          className={`btn btn-exito-continuar btn-exito-continuar--${escena}`}
          onClick={onCerrar}
        >
          {t('deudas.animacionConfirmacion.btnContinuar')}
        </button>
      </motion.div>

      {!movimientoReducido && (
        <div className="modal-exito-autocierre-track" aria-hidden="true">
          <div
            key={`${String(evento.idEvento)}-${duracionMs}`}
            className="modal-exito-autocierre-bar"
            style={{
              animationDuration: `${duracionMs}ms`,
              animationPlayState: pausado ? 'paused' : 'running',
            }}
          />
        </div>
      )}
    </motion.div>
  );
}
