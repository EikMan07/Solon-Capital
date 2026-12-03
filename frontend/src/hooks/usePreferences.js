import { useContext } from 'react';
import { PreferencesContext } from '../context/PreferencesContext';

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences debe utilizarse dentro de PreferencesProvider.');
  }
  return ctx;
}
