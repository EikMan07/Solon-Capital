import { useCallback, useEffect, useState } from 'react';
import { Briefcase, Send } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import DtiBadge from '../components/DtiBadge';
import { etiquetaEstadoAsesoria, formatearFecha, formatearMoneda, formatearPorcentaje } from '../utils/formatters';

export default function AsesorBandejaPage() {
  const [casos, setCasos] = useState([]);
  const [casoActivoId, setCasoActivoId] = useState(null);
  const [recomendacion, setRecomendacion] = useState('');
  const [estadoCaso, setEstadoCaso] = useState('cerrado_asesor');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargarCasos = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const resp = await apiFetch('/asesoria/casos');
      const lista = resp.casos || [];
      setCasos(lista);
      if (lista.length > 0 && !lista.some((c) => c.id === casoActivoId)) {
        const primero = lista[0];
        setCasoActivoId(primero.id);
        setRecomendacion(primero.recomendacion_asesor || '');
        setEstadoCaso(primero.estado === 'en_revision' ? 'en_revision' : 'cerrado_asesor');
      }
    } catch (err) {
      setError(err?.mensaje || 'No se pudo cargar la bandeja de casos autorizados.');
    } finally {
      setCargando(false);
    }
  }, [casoActivoId]);

  useEffect(() => {
    cargarCasos();
  }, [cargarCasos]);

  const casoSeleccionado = casos.find((c) => c.id === casoActivoId) || null;

  const seleccionarCaso = (caso) => {
    setCasoActivoId(caso.id);
    setRecomendacion(caso.recomendacion_asesor || '');
    setEstadoCaso(caso.estado === 'en_revision' ? 'en_revision' : 'cerrado_asesor');
    setError('');
    setMensaje('');
  };

  const manejarEnviarRecomendacion = async (e) => {
    e.preventDefault();
    if (!casoSeleccionado) return;
    setError('');
    setMensaje('');

    if (recomendacion.trim().length < 15) {
      setError('La recomendación debe tener al menos 15 caracteres.');
      return;
    }

    setGuardando(true);
    try {
      await apiFetch(`/asesoria/casos/${casoSeleccionado.id}/recomendar`, {
        method: 'PATCH',
        body: {
          recomendacion_asesor: recomendacion.trim(),
          estado: estadoCaso,
        },
      });
      setMensaje('Recomendación publicada correctamente.');
      await cargarCasos();
    } catch (err) {
      setError(err?.mensaje || 'No se pudo guardar la recomendación.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="solon-container solon-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <Briefcase size={22} style={{ color: 'var(--gold)' }} />
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>
            Bandeja de asesoría financiera autorizada
          </h1>
        </div>
        <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
          Únicamente se muestran casos cuyo titular otorgó y mantiene vigente el consentimiento expreso.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-info">{mensaje}</div>}

      {cargando ? (
        <p className="field-help">Cargando casos autorizados...</p>
      ) : casos.length === 0 ? (
        <div className="surface-1" style={{ padding: '2rem', textAlign: 'center' }}>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            No existen casos con consentimiento activo en este momento. Cuando una persona con endeudamiento
            crítico autorice el acompañamiento voluntario, aparecerá aquí.
          </p>
        </div>
      ) : (
        <div className="split-grid">
          <div className="surface-1" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <h2 style={{ margin: '0 0 0.35rem 0', fontSize: '1.02rem' }}>Casos disponibles · {casos.length}</h2>
            {casos.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`btn ${c.id === casoActivoId ? 'btn-primary active' : ''}`}
                onClick={() => seleccionarCaso(c)}
                style={{ justifyContent: 'space-between', textAlign: 'left', padding: '0.75rem' }}
              >
                <span>
                  <strong>#{c.id}</strong> · {c.analisis?.nombre_producto || 'Crédito'}
                </span>
                <span className="font-mono" style={{ fontSize: '0.78rem' }}>
                  {formatearPorcentaje(c.analisis?.dti_porcentaje)}
                </span>
              </button>
            ))}
          </div>

          {casoSeleccionado && (
            <div className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                <div>
                  <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ac)' }}>
                    Caso #{casoSeleccionado.id} · {etiquetaEstadoAsesoria(casoSeleccionado.estado)}
                  </span>
                  <h2 style={{ margin: '0.25rem 0 0 0', fontSize: '1.2rem' }}>
                    {casoSeleccionado.analisis?.nombre_producto}
                  </h2>
                </div>
                <span className="field-help">
                  Consentimiento vigente desde {formatearFecha(casoSeleccionado.consentimiento?.otorgado_en)}
                </span>
              </div>

              {casoSeleccionado.analisis && (
                <>
                  <DtiBadge
                    dtiPorcentaje={casoSeleccionado.analisis.dti_porcentaje}
                    tramoDti={casoSeleccionado.analisis.tramo_dti}
                    deficitFlujo={Boolean(casoSeleccionado.analisis.deficit_flujo)}
                  />

                  <div className="kpi-grid">
                    <div className="surface-2" style={{ padding: '0.85rem' }}>
                      <span className="field-help">Costo total real</span>
                      <div className="font-mono" style={{ fontWeight: 700 }}>
                        {formatearMoneda(casoSeleccionado.analisis.costo_total_real, casoSeleccionado.analisis.moneda)}
                      </div>
                    </div>
                    <div className="surface-2" style={{ padding: '0.85rem' }}>
                      <span className="field-help">Tasa efectiva anual</span>
                      <div className="font-mono" style={{ fontWeight: 700 }}>
                        {formatearPorcentaje(casoSeleccionado.analisis.tasa_efectiva_anual)}
                      </div>
                    </div>
                    <div className="surface-2" style={{ padding: '0.85rem' }}>
                      <span className="field-help">Excedente libre residual</span>
                      <div className="font-mono" style={{ fontWeight: 700 }}>
                        {formatearMoneda(
                          casoSeleccionado.analisis.excedente_libre_residual,
                          casoSeleccionado.analisis.moneda
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}

              <form onSubmit={manejarEnviarRecomendacion} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div className="field">
                  <label className="field-label" htmlFor="asesor-estado">
                    Estado del seguimiento
                  </label>
                  <select
                    id="asesor-estado"
                    className="select"
                    value={estadoCaso}
                    onChange={(e) => setEstadoCaso(e.target.value)}
                  >
                    <option value="en_revision">En revisión</option>
                    <option value="cerrado_asesor">Recomendación emitida y cerrada</option>
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="asesor-rec">
                    Recomendación educativa para el solicitante
                  </label>
                  <textarea
                    id="asesor-rec"
                    className="textarea"
                    rows={4}
                    maxLength={3000}
                    value={recomendacion}
                    onChange={(e) => setRecomendacion(e.target.value)}
                    placeholder="Redacte recomendaciones prácticas sobre liquidez, alternativas de plazo o renegociación..."
                    required
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary" disabled={guardando}>
                    <Send size={15} />
                    <span>{guardando ? 'Guardando...' : 'Publicar recomendación'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
