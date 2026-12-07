import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Briefcase, Eraser, Maximize2, Minimize2, Send, Sparkles } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { generarBorradorIaCaso } from '../services/asesoriaService';
import { usePreferences } from '../hooks/usePreferences';
import DtiBadge from '../components/DtiBadge';
import EsqueletoAero from '../components/EsqueletoAero';
import TarjetaRecordatorioConsejo from '../components/TarjetaRecordatorioConsejo';
import TransicionPaginaAero from '../components/TransicionPaginaAero';
import { obtenerEtiquetaEstadoAsesoria } from '../utils/etiquetasI18n';
import {
  formatearFecha,
  formatearMoneda,
  formatearPorcentaje,
  normalizarMoneda,
} from '../utils/formatters';

export default function AsesorBandejaPage() {
  const { preferencias, consejoDiarioActivo, abrirConsejoDiarioManual, t, locale } = usePreferences();
  const [casos, setCasos] = useState([]);
  const [casoActivoId, setCasoActivoId] = useState(null);
  const [recomendacion, setRecomendacion] = useState('');
  const [estadoCaso, setEstadoCaso] = useState('cerrado_asesor');
  const [editorExpandido, setEditorExpandido] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [generandoBorradorId, setGenerandoBorradorId] = useState(null);
  const [avisoBorradorPorCaso, setAvisoBorradorPorCaso] = useState({});
  const [errorBorradorPorCaso, setErrorBorradorPorCaso] = useState({});
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const textareaRef = useRef(null);
  const generandoBorradorRef = useRef(false);
  const casoActivoIdRef = useRef(casoActivoId);
  casoActivoIdRef.current = casoActivoId;

  const cargarCasos = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const resp = await apiFetch('/asesoria/casos');
      const lista = resp.casos || [];
      setCasos(lista);
      if (lista.length > 0 && !lista.some((c) => c.id === casoActivoIdRef.current)) {
        const primero = lista[0];
        setCasoActivoId(primero.id);
        setRecomendacion(primero.recomendacion_asesor || '');
        setEstadoCaso(primero.estado === 'en_revision' ? 'en_revision' : 'cerrado_asesor');
      }
    } catch (err) {
      setError(err?.mensaje || t('asesor.errorCarga'));
    } finally {
      setCargando(false);
    }
  }, [t]);

  useEffect(() => {
    cargarCasos();
  }, [cargarCasos]);

  useEffect(() => {
    if (cargando) return;
    const el = textareaRef.current;
    if (!el) return;
    const minimo = editorExpandido ? 460 : 220;
    const topeMaximo = editorExpandido ? 720 : 520;
    el.style.height = 'auto';
    const alturaObjetivo = Math.min(Math.max(el.scrollHeight, minimo), topeMaximo);
    el.style.height = `${alturaObjetivo}px`;
  }, [recomendacion, casoActivoId, editorExpandido, cargando]);

  const casoSeleccionado = casos.find((c) => c.id === casoActivoId) || null;
  const puedeGenerarBorrador = Boolean(
    casoSeleccionado && ['abierto', 'en_revision', 'pendiente_asesor'].includes(casoSeleccionado.estado)
  );
  const generandoEsteCaso = Boolean(casoSeleccionado && generandoBorradorId === casoSeleccionado.id);
  const avisoBorradorActivo = Boolean(casoSeleccionado && avisoBorradorPorCaso[casoSeleccionado.id]);
  const errorBorradorActivo = casoSeleccionado ? errorBorradorPorCaso[casoSeleccionado.id] || '' : '';
  const textoRecomendacion = typeof recomendacion === 'string' ? recomendacion : '';
  const totalCaracteres = textoRecomendacion.length;
  const textoRecortado = textoRecomendacion.trim();
  const totalPalabras = textoRecortado ? textoRecortado.split(/\s+/).length : 0;
  const monedaExcedenteCaso = casoSeleccionado?.analisis
    ? normalizarMoneda(casoSeleccionado.analisis.moneda_perfil || casoSeleccionado.analisis.moneda)
    : 'CRC';

  const manejarLimpiarBorrador = () => {
    setRecomendacion('');
    setEditorExpandido(false);
    if (casoSeleccionado) {
      setAvisoBorradorPorCaso((prev) => ({ ...prev, [casoSeleccionado.id]: false }));
    }
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const seleccionarCaso = (caso) => {
    setCasoActivoId(caso.id);
    setEditorExpandido(false);
    setRecomendacion(caso.recomendacion_asesor || '');
    setEstadoCaso(caso.estado === 'en_revision' ? 'en_revision' : 'cerrado_asesor');
    setError('');
    setMensaje('');
  };

  const manejarGenerarBorradorIa = async () => {
    if (!casoSeleccionado || generandoBorradorRef.current || guardando) {
      return;
    }
    const idObjetivo = casoSeleccionado.id;
    generandoBorradorRef.current = true;
    setGenerandoBorradorId(idObjetivo);
    setErrorBorradorPorCaso((prev) => ({ ...prev, [idObjetivo]: '' }));

    try {
      const resp = await generarBorradorIaCaso(idObjetivo);
      if (resp?.borrador_recomendacion) {
        if (casoActivoIdRef.current === idObjetivo) {
          setRecomendacion(resp.borrador_recomendacion);
        }
        setAvisoBorradorPorCaso((prev) => ({ ...prev, [idObjetivo]: true }));
      }
    } catch (err) {
      setErrorBorradorPorCaso((prev) => ({
        ...prev,
        [idObjetivo]: err?.mensaje || t('asesor.errorBorradorIa'),
      }));
    } finally {
      generandoBorradorRef.current = false;
      setGenerandoBorradorId(null);
    }
  };

  const manejarEnviarRecomendacion = async (e) => {
    e.preventDefault();
    if (!casoSeleccionado || generandoBorradorRef.current) return;
    setError('');
    setMensaje('');

    if (recomendacion.trim().length < 15) {
      setError(t('asesor.errorMinimo'));
      return;
    }

    const idObjetivo = casoSeleccionado.id;
    setGuardando(true);
    try {
      await apiFetch(`/asesoria/casos/${idObjetivo}/recomendar`, {
        method: 'PATCH',
        body: {
          recomendacion_asesor: recomendacion.trim(),
          estado: estadoCaso,
        },
      });
      setAvisoBorradorPorCaso((prev) => ({ ...prev, [idObjetivo]: false }));
      setErrorBorradorPorCaso((prev) => ({ ...prev, [idObjetivo]: '' }));
      setMensaje(t('asesor.exitoPublicar'));
      await cargarCasos();
    } catch (err) {
      setError(err?.mensaje || t('asesor.errorGuardar'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <TransicionPaginaAero className="solon-container solon-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <Briefcase size={22} style={{ color: 'var(--gold)' }} />
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>
            {t('asesor.titulo')}
          </h1>
        </div>
        <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
          {t('asesor.subtitulo')}
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-info">{mensaje}</div>}

      <TarjetaRecordatorioConsejo
        consejo={consejoDiarioActivo}
        visible={Boolean(consejoDiarioActivo && preferencias?.mostrar_consejo_diario !== false)}
        onAbrirDetalle={abrirConsejoDiarioManual}
        t={t}
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={cargando ? 'asesor-cargando' : 'asesor-contenido'}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {cargando ? (
            <EsqueletoAero variante="tarjetas" tarjetas={3} etiqueta={t('asesor.cargando')} />
          ) : casos.length === 0 ? (
        <div className="surface-1" style={{ padding: '2rem', textAlign: 'center' }}>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            {t('asesor.vacio')}
          </p>
        </div>
      ) : (
        <div className="split-grid">
          <div className="surface-1" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <h2 style={{ margin: '0 0 0.35rem 0', fontSize: '1.02rem' }}>
              {t('asesor.casosDisponibles').replace('{n}', String(casos.length))}
            </h2>
            {casos.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`btn ${c.id === casoActivoId ? 'btn-primary active' : ''}`}
                onClick={() => seleccionarCaso(c)}
                style={{ justifyContent: 'space-between', textAlign: 'left', padding: '0.75rem' }}
              >
                <span>
                  <strong>#{c.id}</strong> · {c.analisis?.nombre_producto || t('asesor.creditoGenerico')}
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
                    {t('asesor.casoEncabezado')
                      .replace('{id}', String(casoSeleccionado.id))
                      .replace('{estado}', obtenerEtiquetaEstadoAsesoria(casoSeleccionado.estado, t))}
                  </span>
                  <h2 style={{ margin: '0.25rem 0 0 0', fontSize: '1.2rem' }}>
                    {casoSeleccionado.analisis?.nombre_producto}
                  </h2>
                </div>
                <span className="field-help">
                  {t('asesor.consentimientoDesde').replace(
                    '{fecha}',
                    formatearFecha(casoSeleccionado.consentimiento?.otorgado_en, locale)
                  )}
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
                      <span className="field-help">{t('asesor.kpiCostoTotal')}</span>
                      <div className="font-mono" style={{ fontWeight: 700 }}>
                        {formatearMoneda(casoSeleccionado.analisis.costo_total_real, casoSeleccionado.analisis.moneda)}
                      </div>
                    </div>
                    <div className="surface-2" style={{ padding: '0.85rem' }}>
                      <span className="field-help">{t('asesor.kpiTea')}</span>
                      <div className="font-mono" style={{ fontWeight: 700 }}>
                        {formatearPorcentaje(casoSeleccionado.analisis.tasa_efectiva_anual)}
                      </div>
                    </div>
                    <div className="surface-2" style={{ padding: '0.85rem' }}>
                      <span className="field-help">{t('asesor.kpiExcedente')}</span>
                      <div className="font-mono" style={{ fontWeight: 700 }}>
                        {formatearMoneda(
                          casoSeleccionado.analisis.excedente_libre_residual,
                          monedaExcedenteCaso
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}

              <form onSubmit={manejarEnviarRecomendacion} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div className="field">
                  <label className="field-label" htmlFor="asesor-estado">
                    {t('asesor.estadoSeguimiento')}
                  </label>
                  <select
                    id="asesor-estado"
                    className="select"
                    value={estadoCaso}
                    onChange={(e) => setEstadoCaso(e.target.value)}
                  >
                    <option value="en_revision">{t('asesor.estadoEnRevision')}</option>
                    <option value="cerrado_asesor">{t('asesor.estadoCerrado')}</option>
                  </select>
                </div>

                {errorBorradorActivo && (
                  <div className="alert alert-error">{errorBorradorActivo}</div>
                )}

                {avisoBorradorActivo && (
                  <div className="asesor-borrador-nota" role="status">
                    <Sparkles size={15} style={{ color: 'var(--ac)', flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                    <span>{t('asesor.avisoBorradorIa')}</span>
                  </div>
                )}

                <div className="field">
                  <label className="field-label" htmlFor="asesor-rec">
                    {t('asesor.recomendacionEtiqueta')}
                  </label>
                  <div className="asesor-editor-toolbar">
                    <span className="asesor-editor-contador font-mono">
                      {t('asesor.editor.contador')
                        .replace('{palabras}', String(totalPalabras))
                        .replace('{caracteres}', String(totalCaracteres))}
                    </span>
                    <div className="asesor-editor-controles">
                      <button
                        type="button"
                        className="btn asesor-editor-btn"
                        aria-pressed={editorExpandido}
                        onClick={() => setEditorExpandido((prev) => !prev)}
                      >
                        {editorExpandido ? (
                          <Minimize2 size={14} aria-hidden="true" />
                        ) : (
                          <Maximize2 size={14} aria-hidden="true" />
                        )}
                        <span>
                          {editorExpandido
                            ? t('asesor.editor.vistaCompacta')
                            : t('asesor.editor.expandirVista')}
                        </span>
                      </button>
                      {textoRecortado.length > 0 && (
                        <button
                          type="button"
                          className="btn asesor-editor-btn"
                          onClick={manejarLimpiarBorrador}
                          disabled={guardando || generandoEsteCaso}
                        >
                          <Eraser size={14} aria-hidden="true" />
                          <span>{t('asesor.editor.limpiarBorrador')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    id="asesor-rec"
                    ref={textareaRef}
                    className={`textarea asesor-editor-textarea${
                      editorExpandido ? ' asesor-editor-textarea--expandido' : ''
                    }`}
                    rows={8}
                    maxLength={3000}
                    value={recomendacion}
                    onChange={(e) => setRecomendacion(e.target.value)}
                    placeholder={t('asesor.recomendacionPlaceholder')}
                    required
                  />
                </div>

                <div className="asesor-acciones-form">
                  {puedeGenerarBorrador ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={manejarGenerarBorradorIa}
                      disabled={generandoEsteCaso || guardando}
                    >
                      <Sparkles size={15} aria-hidden="true" />
                      <span>
                        {generandoEsteCaso
                          ? t('asesor.generandoBorradorIa')
                          : t('asesor.generarBorradorIa')}
                      </span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={guardando || generandoEsteCaso}
                  >
                    <Send size={15} aria-hidden="true" />
                    <span>{guardando ? t('asesor.guardando') : t('asesor.publicar')}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </TransicionPaginaAero>
  );
}
