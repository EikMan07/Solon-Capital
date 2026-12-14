import { apiFetch } from './apiClient';

export async function obtenerPerfil() {
  return apiFetch('/perfil');
}

export async function actualizarPerfil(body) {
  return apiFetch('/perfil', {
    method: 'PUT',
    body,
  });
}

export async function listarDeudas() {
  return apiFetch('/deudas');
}

export async function crearDeuda(body) {
  return apiFetch('/deudas', {
    method: 'POST',
    body,
  });
}

export async function actualizarDeuda(deudaId, body) {
  return apiFetch(`/deudas/${deudaId}`, {
    method: 'PATCH',
    body,
  });
}

export async function registrarPagoDeuda(deudaId, body) {
  return apiFetch(`/deudas/${deudaId}/registrar-pago`, {
    method: 'POST',
    body,
  });
}

export async function eliminarDeuda(deudaId) {
  return apiFetch(`/deudas/${deudaId}`, {
    method: 'DELETE',
  });
}

export async function eliminarCuentaDefinitiva(credencial) {
  const body = typeof credencial === 'string' ? { password: credencial } : credencial;
  return apiFetch('/cuenta', {
    method: 'DELETE',
    body,
  });
}
