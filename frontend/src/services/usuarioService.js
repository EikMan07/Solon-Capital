import { apiFetch } from './apiClient';

export async function obtenerPreferenciasUsuario() {
  return apiFetch('/usuario/preferencias');
}

export async function actualizarPreferenciasUsuario(parcial) {
  return apiFetch('/usuario/preferencias', {
    method: 'PATCH',
    body: parcial,
  });
}

export async function actualizarPerfilBasicoUsuario(nombreCompleto) {
  return apiFetch('/usuario/perfil', {
    method: 'PATCH',
    body: { nombre_completo: nombreCompleto },
  });
}

export async function subirAvatarUsuario(archivo) {
  const formData = new FormData();
  formData.append('avatar', archivo);
  return apiFetch('/usuario/avatar', {
    method: 'PUT',
    body: formData,
  });
}

export async function eliminarAvatarUsuario() {
  return apiFetch('/usuario/avatar', {
    method: 'DELETE',
  });
}

export async function marcarConsejoDiarioVisto(indice) {
  const tieneIndice =
    indice !== null &&
    indice !== undefined &&
    Number.isInteger(Number(indice));
  return apiFetch('/usuario/consejo-diario/visto', {
    method: 'POST',
    body: tieneIndice ? { indice: Number(indice) } : {},
  });
}
