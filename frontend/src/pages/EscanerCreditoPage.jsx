import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, FileUp, Keyboard, ScanLine, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { comprimirImagenEtiqueta } from '../utils/imageCompressor';
import { tieneValorNumerico } from '../utils/formatters';
import FormularioConfirmacionEscaneo from '../components/FormularioConfirmacionEscaneo';

export default function EscanerCreditoPage() {
  const { usuario } = useAuth();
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
      setError('Marque primero la confirmación de privacidad antes de subir una fotografía.');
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
        setAviso(
          'No pudimos leer automáticamente la imagen; complete los valores manualmente.'
        );
      } else {
        setAviso('Datos extraídos. Revise cada cifra antes de confirmar el cálculo.');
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
      setError(err?.mensaje || err?.message || 'No se pudo procesar la imagen seleccionada.');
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
    <div className="solon-container solon-page" style={{ maxWidth: '920px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--gold)', fontWeight: 700 }}>
          LECTURA ÓPTICA Y VALIDACIÓN DE CIFRAS
        </span>
        <h1 style={{ margin: '0.2rem 0 0 0', fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>Evaluar oferta de crédito</h1>
        <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
          Suba una foto clara de la etiqueta comercial desde su dispositivo o ingrese las cifras manualmente.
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
            <span>
              Para guardar el cálculo final necesita registrar su ingreso neto mensual en Finanzas y privacidad.
            </span>
          </div>
          <Link to="/cuenta" className="btn">
            Configurar perfil financiero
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
          <span>
            Confirmo que la fotografía muestra únicamente la etiqueta comercial y no expone mi nombre completo,
            cédula personal ni número telefónico. La imagen se descarta de inmediato al terminar.
          </span>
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
                  ? 'Analizando fotografía de etiqueta en memoria temporal...'
                  : 'Visor óptico de precisión listo para recibir imagen'}
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.75rem', alignItems: 'center' }}>
              <label className={`btn btn-primary ${!privacidadConfirmada || procesandoImagen ? 'disabled' : ''}`}>
                <FileUp size={16} />
                <span>{procesandoImagen ? 'Procesando imagen...' : 'Seleccionar imagen'}</span>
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
                  <span>Usar cámara</span>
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
                <span>Ingresar datos manualmente</span>
              </button>

              {pesoFinalTexto && (
                <span className="badge font-mono">Imagen optimizada: {pesoFinalTexto}</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {modoManual && (
        <section ref={formularioRef} className="surface-aero" style={{ padding: '1.5rem' }}>
          <h2 style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.15rem' }}>
            Confirmación de cifras de la oferta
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
    </div>
  );
}
