import { Link } from 'react-router-dom';

function IconoGoogle() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.51 5.51 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.28 6.62l4 3.1c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

function IconoGithub() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 0.5C5.37 0.5 0 5.87 0 12.5c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.04-.02-2.05-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.21.08 1.85 1.24 1.85 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.49 5.92.43.37.82 1.1.82 2.22 0 1.6-.01 2.9-.01 3.29 0 .32.22.7.83.58C20.57 22.3 24 17.8 24 12.5 24 5.87 18.63.5 12 .5z"
      />
    </svg>
  );
}

export default function BotonesOAuth({
  proveedores,
  cargandoProveedor = null,
  onSeleccionar,
  textoDivisor,
  textoGoogle,
  textoGithub,
  textoRedirigiendo = 'Redirigiendo...',
  avisoLegal = '',
  textoEnlaceLegal = '',
  rutaLegal = '/legal',
}) {
  const tieneGoogle = Boolean(proveedores?.google);
  const tieneGithub = Boolean(proveedores?.github);

  if (!tieneGoogle && !tieneGithub) {
    return null;
  }

  const soloUno = tieneGoogle !== tieneGithub;
  const ocupado = Boolean(cargandoProveedor);

  return (
    <div className="oauth-block">
      <div className="oauth-divider" role="separator">
        <span>{textoDivisor}</span>
      </div>

      <div className={`oauth-buttons-grid ${soloUno ? 'oauth-buttons-grid--single' : ''}`}>
        {tieneGoogle && (
          <button
            type="button"
            className="btn-oauth-provider"
            disabled={ocupado}
            onClick={() => onSeleccionar?.('google')}
          >
            <IconoGoogle />
            <span>{cargandoProveedor === 'google' ? textoRedirigiendo : textoGoogle}</span>
          </button>
        )}

        {tieneGithub && (
          <button
            type="button"
            className="btn-oauth-provider"
            disabled={ocupado}
            onClick={() => onSeleccionar?.('github')}
          >
            <IconoGithub />
            <span>{cargandoProveedor === 'github' ? textoRedirigiendo : textoGithub}</span>
          </button>
        )}
      </div>

      {avisoLegal && (
        <p className="oauth-legal-note">
          {avisoLegal}{' '}
          {textoEnlaceLegal && (
            <Link to={rutaLegal} target="_blank" rel="noopener noreferrer">
              {textoEnlaceLegal}
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
