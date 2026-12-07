import { apiFetch } from './apiClient';

export async function solicitarRecuperacionPassword(correo) {
  return apiFetch('/auth/olvide-password', {
    method: 'POST',
    body: { correo },
  });
}

export async function restablecerPassword({ token, nueva_password }) {
  return apiFetch('/auth/restablecer-password', {
    method: 'POST',
    body: { token, nueva_password },
  });
}
