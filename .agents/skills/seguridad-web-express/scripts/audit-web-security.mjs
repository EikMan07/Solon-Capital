#!/usr/bin/env node
/**
 * audit-web-security.mjs
 * Escáner estático sin dependencias externas para auditoría inicial de proyectos
 * web/Express contra las recomendaciones de la skill `seguridad-web-express`.
 *
 * Uso:
 *   node audit-web-security.mjs [ruta-del-proyecto] [--json]
 */

import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const targetArg = args.find((a) => !a.startsWith("--")) || process.cwd();
const rootDir = path.resolve(targetArg);

if (!fs.existsSync(rootDir)) {
  console.error(`Error: la ruta no existe: ${rootDir}`);
  process.exit(1);
}

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  ".agents",
  ".agent",
  "dist",
  "build",
  ".next",
  "coverage",
  ".cache",
  "vendor",
]);

const CODE_EXTENSIONS = new Set([
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".mts",
  ".cts",
  ".jsx",
  ".tsx",
  ".html",
  ".htm",
  ".ejs",
  ".pug",
  ".hbs",
]);

const MAX_FILE_BYTES = 1024 * 1024; // 1 MiB

function collectFiles(dir, out = { code: [], pkgJsons: [], lockfiles: [], envFiles: [] }) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }

  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else if (entry.isFile()) {
      if (entry.name === "package.json") {
        out.pkgJsons.push(full);
      } else if (/^(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?)$/i.test(entry.name)) {
        out.lockfiles.push(full);
      } else if (/^\.env(\..+)?$/i.test(entry.name) && !/example|sample|template/i.test(entry.name)) {
        out.envFiles.push(full);
      } else if (CODE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        try {
          const stat = fs.statSync(full);
          if (stat.size <= MAX_FILE_BYTES) out.code.push(full);
        } catch {
          // omitir archivos inaccesibles
        }
      }
    }
  }
  return out;
}

function findLineNumber(content, index) {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (content.charCodeAt(i) === 10) line++;
  }
  return line;
}

function getLineSnippet(content, index) {
  const start = content.lastIndexOf("\n", index) + 1;
  let end = content.indexOf("\n", index);
  if (end === -1) end = content.length;
  return content.slice(start, end).trim().slice(0, 140);
}

