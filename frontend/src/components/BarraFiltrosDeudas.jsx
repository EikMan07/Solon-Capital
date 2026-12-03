import { useId } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences';

export default function BarraFiltrosDeudas({
  filtros,
  totalDeudas,
  totalMostradas,
  conteoActivas,
  conteoPausadas,
  hayFiltrosActivos,
  onCambiarFiltro,
  onLimpiarFiltros,
}) {
  const { t } = usePreferences();
  const buscadorId = useId();
  const monedaId = useId();
  const ordenId = useId();

  const actuales = filtros || {
    busqueda: '',
    estado: 'todas',
    moneda: 'todas',
    orden: 'recientes',
  };
  const textoBusqueda = actuales.busqueda ?? '';
  const totalSeguro = Number.isFinite(Number(totalDeudas)) ? Number(totalDeudas) : 0;
  const mostradasSeguras = Number.isFinite(Number(totalMostradas)) ? Number(totalMostradas) : 0;
  const activasSeguras = Number.isFinite(Number(conteoActivas)) ? Number(conteoActivas) : 0;
  const pausadasSeguras = Number.isFinite(Number(conteoPausadas)) ? Number(conteoPausadas) : 0;

  const opcionesEstado = [
    { valor: 'todas', etiqueta: t('deudas.filtros.estadoTodas'), conteo: totalSeguro },
    { valor: 'activas', etiqueta: t('deudas.filtros.estadoActivas'), conteo: activasSeguras },
    { valor: 'pausadas', etiqueta: t('deudas.filtros.estadoPausadas'), conteo: pausadasSeguras },
  ];

  const resumenTexto = hayFiltrosActivos
    ? t('deudas.filtros.resumenFiltrado')
        .replace('{mostradas}', String(mostradasSeguras))
        .replace('{total}', String(totalSeguro))
    : t('deudas.filtros.resumenTotal').replace('{total}', String(totalSeguro));

  return (
    <div className="deudas-filtros-bar">
      <div className="deudas-filtros-fila">
        <div className="deudas-buscador-wrap">
          <Search size={16} className="deudas-buscador-icon" aria-hidden="true" />
          <input
            id={buscadorId}
            type="text"
            className="input deudas-buscador-input"
            value={textoBusqueda}
            onChange={(e) => onCambiarFiltro('busqueda', e.target.value)}
            placeholder={t('deudas.filtros.buscarPlaceholder')}
            aria-label={t('deudas.filtros.buscarLabel')}
          />
          {textoBusqueda.length > 0 && (
            <button
              type="button"
              className="deudas-buscador-clear"
              onClick={() => onCambiarFiltro('busqueda', '')}
              aria-label={t('deudas.filtros.limpiarBusqueda')}
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        <select
          id={monedaId}
          className="select deudas-filtro-select"
          value={actuales.moneda ?? 'todas'}
          onChange={(e) => onCambiarFiltro('moneda', e.target.value)}
          aria-label={t('deudas.filtros.monedaLabel')}
        >
          <option value="todas">{t('deudas.filtros.monedaTodas')}</option>
          <option value="CRC">{t('deudas.filtros.monedaCrc')}</option>
          <option value="USD">{t('deudas.filtros.monedaUsd')}</option>
        </select>

        <select
          id={ordenId}
          className="select deudas-filtro-select"
          value={actuales.orden ?? 'recientes'}
          onChange={(e) => onCambiarFiltro('orden', e.target.value)}
          aria-label={t('deudas.filtros.ordenLabel')}
        >
          <option value="recientes">{t('deudas.filtros.ordenRecientes')}</option>
          <option value="mayor_cuota">{t('deudas.filtros.ordenMayorCuota')}</option>
          <option value="menor_cuota">{t('deudas.filtros.ordenMenorCuota')}</option>
          <option value="mayor_saldo">{t('deudas.filtros.ordenMayorSaldo')}</option>
          <option value="mas_cerca_liquidar">{t('deudas.filtros.ordenMasCercaLiquidar')}</option>
        </select>
      </div>

      <div className="deudas-filtros-meta">
        <div
          className="deudas-estado-chips"
          role="group"
          aria-label={t('deudas.filtros.grupoEstadoLabel')}
        >
          {opcionesEstado.map((opcion) => {
            const seleccionado = (actuales.estado ?? 'todas') === opcion.valor;
            return (
              <button
                key={opcion.valor}
                type="button"
                className={`deudas-estado-chip ${seleccionado ? 'active' : ''}`}
                aria-pressed={seleccionado}
                onClick={() => onCambiarFiltro('estado', opcion.valor)}
              >
                <span>{opcion.etiqueta}</span>
                <span className="deudas-chip-count font-mono tabular-nums">{opcion.conteo}</span>
              </button>
            );
          })}
        </div>

        <div className="deudas-filtros-resumen">
          <span className="field-help tabular-nums" aria-live="polite">
            {resumenTexto}
          </span>
          {hayFiltrosActivos && (
            <button
              type="button"
              className="btn btn-secondary deudas-btn-limpiar"
              onClick={onLimpiarFiltros}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>{t('deudas.filtros.btnLimpiar')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
