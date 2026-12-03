import { useId, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { usePreferences } from '../hooks/usePreferences';

const ANGULOS_TELEMETRIA = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

const CONFIG_PARTICULAS = {
  pago: { cantidad: 8, radio: 48 },
  liquidada: { cantidad: 12, radio: 52 },
  archivar: { cantidad: 6, radio: 44 },
  eliminar: { cantidad: 6, radio: 42 },
};

function construirParticulas(escena) {
  const cfg = CONFIG_PARTICULAS[escena] || CONFIG_PARTICULAS.pago;
  return Array.from({ length: cfg.cantidad }, (_, idx) => {
    const rad = (idx * 2 * Math.PI) / cfg.cantidad - Math.PI / 2;
    const alcance = cfg.radio + (idx % 2 === 0 ? 4 : -2);
    return {
      id: `${escena}-p-${idx}`,
      dx: Number((Math.cos(rad) * alcance).toFixed(2)),
      dy: Number((Math.sin(rad) * alcance).toFixed(2)),
      delay: 0.1 + idx * 0.025,
      alterno: idx % 2 === 1,
      esCuadro: idx % 3 === 0,
    };
  });
}

export default function SelloOrbitalAnimado({ escena = 'pago' }) {
  const { preferencias } = usePreferences();
  const prefersReducedSystem = useReducedMotion();
  const gradId = useId().replace(/:/g, '');

  const movimientoReducido =
    preferencias?.animaciones_interfaz === false || Boolean(prefersReducedSystem);

  const particulas = useMemo(() => construirParticulas(escena), [escena]);

  const animAnilloExterior = movimientoReducido
    ? { scale: 1, rotate: 0, opacity: 1 }
    : { scale: 1, rotate: 0, opacity: 1 };

  const initAnilloExterior = movimientoReducido
    ? false
    : { scale: 0.78, rotate: -22, opacity: 0.4 };

  const animNucleo = { scale: 1, opacity: 1 };
  const initNucleo = movimientoReducido ? false : { scale: 0.6, opacity: 0 };

  return (
    <div className="modal-exito-orbital-stage" aria-hidden="true">
      {!movimientoReducido && (
        <>
          <motion.div
            className="modal-exito-pulso"
            initial={{ scale: 0.72, opacity: 0.75 }}
            animate={{ scale: escena === 'eliminar' ? 1.24 : 1.38, opacity: 0 }}
            transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
          />
          {escena === 'liquidada' && (
            <motion.div
              className="modal-exito-pulso modal-exito-pulso--secundario"
              initial={{ scale: 0.7, opacity: 0.78 }}
              animate={{ scale: 1.5, opacity: 0 }}
              transition={{ duration: 1.45, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </>
      )}

      <svg
        className="modal-exito-svg"
        width="116"
        height="116"
        viewBox="0 0 116 116"
        fill="none"
      >
        <defs>
          <linearGradient
            id={`solon-ring-${gradId}`}
            x1="10"
            y1="10"
            x2="106"
            y2="106"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--exito-color-primario)" />
            <stop offset="100%" stopColor="var(--exito-color-secundario)" />
          </linearGradient>
        </defs>

        {!movimientoReducido && (
          <g>
            {particulas.map((p) =>
              p.esCuadro ? (
                <motion.rect
                  key={p.id}
                  x="56"
                  y="56"
                  width="4"
                  height="4"
                  rx="1"
                  fill={p.alterno ? 'var(--exito-color-secundario)' : 'var(--exito-color-primario)'}
                  initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
                  animate={{ x: p.dx, y: p.dy, scale: [0.2, 1.15, 0.6], opacity: [0, 0.95, 0] }}
                  transition={{ duration: 0.65, delay: p.delay, ease: [0.16, 1, 0.3, 1] }}
                />
              ) : (
                <motion.circle
                  key={p.id}
                  cx="58"
                  cy="58"
                  r={escena === 'liquidada' ? '2.4' : '2'}
                  fill={p.alterno ? 'var(--exito-color-secundario)' : 'var(--exito-color-primario)'}
                  initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
                  animate={{ x: p.dx, y: p.dy, scale: [0.2, 1.2, 0.5], opacity: [0, 0.95, 0] }}
                  transition={{ duration: 0.65, delay: p.delay, ease: [0.16, 1, 0.3, 1] }}
                />
              )
            )}
          </g>
        )}

        <motion.g
          style={{ transformOrigin: '58px 58px' }}
          initial={initAnilloExterior}
          animate={animAnilloExterior}
          transition={{ type: 'spring', stiffness: 280, damping: 22 }}
        >
          <circle
            cx="58"
            cy="58"
            r="49"
            stroke="var(--exito-color-anillo)"
            strokeWidth="1.25"
          />

          {ANGULOS_TELEMETRIA.map((angulo) => (
            <line
              key={angulo}
              x1="58"
              y1="9"
              x2="58"
              y2={angulo % 90 === 0 ? '15' : '12.5'}
              stroke="var(--exito-color-marca)"
              strokeWidth={angulo % 90 === 0 ? '1.7' : '1.05'}
              strokeLinecap="round"
              transform={`rotate(${angulo} 58 58)`}
            />
          ))}
        </motion.g>

        <motion.g
          style={{ transformOrigin: '58px 58px' }}
          animate={
            movimientoReducido
              ? { rotate: 0, scale: 1 }
              : escena === 'eliminar'
                ? { rotate: -360, scale: [1.04, 0.96, 1] }
                : { rotate: 360 }
          }
          transition={
            movimientoReducido
              ? { duration: 0 }
              : escena === 'eliminar'
                ? { rotate: { duration: 12, ease: 'linear', repeat: Infinity }, scale: { duration: 0.45 } }
                : { duration: 9, ease: 'linear', repeat: Infinity }
          }
        >
          <circle
            cx="58"
            cy="58"
            r="40"
            stroke={`url(#solon-ring-${gradId})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={escena === 'liquidada' ? '218 33' : '126 125'}
          />
          <circle cx="58" cy="18" r="3.2" fill="var(--exito-color-secundario)" />
        </motion.g>

        <motion.circle
          cx="58"
          cy="58"
          r="30"
          fill="var(--exito-nucleo-bg)"
          stroke="var(--exito-color-primario)"
          strokeWidth="1.7"
          style={{ transformOrigin: '58px 58px' }}
          initial={initNucleo}
          animate={animNucleo}
          transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        />

        {(escena === 'pago' || escena === 'liquidada') && (
          <>
            {escena === 'liquidada' && (
              <motion.circle
                cx="58"
                cy="58"
                r="24.5"
                stroke="var(--exito-color-secundario)"
                strokeWidth="1.25"
                strokeDasharray="3 4"
                initial={movimientoReducido ? false : { scale: 0.82, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.38, delay: 0.14 }}
                style={{ transformOrigin: '58px 58px' }}
              />
            )}
            <motion.path
              d="M44.5 58.5L53.5 67.5L72.5 48.5"
              stroke="var(--exito-color-primario)"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={movimientoReducido ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={
                movimientoReducido
                  ? { duration: 0 }
                  : { duration: 0.42, delay: 0.12, ease: [0.22, 1, 0.36, 1] }
              }
            />
          </>
        )}

        {escena === 'archivar' && (
          <g>
            <motion.path
              d="M44 49C44 46.8 45.8 45 48 45H68C70.2 45 72 46.8 72 49V67C72 69.2 70.2 71 68 71H48C45.8 71 44 69.2 44 67V49Z"
              stroke="var(--exito-color-primario)"
              strokeWidth="2.6"
              strokeLinejoin="round"
              initial={movimientoReducido ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={
                movimientoReducido
                  ? { duration: 0 }
                  : { duration: 0.42, delay: 0.12, ease: [0.22, 1, 0.36, 1] }
              }
            />
            <motion.path
              d="M44 52H72M53.5 59.5H62.5"
              stroke="var(--exito-color-primario)"
              strokeWidth="2.6"
              strokeLinecap="round"
              initial={movimientoReducido ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={
                movimientoReducido
                  ? { duration: 0 }
                  : { duration: 0.36, delay: 0.2, ease: [0.22, 1, 0.36, 1] }
              }
            />
          </g>
        )}

        {escena === 'eliminar' && (
          <g>
            <motion.path
              d="M47 47L69 69"
              stroke="var(--exito-color-primario)"
              strokeWidth="3.3"
              strokeLinecap="round"
              initial={movimientoReducido ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={
                movimientoReducido
                  ? { duration: 0 }
                  : { duration: 0.3, delay: 0.1, ease: [0.22, 1, 0.36, 1] }
              }
            />
            <motion.path
              d="M69 47L47 69"
              stroke="var(--exito-color-primario)"
              strokeWidth="3.3"
              strokeLinecap="round"
              initial={movimientoReducido ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={
                movimientoReducido
                  ? { duration: 0 }
                  : { duration: 0.3, delay: 0.22, ease: [0.22, 1, 0.36, 1] }
              }
            />
          </g>
        )}
      </svg>
    </div>
  );
}
