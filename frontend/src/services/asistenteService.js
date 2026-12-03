import { apiFetch } from './apiClient';

export async function obtenerContextoAsistente() {
  return apiFetch('/asistente/contexto');
}

export async function conversarAsistente({ mensaje, historial = [] }) {
  return apiFetch('/asistente/conversar', {
    method: 'POST',
    body: {
      mensaje,
      historial,
    },
  });
}
