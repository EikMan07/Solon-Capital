import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Calculator,
  ClipboardCheck,
  Compass,
  Landmark,
  Scale,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import ModalAerospaceShell from './ModalAerospaceShell';
import { obtenerBienvenidaPorIndice } from '../constants/consejosDiarios';
import { construirEjemploConsejo } from '../utils/ejemploConsejoDiario';
import { formatearFecha } from '../utils/formatters';

const ICONOS_CATEGORIA = Object.freeze({
  solon: Landmark,
  credito: Scale,
  presupuesto: Compass,
  rescate: ShieldCheck,
  asesoria: Briefcase,
  operacion: Settings,
  gobernanza: ClipboardCheck,
});

const ROLES_VALIDOS = new Set([
  'deudor',
  'asesor_financiero',
  'administrador',
  'auditor_gobernanza',
]);

function traducirSeguro(t, clave) {
  return typeof t === 'function' ? t(clave) : clave;
}

export default function ModalConsejoDiario({
  abierto,
  consejo,
  bienvenida = null,
  fechaHoy = null,
  locale = 'es-CR',
  onCerrar,
  esBienvenida = false,
  soloLecturaManual = false,
  mostrarAutomatico = true,
  t,
}) {
  const tituloId = useId();
  const descId = useId();
  const btnEntendidoRef = useRef(null);
  const checkboxId = useId();
  const [noMostrarMas, setNoMostrarMas] = useState(false);

  const esVistaBienvenida = Boolean(esBienvenida);
  const visible = Boolean(abierto && consejo && !esVistaBienvenida);
  const indiceSeguro =
    consejo &&
    consejo.indice !== null &&
    consejo.indice !== undefined &&
    Number.isInteger(Number(consejo.indice))
      ? Number(consejo.indice)
      : 0;
  const bienvenidaResuelta =
    bienvenida || obtenerBienvenidaPorIndice(consejo?.bienvenida_indice);

  useEffect(() => {
    setNoMostrarMas(false);
  }, [visible, indiceSeguro, esVistaBienvenida, bienvenidaResuelta?.indice]);

  const ejemploPersonalizado = useMemo(
    () =>
      esVistaBienvenida || !consejo
        ? null
        : construirEjemploConsejo({ consejoDiario: consejo, t }),
    [esVistaBienvenida, consejo, t]
  );

  const categoriaClave = consejo?.categoria || 'solon';
  const IconoEditorial = esVistaBienvenida
    ? Landmark
    : ICONOS_CATEGORIA[categoriaClave] || Landmark;
  const fechaFormateada = formatearFecha(fechaHoy || new Date().toISOString(), locale);
  const rolBruto = consejo?.rol_contexto || consejo?.rol || 'deudor';
  const rolSeguro = ROLES_VALIDOS.has(rolBruto) ? rolBruto : 'deudor';
  const textoContexto = esVistaBienvenida
    ? traducirSeguro(t, 'consejoDiario.bienvenida.contexto')
    : consejo?.claveContexto
      ? traducirSeguro(t, consejo.claveContexto)
      : traducirSeguro(t, 'consejoDiario.etiquetaDia');

  const manejarCerrar = () => {
    const marcarDesactivar = esVistaBienvenida ? false : Boolean(noMostrarMas);
    setNoMostrarMas(false);
    onCerrar?.(marcarDesactivar);
  };

  return (
    <ModalAerospaceShell
      abierto={visible}
      onCerrar={manejarCerrar}
      maxWidth="540px"
      shinySweep
      className="modal-consejo-diario"
      initialFocusRef={btnEntendidoRef}
      ariaLabelledBy={tituloId}
      ariaDescribedBy={descId}
    >
      <div className="modal-header modal-consejo-header">
        <div className="modal-consejo-head-meta">
          <span className="modal-consejo-badge-editorial">
            <IconoEditorial size={14} aria-hidden="true" />
            <span>
              {traducirSeguro(
                t,
                esVistaBienvenida
                  ? 'consejoDiario.bienvenida.insignia'
                  : `consejoDiario.categorias.${categoriaClave}`
              )}
            </span>
          </span>
          <span className="modal-consejo-fecha font-mono">{fechaFormateada}</span>
        </div>

        <button
          type="button"
          className="modal-close-btn"
          aria-label={traducirSeguro(
            t,
            esVistaBienvenida
              ? 'consejoDiario.bienvenida.cerrarAria'
              : 'consejoDiario.cerrarAria'
          )}
          onClick={manejarCerrar}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="modal-body modal-consejo-body">
        <div className="modal-consejo-contexto">{textoContexto}</div>

        <div className="modal-consejo-sello-row">
          <div className="modal-consejo-icono-caja" aria-hidden="true">
            <IconoEditorial size={22} />
          </div>
          <div>
            <div className="modal-consejo-eyebrow">
              {traducirSeguro(
                t,
                esVistaBienvenida
                  ? 'consejoDiario.bienvenida.etiqueta'
                  : 'consejoDiario.etiquetaDia'
              )}
            </div>
            <h2 id={tituloId} className="modal-consejo-titulo">
              {esVistaBienvenida
                ? traducirSeguro(t, bienvenidaResuelta.claveTitulo)
                : consejo
                  ? traducirSeguro(t, consejo.claveTitulo)
                  : ''}
            </h2>
          </div>
        </div>

        {esVistaBienvenida ? (
          <>
            <blockquote id={descId} className="modal-consejo-mensaje modal-consejo-bienvenida-cita">
              <p className="modal-consejo-cita-solon">
                {traducirSeguro(t, bienvenidaResuelta.claveCita)}
              </p>
              <footer className="modal-consejo-cita-autor">
                — {traducirSeguro(t, 'consejoDiario.bienvenida.autor')}
              </footer>
              <p className="modal-consejo-bienvenida-desc">
                {traducirSeguro(t, bienvenidaResuelta.claveDescripcion)}
              </p>
            </blockquote>

            <div className="modal-consejo-accion-box">
              <div className="modal-consejo-accion-titulo">
                {traducirSeguro(t, 'consejoDiario.bienvenida.primerPasoTitulo')}
              </div>
              <p className="modal-consejo-accion-texto">
                {traducirSeguro(t, `consejoDiario.bienvenida.primerPaso.${rolSeguro}`)}
              </p>
            </div>
          </>
        ) : (
          <>
            <blockquote id={descId} className="modal-consejo-mensaje">
              {consejo ? traducirSeguro(t, consejo.claveMensaje) : ''}
            </blockquote>

            {ejemploPersonalizado && (
              <div className="consejo-ejemplo-box" data-propio={ejemploPersonalizado.esConDatosPropios ? 'true' : 'false'}>
                <div className="consejo-ejemplo-head">
                  <Calculator size={15} aria-hidden="true" />
                  <span>{ejemploPersonalizado.titulo}</span>
                </div>
                <p className="consejo-ejemplo-texto tabular-nums">{ejemploPersonalizado.texto}</p>
              </div>
            )}

            <div className="modal-consejo-accion-box">
              <div className="modal-consejo-accion-titulo">
                {traducirSeguro(t, 'consejoDiario.accionTitulo')}
              </div>
              <p className="modal-consejo-accion-texto">
                {consejo ? traducirSeguro(t, consejo.claveAccion) : ''}
              </p>
            </div>

            {!soloLecturaManual && mostrarAutomatico !== false && (
              <label htmlFor={checkboxId} className="modal-consejo-check-row">
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={noMostrarMas}
                  onChange={(ev) => setNoMostrarMas(ev.target.checked)}
                />
                <span>{traducirSeguro(t, 'consejoDiario.noMostrarAuto')}</span>
              </label>
            )}
          </>
        )}
      </div>

      <div className="modal-consejo-footer modal-consejo-footer--limpio">
        <button
          ref={btnEntendidoRef}
          type="button"
          className="btn btn-primary"
          onClick={manejarCerrar}
        >
          {traducirSeguro(
            t,
            esVistaBienvenida
              ? 'consejoDiario.bienvenida.btnComenzar'
              : 'consejoDiario.btnEntendido'
          )}
        </button>
      </div>
    </ModalAerospaceShell>
  );
}
