import {
  Briefcase,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Landmark,
  Scale,
  Settings,
  ShieldCheck,
} from 'lucide-react';

const ICONOS_CATEGORIA = Object.freeze({
  solon: Landmark,
  credito: Scale,
  presupuesto: Compass,
  rescate: ShieldCheck,
  asesoria: Briefcase,
  operacion: Settings,
  gobernanza: ClipboardCheck,
});

function traducirSeguro(t, clave) {
  return typeof t === 'function' ? t(clave) : clave;
}

export default function TarjetaRecordatorioConsejo({
  consejo,
  visible = true,
  onAbrirDetalle,
  t,
}) {
  if (!visible || !consejo || consejo.es_bienvenida === true) {
    return null;
  }

  const categoriaClave = consejo.categoria || 'solon';
  const IconoEditorial = ICONOS_CATEGORIA[categoriaClave] || Landmark;
  const tituloTexto = traducirSeguro(t, consejo.claveTitulo);
  const mensajeTexto = traducirSeguro(t, consejo.claveMensaje);

  return (
    <aside
      className="tarjeta-recordatorio-consejo"
      aria-label={traducirSeguro(t, 'consejoDiario.recordatorio.etiqueta')}
    >
      <div className="tarjeta-recordatorio-icono" aria-hidden="true">
        <IconoEditorial size={18} />
      </div>

      <div className="tarjeta-recordatorio-cuerpo">
        <div className="tarjeta-recordatorio-top">
          <span className="tarjeta-recordatorio-eyebrow">
            {traducirSeguro(t, 'consejoDiario.recordatorio.etiqueta')}
          </span>
          <span className="tarjeta-recordatorio-badge">
            {traducirSeguro(t, `consejoDiario.categorias.${categoriaClave}`)}
          </span>
        </div>

        <h2 className="tarjeta-recordatorio-titulo">{tituloTexto}</h2>
        <p className="tarjeta-recordatorio-extracto">{mensajeTexto}</p>
      </div>

      <div className="tarjeta-recordatorio-acciones">
        <button
          type="button"
          className="btn btn-secondary tarjeta-recordatorio-btn"
          aria-label={traducirSeguro(t, 'consejoDiario.recordatorio.ariaVerDetalle')}
          onClick={() => onAbrirDetalle?.()}
        >
          <span>{traducirSeguro(t, 'consejoDiario.recordatorio.verDetalle')}</span>
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
