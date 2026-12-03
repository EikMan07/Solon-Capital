import { apiFetch } from './apiClient';

export async function listarAnalisisCuenta() {
  return apiFetch('/analisis');
}

export async function obtenerAnalisisPorIdCuenta(analisisId) {
  return apiFetch(`/analisis/${analisisId}`);
}

export async function actualizarAnalisisCuenta(analisisId, payload) {
  return apiFetch(`/analisis/${analisisId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function eliminarAnalisisCuenta(analisisId) {
  return apiFetch(`/analisis/${analisisId}`, {
    method: 'DELETE',
  });
}
