import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { usePreferences } from './hooks/usePreferences';
import Routing from './routes/Routing';

function MotionConfigAdaptativo({ children }) {
  const { preferencias } = usePreferences();
  const modoReducido = preferencias?.animaciones_interfaz === false ? 'always' : 'user';

  return <MotionConfig reducedMotion={modoReducido}>{children}</MotionConfig>;
}

export default function App() {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <MotionConfigAdaptativo>
          <Routing />
        </MotionConfigAdaptativo>
      </PreferencesProvider>
    </AuthProvider>
  );
}
