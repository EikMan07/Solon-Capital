export const NIVELES_BOVEDA = Object.freeze([
  'saludable',
  'atencion',
  'riesgo_alto',
  'critico',
]);

function congelarPaletaTema(mapa) {
  const resultado = {};
  for (const nivel of Object.keys(mapa)) {
    const entrada = mapa[nivel];
    const congelada = {};
    for (const clave of Object.keys(entrada)) {
      congelada[clave] = Array.isArray(entrada[clave])
        ? Object.freeze([...entrada[clave]])
        : entrada[clave];
    }
    resultado[nivel] = Object.freeze(congelada);
  }
  return Object.freeze(resultado);
}

export const PALETAS_BOVEDA = Object.freeze({
  dark: congelarPaletaTema({
    saludable: {
      fondoCentro: [8, 22, 46],
      fondoBorde: [4, 9, 20],
      nebulosaPrimaria: [14, 54, 118],
      nebulosaSecundaria: [22, 82, 162],
      anilloPrimario: [56, 189, 248],
      anilloSecundario: [28, 112, 198],
      acentoArco: [232, 193, 106],
      columnaLuz: [30, 102, 188],
      particula: [125, 211, 252],
      particulaAcento: [232, 193, 106],
      nodoCentro: [248, 250, 252],
      pulso: [56, 189, 248],
      nebulosaFactor: 0.78,
    },
    atencion: {
      fondoCentro: [35, 25, 6],
      fondoBorde: [18, 14, 5],
      nebulosaPrimaria: [115, 78, 12],
      nebulosaSecundaria: [165, 112, 18],
      anilloPrimario: [245, 183, 59],
      anilloSecundario: [180, 122, 24],
      acentoArco: [56, 189, 248],
      columnaLuz: [186, 132, 28],
      particula: [253, 224, 138],
      particulaAcento: [125, 211, 252],
      nodoCentro: [240, 249, 255],
      pulso: [245, 183, 59],
      nebulosaFactor: 0.84,
    },
    riesgo_alto: {
      fondoCentro: [41, 18, 7],
      fondoBorde: [21, 10, 5],
      nebulosaPrimaria: [130, 50, 12],
      nebulosaSecundaria: [182, 72, 16],
      anilloPrimario: [251, 146, 60],
      anilloSecundario: [194, 78, 22],
      acentoArco: [253, 230, 138],
      columnaLuz: [204, 88, 24],
      particula: [253, 186, 116],
      particulaAcento: [186, 230, 253],
      nodoCentro: [248, 250, 252],
      pulso: [249, 115, 22],
      nebulosaFactor: 0.85,
    },
    critico: {
      fondoCentro: [43, 8, 19],
      fondoBorde: [22, 5, 10],
      nebulosaPrimaria: [126, 16, 46],
      nebulosaSecundaria: [176, 24, 64],
      anilloPrimario: [251, 113, 133],
      anilloSecundario: [186, 30, 68],
      acentoArco: [242, 201, 107],
      columnaLuz: [196, 36, 76],
      particula: [253, 164, 175],
      particulaAcento: [242, 201, 107],
      nodoCentro: [255, 241, 242],
      pulso: [244, 63, 94],
      nebulosaFactor: 0.86,
    },
  }),
  light: congelarPaletaTema({
    saludable: {
      fondoCentro: [242, 246, 252],
      fondoBorde: [230, 238, 249],
      nebulosaPrimaria: [2, 132, 199],
      nebulosaSecundaria: [27, 94, 138],
      anilloPrimario: [22, 91, 138],
      anilloSecundario: [15, 41, 66],
      acentoArco: [182, 139, 46],
      columnaLuz: [27, 94, 138],
      particula: [2, 132, 199],
      particulaAcento: [182, 139, 46],
      nodoCentro: [255, 255, 255],
      pulso: [2, 132, 199],
      nebulosaFactor: 0.9,
    },
    atencion: {
      fondoCentro: [251, 248, 240],
      fondoBorde: [246, 239, 222],
      nebulosaPrimaria: [217, 119, 6],
      nebulosaSecundaria: [180, 83, 9],
      anilloPrimario: [180, 83, 9],
      anilloSecundario: [146, 64, 14],
      acentoArco: [14, 116, 176],
      columnaLuz: [180, 83, 9],
      particula: [217, 119, 6],
      particulaAcento: [14, 116, 176],
      nodoCentro: [255, 255, 255],
      pulso: [217, 119, 6],
      nebulosaFactor: 0.92,
    },
    riesgo_alto: {
      fondoCentro: [252, 244, 238],
      fondoBorde: [248, 232, 220],
      nebulosaPrimaria: [194, 65, 12],
      nebulosaSecundaria: [234, 88, 12],
      anilloPrimario: [194, 65, 12],
      anilloSecundario: [154, 52, 18],
      acentoArco: [29, 78, 137],
      columnaLuz: [194, 65, 12],
      particula: [234, 88, 12],
      particulaAcento: [29, 78, 137],
      nodoCentro: [255, 255, 255],
      pulso: [194, 65, 12],
      nebulosaFactor: 0.92,
    },
    critico: {
      fondoCentro: [253, 241, 244],
      fondoBorde: [250, 226, 232],
      nebulosaPrimaria: [190, 18, 60],
      nebulosaSecundaria: [225, 29, 72],
      anilloPrimario: [190, 18, 60],
      anilloSecundario: [159, 18, 57],
      acentoArco: [176, 125, 24],
      columnaLuz: [190, 18, 60],
      particula: [225, 29, 72],
      particulaAcento: [176, 125, 24],
      nodoCentro: [255, 255, 255],
      pulso: [190, 18, 60],
      nebulosaFactor: 0.94,
    },
  }),
});

