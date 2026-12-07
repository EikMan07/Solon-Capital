export default function EsqueletoAero({
  variante = 'panel',
  etiqueta = 'Cargando contenido',
  filas = 4,
  tarjetas = 4,
}) {
  const totalFilas = Math.max(1, Number(filas) || 4);
  const totalTarjetas = Math.max(1, Number(tarjetas) || 4);
  const clavesFilas = Array.from({ length: totalFilas }, (_, idx) => `esqueleto-fila-${idx + 1}`);
  const clavesTarjetas = Array.from({ length: totalTarjetas }, (_, idx) => `esqueleto-tarjeta-${idx + 1}`);

  return (
    <div
      className={`esqueleto-aero esqueleto-aero--${variante}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={etiqueta}
    >
      <span className="sr-only">{etiqueta}</span>

      {(variante === 'panel' || variante === 'detalle') && (
        <>
          <div className="surface-aero esqueleto-aero-header" aria-hidden="true">
            <div className="esqueleto-aero-linea esqueleto-aero-linea--corta" />
            <div className="esqueleto-aero-linea esqueleto-aero-linea--titulo" />
            <div className="esqueleto-aero-linea esqueleto-aero-linea--media" />
          </div>

          <div className="esqueleto-aero-kpi-grid" aria-hidden="true">
            {['kpi-1', 'kpi-2', 'kpi-3', 'kpi-4'].map((clave) => (
              <div key={clave} className="surface-aero esqueleto-aero-card">
                <div className="esqueleto-aero-linea esqueleto-aero-linea--corta" />
                <div className="esqueleto-aero-linea esqueleto-aero-linea--titulo" />
                <div className="esqueleto-aero-linea esqueleto-aero-linea--media" />
              </div>
            ))}
          </div>
        </>
      )}

      {variante === 'detalle' && (
        <div className="surface-aero esqueleto-aero-tabla" aria-hidden="true">
          <div className="esqueleto-aero-linea esqueleto-aero-linea--titulo" />
          <div className="esqueleto-aero-linea" />
          <div className="esqueleto-aero-linea esqueleto-aero-linea--media" />
          <div className="esqueleto-aero-linea esqueleto-aero-linea--corta" />
        </div>
      )}

      {variante === 'tarjetas' && (
        <div className="esqueleto-aero-tarjetas" aria-hidden="true">
          {clavesTarjetas.map((clave) => (
            <div key={clave} className="surface-aero esqueleto-aero-card">
              <div className="esqueleto-aero-linea esqueleto-aero-linea--corta" />
              <div className="esqueleto-aero-linea esqueleto-aero-linea--titulo" />
              <div className="esqueleto-aero-linea" />
              <div className="esqueleto-aero-linea esqueleto-aero-linea--media" />
            </div>
          ))}
        </div>
      )}

      {(variante === 'tabla' || variante === 'panel') && (
        <div className="surface-aero esqueleto-aero-tabla" aria-hidden="true">
          {clavesFilas.map((clave) => (
            <div key={clave} className="esqueleto-aero-fila">
              <div className="esqueleto-aero-linea esqueleto-aero-linea--media" />
              <div className="esqueleto-aero-linea esqueleto-aero-linea--corta" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