// Reglas de antipatrones / alertas (hallazgos a revisar)
const RISK_RULES = [
  {
    id: "C-01",
    severity: "Crítico",
    title: "Uso de hash débil (MD5 / SHA-1) potencialmente en contraseñas o seguridad",
    regex: /createHash\(\s*["'`](md5|sha1)["'`]\s*\)/gi,
  },
  {
    id: "C-06",
    severity: "Alto",
    title: "Cifrado simétrico sin modo autenticado (AES-CBC/ECB o createCipher obsoleto)",
    regex: /\bcreateCipher\s*\(|["'`]aes-(?:128|192|256)-(?:cbc|ecb)["'`]/gi,
  },
  {
    id: "C-07",
    severity: "Crítico",
    title: "Posible secreto hardcodeado en el código fuente",
    regex: /(?:jwt_?secret|session_?secret|data_?key|api_?secret|client_?secret)\s*[:=]\s*["'`][^"'`\s]{8,}["'`]/gi,
  },
  {
    id: "J-02",
    severity: "Crítico",
    title: "Uso de algoritmo JWT 'none' o jwt.decode() en posible verificación",
    regex: /algorithms?\s*[:=]\s*\[?\s*["'`]none["'`]|\bjwt\.decode\s*\(/gi,
  },
  {
    id: "J-05",
    severity: "Crítico",
    title: "Almacenamiento de tokens/credenciales en localStorage o sessionStorage",
    regex: /\b(?:localStorage|sessionStorage)\.(?:setItem|getItem)\s*\(\s*["'`][^"'`]*(?:token|jwt|auth|session|refresh|access)[^"'`]*["'`]/gi,
  },
  {
    id: "O-01",
    severity: "Alto",
    title: "Posible uso de flujo OAuth 2.0 obsoleto (Implicit o Password/ROPC)",
    regex: /response_type\s*[:=]\s*["'`]token["'`]|grant_type\s*[:=]\s*["'`]password["'`]/gi,
  },
  {
    id: "S-01",
    severity: "Crítico",
    title: "Cookie configurada con httpOnly: false o secure: false explícito",
    regex: /\b(?:httpOnly|secure)\s*:\s*false\b/g,
  },
  {
    id: "S-03",
    severity: "Alto",
    title: "Uso explícito de MemoryStore en express-session",
    regex: /\bMemoryStore\b/g,
  },
  {
    id: "V-01",
    severity: "Crítico",
    title: "Posible Inyección SQL por concatenación o template literal en consulta",
    regex: /\b(?:query|execute)\s*\(\s*(?:`[^`]*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^`]*\$\{[^}]+\}|"[^"]*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^"]*"\s*\+|'[^']*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^']*'\s*\+)/gi,
  },
  {
    id: "V-02",
    severity: "Crítico",
    title: "Posible XSS por inserción HTML sin escapar (innerHTML / dangerouslySetInnerHTML / document.write)",
    regex: /\.innerHTML\s*=|\.outerHTML\s*=|\bdangerouslySetInnerHTML\b|\bdocument\.write\s*\(/g,
  },
  {
    id: "V-05",
    severity: "Alto",
    title: "CORS abierto con wildcard '*' o configuración permisiva",
    regex: /cors\(\s*\)|origin\s*:\s*(?:["'`]\*["'`]|true)/g,
  },
  {
    id: "V-07",
    severity: "Medio",
    title: "Posible exposición de stack trace en respuesta HTTP",
    regex: /\bres\.(?:json|send)\s*\([^)]*\berr(?:or)?\.stack\b/g,
  },
  {
    id: "V-08",
    severity: "Alto",
    title: "Posible registro de contraseñas o tokens en logs (OWASP A09:2025)",
    regex: /console\.(?:log|info|warn|error|debug)\s*\([^)]*(?:password|clave|contrasena|secret|token|authorization)/gi,
  },
  {
    id: "V-09",
    severity: "Crítico",
    title: "Posible SSRF: petición HTTP saliente con URL directa desde req.body/query/params (OWASP A01:2025)",
    regex: /\b(?:fetch|axios(?:\.(?:get|post|put|request))?|got)\s*\(\s*req\.(?:body|query|params)\b/gi,
  },
  {
    id: "V-11",
    severity: "Alto",
    title: "Ejecución dinámica de código (eval / new Function) riesgosa para integridad/inyección (OWASP A08:2025 / A05:2025)",
    regex: /\beval\s*\(|\bnew\s+Function\s*\(/g,
  },
  {
    id: "V-12",
    severity: "Medio",
    title: "Bloque catch vacío que silencia condiciones excepcionales (OWASP A10:2025)",
    regex: /\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}/g,
  },
];

// Señales positivas (controles presentes en el código)
const POSITIVE_SIGNALS = [
  { id: "C-01", label: "Argon2id", regex: /\bargon2id\b|\bfrom\s+["']argon2["']|require\(["']argon2["']\)/ },
  { id: "C-01", label: "bcrypt", regex: /\bbcrypt(?:js)?\b/ },
  { id: "C-06", label: "AES-256-GCM", regex: /aes-256-gcm/i },
  { id: "U-04", label: "req.session.regenerate", regex: /req\.session\.regenerate\s*\(/ },
  { id: "U-05", label: "express-rate-limit", regex: /express-rate-limit|\brateLimit\s*\(/ },
  { id: "U-09", label: "MFA (WebAuthn/Passkeys o TOTP)", regex: /simplewebauthn|webauthn|otplib|speakeasy|totp/i },
  { id: "S-01", label: "Cookies httpOnly/sameSite", regex: /\bhttpOnly\s*:\s*true\b/ },
  { id: "S-02", label: "trust proxy", regex: /set\(\s*["'`]trust proxy["'`]/ },
  { id: "S-04", label: "session.destroy / clearCookie", regex: /session\.destroy\s*\(|res\.clearCookie\s*\(/ },
  { id: "J-02", label: "jwt.verify con algorithms fijo", regex: /jwt\.verify\s*\([\s\S]{0,250}algorithms\s*:/ },
  { id: "J-03", label: "JWT con issuer/audience", regex: /\b(?:issuer|audience)\s*:/ },
  { id: "O-01", label: "PKCE (code_challenge/code_verifier)", regex: /code_challenge|code_verifier/ },
  { id: "V-02", label: "Content-Security-Policy", regex: /contentSecurityPolicy|Content-Security-Policy/i },
  { id: "V-03", label: "Protección CSRF (X-CSRF-Token / _csrf / csurf / csrf-csrf)", regex: /x-csrf-token|_csrf|csrf-csrf|csurf|doubleCsrf/i },
  { id: "V-04", label: "helmet()", regex: /\bhelmet\s*\(/ },
  { id: "V-05", label: "cors() configurado", regex: /\bcors\s*\(/ },
  { id: "V-06", label: "Validación Zod / Joi", regex: /\bfrom\s+["']zod["']|require\(["']zod["']\)|\bfrom\s+["']joi["']|require\(["']joi["']\)/ },
];

// Detección específica de jwt.verify sin opción algorithms en el mismo bloque
const JWT_VERIFY_REGEX = /\bjwt\.verify\s*\([^)]*\)/g;

const files = collectFiles(rootDir);
const dependencies = new Set();

for (const pkgPath of files.pkgJsons) {
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    for (const dep of Object.keys(pkg.dependencies || {})) dependencies.add(dep);
    for (const dep of Object.keys(pkg.devDependencies || {})) dependencies.add(dep);
  } catch {
    // ignorar package.json malformado
  }
}

const findings = [];
const signalsFound = new Map();

for (const filePath of files.code) {
  let content;
  try {
    content = fs.readFileSync(filePath, "utf8");
  } catch {
    continue;
  }
  const relPath = path.relative(rootDir, filePath).replaceAll("\\", "/");

  for (const rule of RISK_RULES) {
    rule.regex.lastIndex = 0;
    let match;
    while ((match = rule.regex.exec(content)) !== null) {
      let snippet = getLineSnippet(content, match.index);
      if (rule.id === "C-07") {
        snippet = snippet.replace(/(["'`])[^"'`]{4,}\1/g, '"[REDACTED]"');
      }
      findings.push({
        id: rule.id,
        severity: rule.severity,
        title: rule.title,
        file: relPath,
        line: findLineNumber(content, match.index),
        snippet,
      });
    }
  }

  // Verificar jwt.verify sin algorithms
  JWT_VERIFY_REGEX.lastIndex = 0;
  let jwtMatch;
  while ((jwtMatch = JWT_VERIFY_REGEX.exec(content)) !== null) {
    if (!/\balgorithms\s*:/.test(jwtMatch[0])) {
      findings.push({
        id: "J-02",
        severity: "Crítico",
        title: "jwt.verify() sin opción 'algorithms' fija en la llamada",
        file: relPath,
        line: findLineNumber(content, jwtMatch.index),
        snippet: getLineSnippet(content, jwtMatch.index),
      });
    }
  }

  for (const sig of POSITIVE_SIGNALS) {
    if (sig.regex.test(content)) {
      if (!signalsFound.has(sig.label)) signalsFound.set(sig.label, { id: sig.id, files: [] });
      const entry = signalsFound.get(sig.label);
      if (entry.files.length < 5) entry.files.push(relPath);
    }
  }
}

// Verificar presencia de lockfile (OWASP A03:2025 Cadena de Suministro)
if (files.pkgJsons.length > 0 && files.lockfiles.length === 0) {
  findings.push({
    id: "V-10",
    severity: "Alto",
    title: "Sin lockfile (package-lock.json / pnpm-lock.yaml / yarn.lock) para fijar cadena de suministro (OWASP A03:2025)",
    file: path.relative(rootDir, files.pkgJsons[0]).replaceAll("\\", "/"),
    line: 1,
    snippet: "(ejecutar instalación generando lockfile y versionarlo en Git)",
  });
}

// Verificar si existen archivos .env reales sin .gitignore que los excluya
const gitignorePath = path.join(rootDir, ".gitignore");
const gitignoreContent = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, "utf8") : "";
const envIgnored = /^\s*\.env\b/m.test(gitignoreContent);
if (files.envFiles.length > 0 && !envIgnored) {
  for (const envFile of files.envFiles) {
    findings.push({
      id: "C-07",
      severity: "Crítico",
      title: "Archivo .env detectado sin regla explícita en .gitignore",
      file: path.relative(rootDir, envFile).replaceAll("\\", "/"),
      line: 1,
      snippet: "(revisar que no esté rastreado por Git)",
    });
  }
}

const summary = {
  target: rootDir,
  filesScanned: files.code.length,
  packageJsonCount: files.pkgJsons.length,
  detectedStack: {
    express: dependencies.has("express"),
    sequelize: dependencies.has("sequelize"),
    prisma: dependencies.has("@prisma/client") || dependencies.has("prisma"),
    pg: dependencies.has("pg"),
    react: dependencies.has("react"),
    vue: dependencies.has("vue"),
    helmet: dependencies.has("helmet"),
    cors: dependencies.has("cors"),
    expressRateLimit: dependencies.has("express-rate-limit"),
    expressSession: dependencies.has("express-session"),
    jsonwebtoken: dependencies.has("jsonwebtoken"),
    argon2: dependencies.has("argon2"),
    bcrypt: dependencies.has("bcrypt") || dependencies.has("bcryptjs"),
    zod: dependencies.has("zod"),
    joi: dependencies.has("joi"),
  },
  positiveSignals: Object.fromEntries(signalsFound),
  findings,
};

if (asJson) {
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

console.log(`# Diagnóstico Estático de Seguridad Web`);
console.log(`- **Ruta:** ${summary.target}`);
console.log(`- **Archivos analizados:** ${summary.filesScanned} (package.json: ${summary.packageJsonCount})`);

const activeDeps = Object.entries(summary.detectedStack)
  .filter(([, v]) => v)
  .map(([k]) => k);
console.log(`- **Dependencias de seguridad/stack detectadas:** ${activeDeps.length ? activeDeps.join(", ") : "ninguna"}`);

console.log(`\n## Controles Positivos Detectados (${signalsFound.size})`);
if (signalsFound.size === 0) {
  console.log("- Ninguna señal positiva detectada automáticamente.");
} else {
  for (const [label, info] of signalsFound.entries()) {
    console.log(`- [${info.id}] **${label}** → ${info.files.join(", ")}`);
  }
}

const sevOrder = { Crítico: 0, Alto: 1, Medio: 2, Bajo: 3 };
findings.sort((a, b) => (sevOrder[a.severity] ?? 9) - (sevOrder[b.severity] ?? 9));

console.log(`\n## Alertas y Antipatrones Detectados (${findings.length})`);
if (findings.length === 0) {
  console.log("- Sin antipatrones obvios detectados por regex. Continúa con la auditoría manual contra `references/checklist-auditoria.md`.");
} else {
  for (const f of findings) {
    console.log(`- **[${f.id}] (${f.severity}) ${f.title}**`);
    console.log(`  - Ubicación: \`${f.file}:${f.line}\``);
    console.log(`  - Fragmento: \`${f.snippet}\``);
  }
}

console.log(`\n> Nota: Este diagnóstico es un punto de partida determinístico. Verifica manualmente cada control en \`references/checklist-auditoria.md\` para confirmar falsos positivos y controles arquitectónicos (NIST, tiempo constante, anti-IDOR, PKCE, rotación de refresh tokens, MFA).`);