const MAPEO_CONTEXTO_A_NIVEL = Object.freeze({
  // Critico
  deudor_critico: 'critico',
  asesor_urgente: 'critico',
  // Riesgo alto
  deudor_riesgo_alto: 'riesgo_alto',
  admin_bccr_desactualizado: 'riesgo_alto',
  auditor_incidencias_ia: 'riesgo_alto',
  // Atencion
  deudor_atencion: 'atencion',
  deudor_cambiario: 'atencion',
  deudor_sin_perfil: 'atencion',
  asesor_pendientes: 'atencion',
  admin_alerta_cambiaria: 'atencion',
  auditor_bajas_recientes: 'atencion',
  // Saludable
  deudor_saludable: 'saludable',
  deudor_sin_deudas: 'saludable',
  asesor_al_dia: 'saludable',
  admin_operacion_estable: 'saludable',
  auditor_cumplimiento_estable: 'saludable',
});

const ALIAS_NIVEL = Object.freeze({
  saludable: 'saludable',
  default: 'saludable',
  bajo: 'saludable',
  estable: 'saludable',
  egeo: 'saludable',
  atencion: 'atencion',
  precaucion: 'atencion',
  moderado: 'atencion',
  oro: 'atencion',
  ambar: 'atencion',
  riesgo_alto: 'riesgo_alto',
  alto: 'riesgo_alto',
  terracota: 'riesgo_alto',
  critico: 'critico',
  sobreendeudamiento_critico: 'critico',
  extremo: 'critico',
  carmesi: 'critico',
});

export function calcularGeometriaBoveda(width, height, navbarOffset = 76) {
  const anchoSeguro =
    width !== null && width !== undefined && Number.isFinite(Number(width)) && Number(width) > 0
      ? Number(width)
      : 320;
  const altoSeguro =
    height !== null && height !== undefined && Number.isFinite(Number(height)) && Number(height) > 0
      ? Number(height)
      : 480;
  const navSeguro =
    navbarOffset !== null &&
    navbarOffset !== undefined &&
    Number.isFinite(Number(navbarOffset)) &&
    Number(navbarOffset) >= 0
      ? Number(navbarOffset)
      : 76;

  const espacioVertical = Math.max(0, altoSeguro - navSeguro);
  const altoUtil = Math.max(260, altoSeguro - navSeguro - 24);
  const margenSeguro = Math.max(24, Math.min(anchoSeguro, altoUtil) * 0.06);
  const radioNominal =
    Math.min(altoUtil / 2 - margenSeguro, anchoSeguro / 2 - margenSeguro) * 0.94;

  const limiteVertical = espacioVertical > 16 ? espacioVertical / 2 - 12 : altoSeguro / 2 - 12;
  const limiteHorizontal = anchoSeguro / 2 - 12;
  const radioExterior = Number(
    Math.max(24, Math.min(radioNominal, limiteVertical, limiteHorizontal)).toFixed(2)
  );

  const cx = Number((anchoSeguro / 2).toFixed(2));
  const cyBase =
    espacioVertical > 16 ? navSeguro + espacioVertical / 2 : altoSeguro / 2;
  const cy = Number(cyBase.toFixed(2));

  return {
    cx,
    cy,
    radioExterior,
    r2: Number((radioExterior * 0.8).toFixed(2)),
    r3: Number((radioExterior * 0.6).toFixed(2)),
    r4: Number((radioExterior * 0.4).toFixed(2)),
  };
}

export function mapearDtiANivelBoveda(dtiPorcentaje, excedente = null) {
  if (
    excedente !== null &&
    excedente !== undefined &&
    excedente !== '' &&
    Number.isFinite(Number(excedente)) &&
    Number(excedente) < 0
  ) {
    return 'critico';
  }

  if (
    dtiPorcentaje === null ||
    dtiPorcentaje === undefined ||
    dtiPorcentaje === '' ||
    !Number.isFinite(Number(dtiPorcentaje))
  ) {
    return 'saludable';
  }

  const dti = Number(dtiPorcentaje);
  if (dti >= 50) return 'critico';
  if (dti >= 35) return 'riesgo_alto';
  if (dti >= 25) return 'atencion';
  return 'saludable';
}

export function mapearContextoANivelBoveda(estadoContexto) {
  if (typeof estadoContexto !== 'string') {
    return 'saludable';
  }
  const clave = estadoContexto.trim().toLowerCase();
  return MAPEO_CONTEXTO_A_NIVEL[clave] || 'saludable';
}

export function normalizarNivelBoveda(valor) {
  if (typeof valor !== 'string') {
    return 'saludable';
  }
  const clave = valor.trim().toLowerCase();
  return ALIAS_NIVEL[clave] || 'saludable';
}

export function emitirEstadoBoveda(detalle) {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(
    new CustomEvent('solon:vault-state', {
      detail: detalle && typeof detalle === 'object' ? detalle : {},
    })
  );
}
