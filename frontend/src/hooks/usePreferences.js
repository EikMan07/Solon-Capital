import { useContext } from 'react';
import { PreferencesContext } from '../context/PreferencesContext';
import { traducir } from '../i18n';
import { PREFERENCIAS_PREDETERMINADAS } from '../constants/preferencias';
import { obtenerLocalePorIdioma } from '../utils/formatters';

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences debe utilizarse dentro de PreferencesProvider.');
  }
  return ctx;
}

export function usePreferencesOpcional() {
  const ctx = useContext(PreferencesContext);
  if (ctx) {
    return ctx;
  }
  const idioma = PREFERENCIAS_PREDETERMINADAS.idioma || 'es';
  return {
    preferencias: PREFERENCIAS_PREDETERMINADAS,
    idioma,
    locale: obtenerLocalePorIdioma(idioma),
    t: (clave) => traducir(idioma, clave),
  };
}
