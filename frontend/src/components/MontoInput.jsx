import { useLayoutEffect, useRef } from 'react';
import { formatearNumeroConComas, limpiarNumeroCrudo } from '../utils/formatters';

function contarCaracteresSignificativos(texto, limite, incluirPunto = true) {
  let conteo = 0;
  const tope = Math.min(texto.length, Math.max(0, limite));
  for (let i = 0; i < tope; i += 1) {
    const ch = texto[i];
    if ((ch >= '0' && ch <= '9') || (incluirPunto && ch === '.')) {
      conteo += 1;
    }
  }
  return conteo;
}

function encontrarPosicionPorSignificativos(textoFormateado, objetivo, incluirPunto = true) {
  if (objetivo <= 0) {
    return 0;
  }
  let vistos = 0;
  for (let i = 0; i < textoFormateado.length; i += 1) {
    const ch = textoFormateado[i];
    if ((ch >= '0' && ch <= '9') || (incluirPunto && ch === '.')) {
      vistos += 1;
      if (vistos === objetivo) {
        return i + 1;
      }
    }
  }
  return textoFormateado.length;
}

function normalizarEnteroSinMiles(valor, { maxDigitos = null, maxValor = null } = {}) {
  if (valor === null || valor === undefined || valor === '') {
    return '';
  }
  const soloEntero = String(valor).split('.')[0];
  let crudo = limpiarNumeroCrudo(soloEntero, { permitirDecimales: false });
  if (!crudo) {
    return '';
  }

  const limiteValor =
    maxValor !== null && maxValor !== undefined && maxValor !== '' && Number.isFinite(Number(maxValor))
      ? Math.floor(Number(maxValor))
      : null;
  if (limiteValor !== null && limiteValor >= 0 && Number(crudo) > limiteValor) {
    crudo = String(limiteValor);
  }

  if (maxDigitos !== null && maxDigitos !== undefined && Number.isInteger(maxDigitos) && maxDigitos > 0) {
    crudo = crudo.slice(0, maxDigitos);
  }

  return crudo;
}

export default function MontoInput({
  value,
  onChange,
  permitirDecimales = true,
  maxDecimales = 2,
  usarSeparadorMiles = true,
  maxDigitos = null,
  maxValor = null,
  className = '',
  id,
  name,
  placeholder,
  disabled = false,
  required = false,
  ariaLabel,
  ...rest
}) {
  const inputRef = useRef(null);
  const significativosObjetivoRef = useRef(null);

  const incluirPunto = Boolean(usarSeparadorMiles && permitirDecimales);

  const valorMostrado = usarSeparadorMiles
    ? formatearNumeroConComas(value, {
        permitirDecimales,
        maxDecimales,
      })
    : normalizarEnteroSinMiles(value, { maxDigitos, maxValor });

  useLayoutEffect(() => {
    const objetivo = significativosObjetivoRef.current;
    if (objetivo === null) {
      return;
    }
    significativosObjetivoRef.current = null;

    const el = inputRef.current;
    if (!el || document.activeElement !== el) {
      return;
    }
    const nuevaPos = encontrarPosicionPorSignificativos(valorMostrado, objetivo, incluirPunto);
    el.setSelectionRange(nuevaPos, nuevaPos);
  }, [valorMostrado, incluirPunto]);

  const emitirCambio = (textoEntrada, significativosAntesCursor) => {
    significativosObjetivoRef.current = significativosAntesCursor;
    const crudo = usarSeparadorMiles
      ? limpiarNumeroCrudo(textoEntrada, {
          permitirDecimales,
          maxDecimales,
        })
      : normalizarEnteroSinMiles(textoEntrada, { maxDigitos, maxValor });
    if (typeof onChange === 'function') {
      onChange(crudo);
    }
  };

  const manejarKeyDown = (e) => {
    const el = e.currentTarget;
    if (
      e.key === 'Backspace' &&
      el.selectionStart === el.selectionEnd &&
      el.selectionStart > 1 &&
      el.value[el.selectionStart - 1] === ','
    ) {
      e.preventDefault();
      const posDigitoEliminar = el.selectionStart - 2;
      const textoActualizado =
        el.value.slice(0, posDigitoEliminar) + el.value.slice(el.selectionStart);
      const significativos = contarCaracteresSignificativos(el.value, posDigitoEliminar, incluirPunto);
      emitirCambio(textoActualizado, significativos);
      return;
    }

    if (
      e.key === 'Delete' &&
      el.selectionStart === el.selectionEnd &&
      el.selectionStart < el.value.length - 1 &&
      el.value[el.selectionStart] === ','
    ) {
      e.preventDefault();
      const posInicio = el.selectionStart;
      const textoActualizado = el.value.slice(0, posInicio) + el.value.slice(posInicio + 2);
      const significativos = contarCaracteresSignificativos(el.value, posInicio, incluirPunto);
      emitirCambio(textoActualizado, significativos);
    }
  };

  const manejarChange = (e) => {
    const rawInput = e.target.value;
    const caret = e.target.selectionStart ?? rawInput.length;
    const significativos = contarCaracteresSignificativos(rawInput, caret, incluirPunto);
    emitirCambio(rawInput, significativos);
  };

  const claseFinal = className ? `input font-mono tabular-nums ${className}` : 'input font-mono tabular-nums';

  return (
    <input
      {...rest}
      ref={inputRef}
      id={id}
      name={name}
      type="text"
      inputMode={usarSeparadorMiles && permitirDecimales ? 'decimal' : 'numeric'}
      autoComplete="off"
      className={claseFinal}
      value={valorMostrado}
      onChange={manejarChange}
      onKeyDown={manejarKeyDown}
      placeholder={placeholder}
      disabled={disabled}
      required={required}
      aria-label={ariaLabel}
    />
  );
}
