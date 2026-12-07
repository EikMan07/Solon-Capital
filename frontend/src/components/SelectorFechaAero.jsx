import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

function parsearIsoLocal(valor) {
  if (typeof valor !== 'string') return null;
  const match = valor.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const anio = Number(match[1]);
  const mes = Number(match[2]) - 1;
  const dia = Number(match[3]);
  const fecha = new Date(anio, mes, dia);
  if (
    fecha.getFullYear() !== anio ||
    fecha.getMonth() !== mes ||
    fecha.getDate() !== dia
  ) {
    return null;
  }
  return fecha;
}

function formatearIsoLocal(fecha) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function formatearFechaCorta(isoValor, locale) {
  const fecha = parsearIsoLocal(isoValor);
  if (!fecha) return '';
  try {
    return new Intl.DateTimeFormat(locale || 'es-CR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(fecha);
  } catch {
    return isoValor;
  }
}

export default function SelectorFechaAero({
  id,
  label,
  value = '',
  onChange,
  locale = 'es-CR',
  placeholder = '',
  textoHoy = 'Hoy',
  textoLimpiar = 'Limpiar',
  ariaMesAnterior = 'Mes anterior',
  ariaMesSiguiente = 'Mes siguiente',
  ariaLimpiarFecha = 'Limpiar fecha',
  ariaSelectorAnio = 'Año',
}) {
  const fechaInicial = parsearIsoLocal(value) || new Date();
  const [abierto, setAbierto] = useState(false);
  const [mesVista, setMesVista] = useState(
    () => new Date(fechaInicial.getFullYear(), fechaInicial.getMonth(), 1)
  );
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 296 });

  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const hoy = useMemo(() => new Date(), []);
  const hoyIso = useMemo(() => formatearIsoLocal(hoy), [hoy]);

  useEffect(() => {
    const parsed = parsearIsoLocal(value);
    if (parsed) {
      setMesVista(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  }, [value]);

  const recalcularPosicion = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const anchoPopover = Math.min(312, Math.max(264, window.innerWidth - 16));
    const altoEstimado = 356;

    let left = rect.left;
    if (left + anchoPopover > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - anchoPopover - 8);
    }
    if (left < 8) {
      left = 8;
    }

    let top = rect.bottom + 6;
    if (top + altoEstimado > window.innerHeight - 8 && rect.top > altoEstimado + 8) {
      top = Math.max(8, rect.top - altoEstimado - 6);
    }

    setCoords({ top, left, width: anchoPopover });
  }, []);

  useEffect(() => {
    if (!abierto) return undefined;
    recalcularPosicion();

    const manejarScrollOResize = () => recalcularPosicion();
    const manejarTecla = (ev) => {
      if (ev.key === 'Escape') {
        setAbierto(false);
        triggerRef.current?.focus();
      }
    };
    const manejarClicExterno = (ev) => {
      const target = ev.target;
      if (
        wrapRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setAbierto(false);
    };

    window.addEventListener('resize', manejarScrollOResize);
    window.addEventListener('scroll', manejarScrollOResize, true);
    document.addEventListener('keydown', manejarTecla);
    document.addEventListener('mousedown', manejarClicExterno);

    return () => {
      window.removeEventListener('resize', manejarScrollOResize);
      window.removeEventListener('scroll', manejarScrollOResize, true);
      document.removeEventListener('keydown', manejarTecla);
      document.removeEventListener('mousedown', manejarClicExterno);
    };
  }, [abierto, recalcularPosicion]);

  const diasSemana = useMemo(() => {
    const baseLunes = new Date(2026, 0, 5);
    let fmt;
    try {
      fmt = new Intl.DateTimeFormat(locale || 'es-CR', { weekday: 'short' });
    } catch {
      fmt = new Intl.DateTimeFormat('es-CR', { weekday: 'short' });
    }
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(baseLunes.getFullYear(), baseLunes.getMonth(), baseLunes.getDate() + i);
      return {
        clave: `dow-${i + 1}`,
        etiqueta: fmt.format(d).replace(/\.$/, ''),
      };
    });
  }, [locale]);

  const nombreMes = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(locale || 'es-CR', { month: 'long' }).format(mesVista);
    } catch {
      return String(mesVista.getMonth() + 1);
    }
  }, [locale, mesVista]);

  const aniosDisponibles = useMemo(() => {
    const anioMin = Math.min(hoy.getFullYear() - 5, mesVista.getFullYear() - 1);
    const anioMax = Math.max(hoy.getFullYear() + 2, mesVista.getFullYear() + 1);
    const lista = [];
    for (let y = anioMin; y <= anioMax; y += 1) {
      lista.push(y);
    }
    return lista;
  }, [hoy, mesVista]);

  const celdasMes = useMemo(() => {
    const anio = mesVista.getFullYear();
    const mes = mesVista.getMonth();
    const primerDia = new Date(anio, mes, 1);
    const totalDias = new Date(anio, mes + 1, 0).getDate();
    const desplazamientoLunes = (primerDia.getDay() + 6) % 7;

    const celdas = [];
    for (let i = 0; i < desplazamientoLunes; i += 1) {
      celdas.push({ tipo: 'vacio', clave: `pad-${anio}-${mes}-${i}` });
    }
    for (let dia = 1; dia <= totalDias; dia += 1) {
      const fecha = new Date(anio, mes, dia);
      const iso = formatearIsoLocal(fecha);
      celdas.push({
        tipo: 'dia',
        clave: iso,
        iso,
        numero: dia,
      });
    }
    return celdas;
  }, [mesVista]);

  const textoMostrado = value ? formatearFechaCorta(value, locale) : placeholder;

  const seleccionarDia = (iso) => {
    onChange?.(iso);
    setAbierto(false);
  };

  const manejarHoy = () => {
    const ahora = new Date();
    setMesVista(new Date(ahora.getFullYear(), ahora.getMonth(), 1));
    onChange?.(formatearIsoLocal(ahora));
    setAbierto(false);
  };

  const manejarLimpiar = () => {
    onChange?.('');
    setAbierto(false);
  };

  return (
    <div ref={wrapRef} className="selector-fecha-wrap">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`input selector-fecha-trigger${value ? ' selector-fecha-trigger--con-valor' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-label={label ? `${label}: ${textoMostrado}` : textoMostrado}
        onClick={() => setAbierto((prev) => !prev)}
      >
        <Calendar size={15} className="selector-fecha-icono" aria-hidden="true" />
        <span className={`selector-fecha-texto${!value ? ' selector-fecha-texto--placeholder' : ''}`}>
          {textoMostrado}
        </span>
      </button>

      {Boolean(value) && (
        <button
          type="button"
          className="selector-fecha-clear"
          aria-label={ariaLimpiarFecha}
          onClick={() => onChange?.('')}
        >
          <X size={13} aria-hidden="true" />
        </button>
      )}

      {abierto &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-modal="false"
            aria-label={label || textoMostrado}
            className="selector-fecha-popover"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
            }}
          >
            <div className="selector-fecha-header">
              <button
                type="button"
                className="selector-fecha-nav"
                aria-label={ariaMesAnterior}
                onClick={() =>
                  setMesVista((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                }
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>

              <div className="selector-fecha-titulo">
                <span className="selector-fecha-mes">{nombreMes}</span>
                <select
                  aria-label={ariaSelectorAnio}
                  className="selector-fecha-anio-select"
                  value={mesVista.getFullYear()}
                  onChange={(ev) =>
                    setMesVista(new Date(Number(ev.target.value), mesVista.getMonth(), 1))
                  }
                >
                  {aniosDisponibles.map((anio) => (
                    <option key={anio} value={anio}>
                      {anio}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="selector-fecha-nav"
                aria-label={ariaMesSiguiente}
                onClick={() =>
                  setMesVista((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                }
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="selector-fecha-semana" aria-hidden="true">
              {diasSemana.map((dia) => (
                <span key={dia.clave} className="selector-fecha-dow">
                  {dia.etiqueta}
                </span>
              ))}
            </div>

            <div className="selector-fecha-grid">
              {celdasMes.map((celda) =>
                celda.tipo === 'vacio' ? (
                  <span key={celda.clave} className="selector-fecha-vacio" aria-hidden="true" />
                ) : (
                  <button
                    key={celda.clave}
                    type="button"
                    aria-pressed={value === celda.iso}
                    className={`selector-fecha-dia${
                      celda.iso === hoyIso ? ' selector-fecha-dia--hoy' : ''
                    }${value === celda.iso ? ' selector-fecha-dia--seleccionado' : ''}`}
                    onClick={() => seleccionarDia(celda.iso)}
                  >
                    {celda.numero}
                  </button>
                )
              )}
            </div>

            <div className="selector-fecha-footer">
              <button
                type="button"
                className="btn selector-fecha-accion"
                onClick={manejarHoy}
              >
                {textoHoy}
              </button>
              <button
                type="button"
                className="btn selector-fecha-accion"
                onClick={manejarLimpiar}
              >
                {textoLimpiar}
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
