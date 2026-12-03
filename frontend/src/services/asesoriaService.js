import { apiFetch } from './apiClient';

export async function solicitarAcompanamientoAsesor(analisisId, versionDocumento = 'v1.0') {
  return apiFetch('/asesoria/solicitar', {
    method: 'POST',
    body: {
      analisis_id: analisisId,
      consentimiento_aceptado: true,
      version_documento: versionDocumento,
    },
  });
}
