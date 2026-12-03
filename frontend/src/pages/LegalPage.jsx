import { useState } from 'react';
import { Shield } from 'lucide-react';

export default function LegalPage() {
  const [tab, setTab] = useState('privacidad');

  return (
    <div className="solon-container solon-page" style={{ maxWidth: '880px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.75rem' }}>
        <Shield size={22} style={{ color: 'var(--gold)' }} />
        <h1 style={{ margin: 0, fontSize: 'clamp(1.6rem, 3vw, 2.1rem)' }}>
          Marco legal y autodeterminación informativa
        </h1>
      </div>
      <p style={{ color: 'var(--mu)', marginTop: 0, marginBottom: '1.5rem' }}>
        Compromisos verificables de Solón Capital bajo la Ley de Protección de la Persona frente al
        Tratamiento de sus Datos Personales · Ley N.º 8968 de Costa Rica.
      </p>

      <div className="tab-bar" role="tablist" aria-label="Documentos legales">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'privacidad'}
          className={`tab-btn ${tab === 'privacidad' ? 'active' : ''}`}
          onClick={() => setTab('privacidad')}
        >
          Política de privacidad
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'terminos'}
          className={`tab-btn ${tab === 'terminos' ? 'active' : ''}`}
          onClick={() => setTab('terminos')}
        >
          Términos y condiciones
        </button>
      </div>

      {tab === 'privacidad' ? (
        <article className="surface-aero" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>1. Minimización y finalidad específica</h2>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            Solón Capital únicamente solicita su nombre, correo electrónico, moneda de preferencia y los montos
            financieros necesarios para calcular su capacidad real de pago: ingreso neto mensual, gastos fijos y
            cuotas vigentes. No recolectamos su número de cédula física, dirección domiciliar ni historial crediticio externo.
          </p>

          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>2. Datos sensibles socioeconómicos · Artículos 3 y 5</h2>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            Sus datos socioeconómicos se tratan exclusivamente con su consentimiento expreso e informado para
            ejecutar cálculos exactos de endeudamiento y excedente libre residual. Antes de cualquier análisis
            textual asistido por inteligencia artificial, ocultamos automáticamente cualquier identificador personal.
          </p>

          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>3. Imágenes en memoria temporal y automatización privada</h2>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            Las fotografías de etiquetas comerciales se comprimen en su navegador por debajo de 1 MB y se
            procesan únicamente en memoria temporal para extraer valores numéricos, descartándose de inmediato sin
            almacenarse en archivos ni registros permanentes. Los procesos de automatización reciben únicamente
            identificadores técnicos anónimos y nunca direcciones de correo ni nombres.
          </p>

          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>4. Derecho de supresión y revocación de acceso</h2>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            Usted puede revocar en cualquier momento el acceso autorizado a un asesor financiero o solicitar la
            eliminación definitiva de su cuenta desde la sección Privacidad y cuenta, anonimizando de forma
            irreversible las bitácoras técnicas asociadas.
          </p>
        </article>
      ) : (
        <article className="surface-aero" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>1. Naturaleza educativa e informativa</h2>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            Solón Capital es una plataforma educativa e informativa de defensa del consumidor financiero en Costa
            Rica. Ningún resultado constituye aprobación crediticia vinculante, oferta comercial ni asesoría jurídica
            formal sustitutoria de un profesional en Derecho.
          </p>

          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>2. Cálculo matemático exacto y confirmación de cifras</h2>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            Todas las cifras de costo total real, tasa anual nominal, tasa efectiva anual, relación deuda ingreso y
            ahorro por abono extraordinario se calculan mediante fórmulas financieras exactas a partir de los
            valores confirmados por usted antes de guardar el análisis.
          </p>

          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>3. Referencias externas</h2>
          <p style={{ margin: 0, color: 'var(--mu)' }}>
            La plataforma utiliza tipos de cambio oficiales del Banco Central de Costa Rica y registros tributarios
            públicos del Ministerio de Hacienda. Cuando una fuente externa no responda oportunamente o un dato
            requiera verificación, se mostrará una advertencia visible para su validación manual.
          </p>
        </article>
      )}
    </div>
  );
}
