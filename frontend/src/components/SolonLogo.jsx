import { usePreferencesOpcional } from '../hooks/usePreferences';

export function SolonIsotipo({ size = 40 }) {
  const { t } = usePreferencesOpcional();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      role="img"
      aria-label={t('marca.emblemaAria')}
      style={{ flexShrink: 0, display: 'block' }}
    >
      <circle cx="40" cy="40" r="37.5" fill="#0F2942" stroke="#E0B354" strokeWidth="1.8" />
      <circle cx="40" cy="40" r="33.2" stroke="#E0B354" strokeWidth="0.95" strokeOpacity="0.85" />
      <g stroke="#38BDF8" strokeWidth="2.1" strokeLinecap="round">
        <line x1="40" y1="2.2" x2="40" y2="6.6" />
        <line x1="77.8" y1="40" x2="73.4" y2="40" />
        <line x1="40" y1="77.8" x2="40" y2="73.4" />
        <line x1="2.2" y1="40" x2="6.6" y2="40" />
      </g>

      <path
        d="M19.5 26L40 14.5L60.5 26"
        stroke="#F4F6F9"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="miter"
      />
      <line x1="21" y1="26.8" x2="59" y2="26.8" stroke="#F4F6F9" strokeWidth="1.9" strokeLinecap="round" />
      <polygon points="40,18 43.2,21.2 40,24.4 36.8,21.2" fill="#E0B354" />

      <line x1="24" y1="31" x2="56" y2="31" stroke="#E0B354" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M30 31H23.8C20.2 31 18.7 33.4 19.3 36.1C19.9 38.6 22.4 39.9 25.1 39.1C27.1 38.5 28.2 36.7 27.6 34.9C27.1 33.6 25.6 33 24.2 33.7C23.4 34.2 23.2 35.3 23.9 36"
        stroke="#E0B354"
        strokeWidth="1.95"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M50 31H56.2C59.8 31 61.3 33.4 60.7 36.1C60.1 38.6 57.6 39.9 54.9 39.1C52.9 38.5 51.8 36.7 52.4 34.9C52.9 33.6 54.4 33 55.8 33.7C56.6 34.2 56.8 35.3 56.1 36"
        stroke="#E0B354"
        strokeWidth="1.95"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24.6" cy="35.4" r="1.25" fill="#38BDF8" />
      <circle cx="55.4" cy="35.4" r="1.25" fill="#38BDF8" />

      <rect x="29.6" y="41.4" width="4.8" height="14.4" rx="0.7" fill="#F4F6F9" />
      <line x1="32" y1="43" x2="32" y2="54.2" stroke="#E0B354" strokeWidth="0.8" strokeOpacity="0.75" />
      <rect x="37.6" y="38.2" width="4.8" height="17.6" rx="0.7" fill="#F4F6F9" />
      <line x1="40" y1="39.8" x2="40" y2="54.2" stroke="#E0B354" strokeWidth="0.8" strokeOpacity="0.75" />
      <rect x="45.6" y="35" width="4.8" height="20.8" rx="0.7" fill="#38BDF8" />
      <line x1="48" y1="36.8" x2="48" y2="54.2" stroke="#F4F6F9" strokeWidth="0.8" strokeOpacity="0.6" />

      <rect x="24.5" y="57.2" width="31" height="2.9" rx="0.6" fill="#F4F6F9" />
      <rect x="21" y="61" width="38" height="3" rx="0.6" fill="#F4F6F9" />
      <path
        d="M29.2 68H32.6V66.1H35.9V68H39.2V66.1H42.5V68H45.8V66.1H49.1V68H51.4"
        stroke="#E0B354"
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
            fontSize: apilado ? '1.3rem' : '0.94rem',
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
