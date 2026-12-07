import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, FileUp, Keyboard, ScanLine, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../hooks/usePreferences';
import { comprimirImagenEtiqueta } from '../utils/imageCompressor';
import { tieneValorNumerico } from '../utils/formatters';
import FormularioConfirmacionEscaneo from '../components/FormularioConfirmacionEscaneo';
import TransicionPaginaAero from '../components/TransicionPaginaAero';

export default function EscanerCreditoPage() {
  const { usuario } = useAuth();
  const { t } = usePreferences();
  const navigate = useNavigate();
  const formularioRef = useRef(null);

  const [privacidadConfirmada, setPrivacidadConfirmada] = useState(false);
  const [modoManual, setModoManual] = useState(false);
  const [resultadoEscaneo, setResultadoEscaneo] = useState(null);
  const [versionExtraccion, setVersionExtraccion] = useState(0);
  const [pesoFinalTexto, setPesoFinalTexto] = useState('');
  const [procesandoImagen, setProcesandoImagen] = useState(false);
  const [calculando, setCalculando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const [ingresoConfigurado, setIngresoConfigurado] = useState(() =>
    tieneValorNumerico(usuario?.ingreso_neto_mensual) && Number(usuario.ingreso_neto_mensual) > 0
  );
  const [esDispositivoTactil, setEsDispositivoTactil] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(pointer: coarse)');
      setEsDispositivoTactil(Boolean(mq.matches));
    }
  }, []);

  useEffect(() => {
    let activo = true;
    apiFetch('/perfil')
      .then((res) => {
        if (!activo) return;
        const val = res?.perfil?.ingreso_neto_mensual;
        setIngresoConfigurado(tieneValorNumerico(val) && Number(val) > 0);
      })
      .catch(() => {
        // Conserva estado local si falla la consulta silenciosa
      });
    return () => {
      activo = false;
    };
  }, []);

  const procesarArchivoSeleccionado = async (archivoOriginal) => {
    setError('');
    setAviso('');
    if (!archivoOriginal) return;
    if (!privacidadConfirmada) {
      setError(t('escaner.errorPrivacidad'));
      return;
    }

    setProcesandoImagen(true);
    try {
      const archivoComprimido = await comprimirImagenEtiqueta(archivoOriginal);
      const kb = (archivoComprimido.size / 1024).toFixed(1);
      setPesoFinalTexto(`${kb} KB`);

      const formData = new FormData();
      formData.append('imagen', archivoComprimido);

      const respuesta = await apiFetch('/analisis/escanear', {
        method: 'POST',
        body: formData,
      });

      const copiaDatos = respuesta?.datos_extraidos ? { ...respuesta.datos_extraidos } : null;
      setResultadoEscaneo({ ...respuesta, datos_extraidos: copiaDatos });
      setVersionExtraccion((v) => v + 1);
      if (respuesta.modo_manual) {
        setAviso(t('escaner.avisoModoManual'));
      } else {
        setAviso(t('escaner.avisoDatosExtraidos'));
      }
      setModoManual(true);
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        const sinMovimiento =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.requestAnimationFrame(() => {
          formularioRef.current?.scrollIntoView({
            behavior: sinMovimiento ? 'auto' : 'smooth',
            block: 'start',
          });
        });
      }
    } catch (err) {
      setError(err?.mensaje || err?.message || t('escaner.errorProcesarImagen'));
    } finally {
      setProcesandoImagen(false);
    }
  };

  const manejarCalculo = async (payload) => {
    setCalculando(true);
    try {
      const resp = await apiFetch('/analisis/calcular', {
        method: 'POST',
        body: payload,
      });
      navigate(`/analisis/${resp.analisis.id}`);
    } finally {
      setCalculando(false);
    }
  };

  return (
    <TransicionPaginaAero className="solon-container solon-page" style={{ maxWidth: '920px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--gold)', fontWeight: 700 }}>
          {t('escaner.eyebrow')}
        </span>
        <h1 style={{ margin: '0.2rem 0 0 0', fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>
          {t('escaner.titulo')}
        </h1>
        <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
          {t('escaner.subtitulo')}
        </p>
      </div>

      {!ingresoConfigurado && (
        <div
          className="alert alert-warning"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldAlert size={18} />
            <span>{t('escaner.avisoIngresoFaltante')}</span>
          </div>
          <Link to="/cuenta" className="btn">
            {t('escaner.btnConfigurarPerfil')}
          </Link>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {aviso && <div className="alert alert-info">{aviso}</div>}

      <section className="surface-aero" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', cursor: 'pointer', fontSize: '0.9rem' }}>
          <input
            type="checkbox"
            checked={privacidadConfirmada}
            onChange={(e) => setPrivacidadConfirmada(e.target.checked)}
            style={{ marginTop: '0.25rem' }}
          />
          <span>{t('escaner.checkboxPrivacidad')}</span>
        </label>

        <div className={`optical-visor ${procesandoImagen ? 'optical-visor--scanning' : ''}`}>
          <span className="optical-corner optical-corner--tl" aria-hidden="true" />
          <span className="optical-corner optical-corner--tr" aria-hidden="true" />
          <span className="optical-corner optical-corner--bl" aria-hidden="true" />
          <span className="optical-corner optical-corner--br" aria-hidden="true" />
          {procesandoImagen && <span className="optical-laser-line" aria-hidden="true" />}

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '0.9rem' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: procesandoImagen ? 'var(--ac)' : 'var(--gold)' }}>
              <ScanLine size={20} aria-hidden="true" />
              <span className="font-mono" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                {procesandoImagen
                  ? t('escaner.visorAnalizando')
                  : t('escaner.visorListo')}
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.75rem', alignItems: 'center' }}>
              <label className={`btn btn-primary ${!privacidadConfirmada || procesandoImagen ? 'disabled' : ''}`}>
                <FileUp size={16} />
                <span>
                  {procesandoImagen ? t('escaner.procesandoImagen') : t('escaner.seleccionarImagen')}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={!privacidadConfirmada || procesandoImagen}
                  onChange={(e) => {
                    const archivo = e.target.files?.[0];
                    e.target.value = '';
                    procesarArchivoSeleccionado(archivo);
                  }}
                  style={{ display: 'none' }}
                />
              </label>

              {esDispositivoTactil && (
                <label className={`btn ${!privacidadConfirmada || procesandoImagen ? 'disabled' : ''}`}>
                  <Camera size={16} />
                  <span>{t('escaner.usarCamara')}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    disabled={!privacidadConfirmada || procesandoImagen}
                    onChange={(e) => {
                    const archivo = e.target.files?.[0];
                    e.target.value = '';
                    procesarArchivoSeleccionado(archivo);
                  }}
                    style={{ display: 'none' }}
                  />
                </label>
              )}

              <button
                type="button"
                className="btn"
                onClick={() => {
                  setResultadoEscaneo(null);
                  setVersionExtraccion((v) => v + 1);
                  setError('');
                  setAviso('');
                  setModoManual(true);
                }}
              >
                <Keyboard size={16} />
                <span>{t('escaner.ingresoManual')}</span>
              </button>

              {pesoFinalTexto && (
                <span className="badge font-mono">
                  {t('escaner.imagenOptimizada').replace('{peso}', pesoFinalTexto)}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {modoManual && (
        <section ref={formularioRef} className="surface-aero" style={{ padding: '1.5rem' }}>
          <h2 style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.15rem' }}>
            {t('escaner.tituloConfirmacion')}
          </h2>
          <FormularioConfirmacionEscaneo
            key={`form-escaner-${versionExtraccion}`}
            datosIniciales={resultadoEscaneo?.datos_extraidos || null}
            versionExtraccion={versionExtraccion}
            confianzaCampos={resultadoEscaneo?.confianza_campos || {}}
            camposFaltantes={resultadoEscaneo?.campos_faltantes || []}
            onCalcular={manejarCalculo}
            cargando={calculando}
          />
        </section>
      )}
    </TransicionPaginaAero>
  );
}
