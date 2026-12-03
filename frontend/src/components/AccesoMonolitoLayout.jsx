import { Link } from 'react-router-dom';
import { Cpu, Lock, Scale } from 'lucide-react';
import SolonLogo from './SolonLogo';

export default function AccesoMonolitoLayout({
  modo = 'login',
  titulo,
  subtitulo,
  maxWidth = '450px',
  children,
}) {
  return (
    <div className="monolith-stage">
      <section className="monolito-card" style={{ maxWidth }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            marginBottom: '1.1rem',
            textAlign: 'center',
          }}
        >
          <SolonLogo variant="apilado" size={44} />
          <h1 style={{ marginTop: '0.85rem', marginBottom: '0.2rem', fontSize: '1.4rem' }}>{titulo}</h1>
          <p className="field-help" style={{ margin: 0, maxWidth: '38ch' }}>
            {subtitulo}
          </p>
        </div>

        <nav className="monolith-tabs" aria-label="Modo de acceso">
          <Link to="/login" className={`monolith-tab ${modo === 'login' ? 'active' : ''}`}>
            Iniciar sesión
          </Link>
          <Link to="/registro" className={`monolith-tab ${modo === 'registro' ? 'active' : ''}`}>
            Crear cuenta
          </Link>
        </nav>

        {children}

        <div className="monolith-guarantees" aria-label="Garantías de acceso">
          <span className="monolith-guarantee-item">
            <Lock size={13} style={{ color: 'var(--gold)' }} aria-hidden="true" />
            <span>Conexión cifrada</span>
          </span>
          <span className="monolith-guarantee-item">
            <Cpu size={13} style={{ color: 'var(--gold)' }} aria-hidden="true" />
            <span>Sesión en memoria</span>
          </span>
          <span className="monolith-guarantee-item">
            <Scale size={13} style={{ color: 'var(--gold)' }} aria-hidden="true" />
            <span>Ley N.º 8968</span>
          </span>
        </div>
      </section>
    </div>
  );
}
