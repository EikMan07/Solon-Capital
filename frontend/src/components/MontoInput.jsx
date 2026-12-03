import { useLayoutEffect, useRef } from 'react';
import { formatearNumeroConComas, limpiarNumeroCrudo } from '../utils/formatters';

function contarCaracteresSignificativos(texto, limite) {
  let conteo = 0;
  const tope = Math.min(texto.length, Math.max(0, limite));
  for (let i = 0; i < tope; i += 1) {
    const ch = texto[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      conteo += 1;
    }
  }
  return conteo;
}

function encontrarPosicionPorSignificativos(textoFormateado, objetivo) {
  if (objetivo <= 0) {
    return 0;
  }
  let vistos = 0;
  for (let i = 0; i < textoFormateado.length; i += 1) {
    const ch = textoFormateado[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      vistos += 1;
      if (vistos === objetivo) {
        return i + 1;
      }
    }
  }
  return textoFormateado.length;
}

export default function MontoInput({
  value,
  onChange,
  permitirDecimales = true,
  maxDecimales = 2,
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

  const valorMostrado = formatearNumeroConComas(value, {
    permitirDecimales,
    maxDecimales,
  });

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
    const nuevaPos = encontrarPosicionPorSignificativos(valorMostrado, objetivo);
    el.setSelectionRange(nuevaPos, nuevaPos);
  }, [valorMostrado]);

  const emitirCambio = (textoEntrada, significativosAntesCursor) => {
    significativosObjetivoRef.current = significativosAntesCursor;
    const crudo = limpiarNumeroCrudo(textoEntrada, {
      permitirDecimales,
      maxDecimales,
    });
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
      const significativos = contarCaracteresSignificativos(el.value, posDigitoEliminar);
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
      const significativos = contarCaracteresSignificativos(el.value, posInicio);
      emitirCambio(textoActualizado, significativos);
    }
  };

  const manejarChange = (e) => {
    const rawInput = e.target.value;
    const caret = e.target.selectionStart ?? rawInput.length;
    const significativos = contarCaracteresSignificativos(rawInput, caret);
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
      inputMode={permitirDecimales ? 'decimal' : 'numeric'}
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
