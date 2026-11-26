import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, FileUp, Keyboard } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import { comprimirImagenEtiqueta } from '../utils/imageCompressor';
import FormularioConfirmacionEscaneo from '../components/FormularioConfirmacionEscaneo';

export default function EscanerCreditoPage() {
  const navigate = useNavigate();

  const [privacidadConfirmada, setPrivacidadConfirmada] = useState(false);
  const [modoManual, setModoManual] = useState(false);
  const [resultadoEscaneo, setResultadoEscaneo] = useState(null);
  const [pesoFinalTexto, setPesoFinalTexto] = useState('');
  const [procesandoImagen, setProcesandoImagen] = useState(false);
  const [calculando, setCalculando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');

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

      setResultadoEscaneo(respuesta);
      if (respuesta.modo_manual) {
        setAviso(
          'El servicio de lectura visual no pudo procesar la imagen automáticamente; complete los valores manualmente.'
        );
      } else {
        setAviso('Datos extraídos. Revise cada cifra antes de confirmar el cálculo determinista.');
      }
      setModoManual(true);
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
        <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>Evaluar oferta de crédito</h1>
        <p className="field-help" style={{ margin: '0.35rem 0 0 0' }}>
          Suba una foto clara de la etiqueta comercial desde su computadora o cámara móvil, o ingrese las cifras manualmente.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {aviso && <div className="alert alert-info">{aviso}</div>}

      <section className="surface-1" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', cursor: 'pointer', fontSize: '0.9rem' }}>
          <input
            type="checkbox"
            checked={privacidadConfirmada}
            onChange={(e) => setPrivacidadConfirmada(e.target.checked)}
            style={{ marginTop: '0.25rem' }}
          />
          <span>
            Confirmo que la fotografía muestra únicamente la etiqueta comercial y no expone mi nombre completo,
            cédula personal ni número telefónico. La imagen se descarta de la memoria al responder.
          </span>
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <label className={`btn btn-primary ${!privacidadConfirmada || procesandoImagen ? 'disabled' : ''}`}>
            <FileUp size={16} />
            <span>{procesandoImagen ? 'Procesando imagen...' : 'Seleccionar imagen'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={!privacidadConfirmada || procesandoImagen}
              onChange={(e) => procesarArchivoSeleccionado(e.target.files?.[0])}
              style={{ display: 'none' }}
            />
          </label>

          <label className="btn">
            <Camera size={16} />
            <span>Usar cámara</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              disabled={!privacidadConfirmada || procesandoImagen}
              onChange={(e) => procesarArchivoSeleccionado(e.target.files?.[0])}
              style={{ display: 'none' }}
            />
          </label>

          <button
            type="button"
            className="btn"
            onClick={() => {
              setResultadoEscaneo(null);
              setModoManual(true);
            }}
          >
            <Keyboard size={16} />
            <span>Ingresar datos manualmente</span>
          </button>

          {pesoFinalTexto && (
            <span className="badge font-mono">Imagen comprimida: {pesoFinalTexto}</span>
          )}
        </div>
      </section>

      {modoManual && (
        <section className="surface-1" style={{ padding: '1.5rem' }}>
          <h2 style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.15rem' }}>
            Confirmación de cifras para cálculo determinista
          </h2>
          <FormularioConfirmacionEscaneo
            datosIniciales={resultadoEscaneo?.datos_extraidos || null}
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
