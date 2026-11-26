export function SolonIsotipo({ size = 40 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      role="img"
      aria-label="Emblema Solón Capital"
    >
      <circle cx="40" cy="40" r="36.2" stroke="currentColor" strokeWidth="2.1" />
      <circle cx="40" cy="40" r="32.2" stroke="var(--gold)" strokeWidth="0.95" strokeOpacity="0.82" />
      <g stroke="var(--ac)" strokeWidth="2.1" strokeLinecap="round">
        <line x1="40" y1="1.6" x2="40" y2="6.2" />
        <line x1="78.4" y1="40" x2="73.8" y2="40" />
        <line x1="40" y1="78.4" x2="40" y2="73.8" />
        <line x1="1.6" y1="40" x2="6.2" y2="40" />
      </g>

      <path
        d="M18.5 25.4L40 13.4L61.5 25.4"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="miter"
      />
      <line x1="20" y1="26.2" x2="60" y2="26.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <polygon points="40,17.2 43.3,20.5 40,23.8 36.7,20.5" fill="var(--gold)" />

      <line x1="23.5" y1="30.6" x2="56.5" y2="30.6" stroke="var(--gold)" strokeWidth="2.1" strokeLinecap="round" />
      <path
        d="M29.5 30.6H23.2C19.6 30.6 18 33.1 18.6 35.9C19.2 38.5 21.8 39.8 24.6 39C26.7 38.4 27.8 36.5 27.2 34.7C26.7 33.3 25.1 32.7 23.7 33.4C22.8 33.9 22.6 35.1 23.4 35.8"
        stroke="var(--gold)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M50.5 30.6H56.8C60.4 30.6 62 33.1 61.4 35.9C60.8 38.5 58.2 39.8 55.4 39C53.3 38.4 52.2 36.5 52.8 34.7C53.3 33.3 54.9 32.7 56.3 33.4C57.2 33.9 57.4 35.1 56.6 35.8"
        stroke="var(--gold)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24.2" cy="35.2" r="1.25" fill="var(--ac)" />
      <circle cx="55.8" cy="35.2" r="1.25" fill="var(--ac)" />

      <rect x="29.4" y="41.4" width="4.8" height="14.6" rx="0.7" fill="currentColor" />
      <line x1="31.8" y1="43" x2="31.8" y2="54.4" stroke="var(--gold)" strokeWidth="0.8" strokeOpacity="0.7" />
      <rect x="37.6" y="38.2" width="4.8" height="17.8" rx="0.7" fill="currentColor" />
      <line x1="40" y1="39.8" x2="40" y2="54.4" stroke="var(--gold)" strokeWidth="0.8" strokeOpacity="0.7" />
      <rect x="45.8" y="35.0" width="4.8" height="21.0" rx="0.7" fill="var(--ac)" />
      <line x1="48.2" y1="36.8" x2="48.2" y2="54.4" stroke="currentColor" strokeWidth="0.8" strokeOpacity="0.5" />

      <rect x="24.5" y="57.2" width="31" height="3" rx="0.6" fill="currentColor" />
      <rect x="20.8" y="61.2" width="38.4" height="3.1" rx="0.6" fill="currentColor" />
      <path
        d="M29 68.4H32.5V66.4H35.8V68.4H39.1V66.4H42.4V68.4H45.7V66.4H49V68.4H51.5"
        stroke="var(--gold)"
        strokeWidth="1.45"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

export default function SolonLogo({ variant = 'horizontal', size = 36 }) {
  if (variant === 'isotipo') {
    return <SolonIsotipo size={size} />;
  }

  const apilado = variant === 'apilado';

  return (
    <span
      style={{
        display: 'inline-flex',
        flexDirection: apilado ? 'column' : 'row',
        alignItems: 'center',
        gap: apilado ? '0.65rem' : '0.7rem',
        lineHeight: 1,
        userSelect: 'none',
      }}
    >
      <SolonIsotipo size={size} />
      <span
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: apilado ? 'center' : 'flex-start',
        }}
      >
        <span
          className="font-display"
          style={{
            fontWeight: 800,
            fontSize: apilado ? '1.3rem' : '0.92rem',
            letterSpacing: '0.2em',
            color: 'var(--tx)',
          }}
        >
          SOLÓN
        </span>
        <span
          className="font-display"
          style={{
            marginTop: '0.18rem',
            fontWeight: 600,
            fontSize: apilado ? '0.68rem' : '0.58rem',
            letterSpacing: '0.36em',
            color: 'var(--gold)',
          }}
        >
          CAPITAL
        </span>
      </span>
    </span>
  );
}
