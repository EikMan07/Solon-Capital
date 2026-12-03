import imageCompression from 'browser-image-compression';

const TIPOS_PERMITIDOS = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES_SALIDA = 1024 * 1024;
const MAX_BYTES_AVATAR = 200 * 1024;

/**
 * Valida formato y comprime la fotografia en memoria del navegador por debajo de 1 MB.
 */
export async function comprimirImagenEtiqueta(archivo) {
  if (!archivo) {
    throw new Error('Seleccione una imagen antes de continuar.');
  }

  if (!TIPOS_PERMITIDOS.has(archivo.type)) {
    throw new Error('Formato no permitido. Use unicamente archivos JPEG, PNG o WebP.');
  }

  const opciones = {
    maxSizeMB: 0.95,
    maxWidthOrHeight: 1024,
    useWebWorker: true,
    fileType: 'image/jpeg',
    initialQuality: 0.82,
  };

  let comprimido = await imageCompression(archivo, opciones);

  if (comprimido.size >= MAX_BYTES_SALIDA) {
    comprimido = await imageCompression(comprimido, {
      ...opciones,
      maxSizeMB: 0.7,
      initialQuality: 0.68,
    });
  }

  if (comprimido.size >= MAX_BYTES_SALIDA) {
    throw new Error('La imagen supera el limite maximo de 1 MB tras comprimir.');
  }

  return new File([comprimido], 'etiqueta-solon.jpg', { type: 'image/jpeg' });
}

/**
 * Comprime la foto de perfil en memoria del navegador (<= 200 KB, maximo 512 px).
 */
export async function comprimirImagenAvatar(archivo) {
  if (!archivo) {
    throw new Error('Seleccione una fotografia antes de continuar.');
  }

  if (!TIPOS_PERMITIDOS.has(archivo.type)) {
    throw new Error('Formato no permitido. Use unicamente archivos JPEG, PNG o WebP.');
  }

  const opciones = {
    maxSizeMB: 0.19,
    maxWidthOrHeight: 512,
    useWebWorker: true,
    fileType: 'image/jpeg',
    initialQuality: 0.82,
  };

  let comprimido = await imageCompression(archivo, opciones);

  if (comprimido.size > MAX_BYTES_AVATAR) {
    comprimido = await imageCompression(comprimido, {
      ...opciones,
      maxSizeMB: 0.14,
      initialQuality: 0.68,
    });
  }

  if (comprimido.size > MAX_BYTES_AVATAR) {
    throw new Error('La fotografia supera el limite permitido tras comprimir.');
  }

  return new File([comprimido], 'avatar-solon.jpg', { type: 'image/jpeg' });
}
