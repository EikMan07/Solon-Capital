import { RotateCcw, Search, X } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences';
import SelectorFechaAero from './SelectorFechaAero';

export default function BarraFiltrosAuditoria({
  idPrefijo = 'auditoria',
  busqueda = '',
  onBusquedaChange,
  placeholderBusqueda = '',
  selectores = [],
  fechaDesde = '',
  fechaHasta = '',
  onFechaDesdeChange,
  onFechaHastaChange,
  totalRegistros = 0,
  totalFiltrados = 0,
  hayFiltrosActivos = false,
  onLimpiar,
}) {
  const { t, locale } = usePreferences();

  const totalNum = Number.isFinite(Number(totalRegistros)) ? Number(totalRegistros) : 0;
  const filtradosNum = Number.isFinite(Number(totalFiltrados)) ? Number(totalFiltrados) : 0;
  const textoResumen = t('auditoria.filtros.resumen')
    .replace('{mostrados}', String(filtradosNum))
    .replace('{total}', String(totalNum));

  return (
    <section
      className="auditoria-filtros-bar"
      aria-label={t('auditoria.filtros.etiquetaBarra')}
    >
      <div
        className="auditoria-filtros-grid"
        data-selectores={String(selectores.length)}
        data-sin-fechas={onFechaDesdeChange || onFechaHastaChange ? 'false' : 'true'}
      >
        <div className="auditoria-filtro-campo auditoria-filtro-campo--busqueda">
          <label className="auditoria-filtro-label" htmlFor={`${idPrefijo}-busqueda`}>
            {t('auditoria.filtros.buscarEtiqueta')}
          </label>
          <div className="auditoria-buscador-wrap">
            <Search size={16} className="auditoria-buscador-icon" aria-hidden="true" />
            <input
              id={`${idPrefijo}-busqueda`}
              type="text"
              className="input auditoria-buscador-input"
              value={busqueda}
              onChange={(e) => onBusquedaChange?.(e.target.value)}
              placeholder={placeholderBusqueda || t('auditoria.filtros.buscarPlaceholder')}
            />
            {String(busqueda || '').length > 0 && (
              <button
                type="button"
                className="auditoria-buscador-clear"
                onClick={() => onBusquedaChange?.('')}
                aria-label={t('auditoria.filtros.limpiarBusqueda')}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {(selectores || []).map((selector) => (
          <div key={selector.id} className="auditoria-filtro-campo">
            <label className="auditoria-filtro-label" htmlFor={`${idPrefijo}-${selector.id}`}>
              {selector.etiqueta}
            </label>
            <select
              id={`${idPrefijo}-${selector.id}`}
              className="select auditoria-filtro-select"
              value={selector.valor}
              onChange={(e) => selector.onChange?.(e.target.value)}
            >
              {(selector.opciones || []).map((opcion) => (
                <option key={`${selector.id}-${opcion.valor}`} value={opcion.valor}>
                  {opcion.etiqueta}
                </option>
              ))}
            </select>
          </div>
        ))}

        <div className="auditoria-filtro-campo">
          <label className="auditoria-filtro-label" htmlFor={`${idPrefijo}-desde`}>
            {t('auditoria.filtros.desde')}
          </label>
          <SelectorFechaAero
            id={`${idPrefijo}-desde`}
            label={t('auditoria.filtros.desde')}
            value={fechaDesde}
            onChange={(val) => onFechaDesdeChange?.(val)}
            locale={locale}
            placeholder={t('auditoria.filtros.fechaPlaceholder')}
            textoHoy={t('auditoria.filtros.fechaHoy')}
            textoLimpiar={t('auditoria.filtros.fechaLimpiar')}
            ariaMesAnterior={t('auditoria.filtros.fechaMesAnterior')}
            ariaMesSiguiente={t('auditoria.filtros.fechaMesSiguiente')}
            ariaLimpiarFecha={t('auditoria.filtros.fechaBorrarAria')}
            ariaSelectorAnio={t('auditoria.filtros.fechaAnioAria')}
          />
        </div>

        <div className="auditoria-filtro-campo">
          <label className="auditoria-filtro-label" htmlFor={`${idPrefijo}-hasta`}>
            {t('auditoria.filtros.hasta')}
          </label>
          <SelectorFechaAero
            id={`${idPrefijo}-hasta`}
            label={t('auditoria.filtros.hasta')}
            value={fechaHasta}
            onChange={(val) => onFechaHastaChange?.(val)}
            locale={locale}
            placeholder={t('auditoria.filtros.fechaPlaceholder')}
            textoHoy={t('auditoria.filtros.fechaHoy')}
            textoLimpiar={t('auditoria.filtros.fechaLimpiar')}
            ariaMesAnterior={t('auditoria.filtros.fechaMesAnterior')}
            ariaMesSiguiente={t('auditoria.filtros.fechaMesSiguiente')}
            ariaLimpiarFecha={t('auditoria.filtros.fechaBorrarAria')}
            ariaSelectorAnio={t('auditoria.filtros.fechaAnioAria')}
          />
        </div>
      </div>

      <div className="auditoria-filtros-meta">
        <span className="field-help font-mono" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {textoResumen}
        </span>
        {hayFiltrosActivos && (
          <button
            type="button"
            className="btn auditoria-btn-limpiar"
            onClick={() => onLimpiar?.()}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>{t('auditoria.filtros.limpiar')}</span>
          </button>
        )}
      </div>
    </section>
  );
}
