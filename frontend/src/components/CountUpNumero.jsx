import { useEffect, useState } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'framer-motion';
import { usePreferences } from '../hooks/usePreferences';

function esNumero(valor) {
  return valor !== null && valor !== undefined && valor !== '' && Number.isFinite(Number(valor));
}

export default function CountUpNumero({
  desde = 0,
  hasta,
  duracion = 0.72,
  formatear,
  className = '',
}) {
  const { preferencias } = usePreferences();
  const prefersReducedSystem = useReducedMotion();
  const tieneHasta = esNumero(hasta);
  const valorFinal = tieneHasta ? Number(hasta) : 0;
  const valorInicial = esNumero(desde) ? Number(desde) : valorFinal;

  const movimientoReducido =
    preferencias?.animaciones_interfaz === false || Boolean(prefersReducedSystem);

  const motionVal = useMotionValue(movimientoReducido ? valorFinal : valorInicial);
  const [valorMostrado, setValorMostrado] = useState(
    movimientoReducido ? valorFinal : valorInicial
  );

  useEffect(() => {
    if (!tieneHasta) {
      return undefined;
    }

    if (movimientoReducido || Math.abs(valorFinal - valorInicial) < 0.001) {
      motionVal.set(valorFinal);
      setValorMostrado(valorFinal);
      return undefined;
    }

    motionVal.set(valorInicial);
    setValorMostrado(valorInicial);

    const controles = animate(motionVal, valorFinal, {
      duration: duracion,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (ultimo) => {
        setValorMostrado(ultimo);
      },
      onComplete: () => {
        setValorMostrado(valorFinal);
      },
    });

    return () => {
      controles.stop();
    };
  }, [tieneHasta, valorInicial, valorFinal, duracion, movimientoReducido, motionVal]);

  if (!tieneHasta) {
    return null;
  }

  const texto =
    typeof formatear === 'function' ? formatear(valorMostrado) : String(valorMostrado);

  return <span className={`tabular-nums ${className}`.trim()}>{texto}</span>;
}
