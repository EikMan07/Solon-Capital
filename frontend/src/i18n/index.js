import es from './es';
import en from './en';
import ja from './ja';
import pt from './pt';
import de from './de';

export const IDIOMAS_DISPONIBLES = [
  { codigo: 'es', etiquetaNativa: 'Español', etiquetaCorto: 'ES' },
  { codigo: 'en', etiquetaNativa: 'English', etiquetaCorto: 'EN' },
  { codigo: 'ja', etiquetaNativa: '日本語', etiquetaCorto: 'JA' },
  { codigo: 'pt', etiquetaNativa: 'Português', etiquetaCorto: 'PT' },
  { codigo: 'de', etiquetaNativa: 'Deutsch', etiquetaCorto: 'DE' },
];

const DICCIONARIOS = {
  es,
  en,
  ja,
  pt,
  de,
};

export function traducir(idioma, clave) {
  const mapa = DICCIONARIOS[idioma] || DICCIONARIOS.es;
  if (Object.prototype.hasOwnProperty.call(mapa, clave)) {
    return mapa[clave];
  }
  if (Object.prototype.hasOwnProperty.call(DICCIONARIOS.es, clave)) {
    return DICCIONARIOS.es[clave];
  }
  return clave;
}
