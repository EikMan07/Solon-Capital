#!/usr/bin/env node
/**
 * sdd-cli.mjs
 * Utilidad sin dependencias externas para inicializar y verificar paquetes de
 * Spec-Driven Development (`spec.md`, `design.md`, `tasks.md`, `evidence.md`).
 *
 * Uso:
 *   node sdd-cli.mjs init <ruta-feature> ["Título de la feature"] [--force]
 *   node sdd-cli.mjs verify <ruta-feature> [--json]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(__dirname, "..", "assets", "templates");

const args = process.argv.slice(2);
const command = args[0];

function usage() {
  console.log(
    [
      "Uso:",
      '  node sdd-cli.mjs init <ruta-feature> ["Título de la feature"] [--force]',
      "  node sdd-cli.mjs verify <ruta-feature> [--json]",
    ].join("\n")
  );
}

if (!command || command === "--help" || command === "-h") {
  usage();
  process.exit(0);
}

if (command === "init") {
  const force = args.includes("--force");
  const positional = args.slice(1).filter((a) => !a.startsWith("--"));
  const targetDirArg = positional[0];
  if (!targetDirArg) {
    console.error("Error: debes indicar <ruta-feature>.");
    usage();
    process.exit(1);
  }

  const targetDir = path.resolve(targetDirArg);
  const title = positional[1] || path.basename(targetDir).replace(/[-_]+/g, " ");
  const dateStr = new Date().toISOString().slice(0, 10);

  fs.mkdirSync(targetDir, { recursive: true });

  const mappings = [
    ["spec.template.md", "spec.md"],
    ["design.template.md", "design.md"],
    ["tasks.template.md", "tasks.md"],
    ["evidence.template.md", "evidence.md"],
  ];

  const created = [];
  const skipped = [];

  for (const [tplName, outName] of mappings) {
    const outPath = path.join(targetDir, outName);
    if (fs.existsSync(outPath) && !force) {
      skipped.push(outName);
      continue;
    }
    const raw = fs.readFileSync(path.join(TEMPLATES_DIR, tplName), "utf8");
    const rendered = raw
      .replaceAll("{{FEATURE_TITLE}}", title)
      .replaceAll("{{DATE}}", dateStr);
    fs.writeFileSync(outPath, rendered, "utf8");
    created.push(outName);
  }

  console.log(`Paquete SDD inicializado en: ${targetDir}`);
  if (created.length) console.log(`  Creados: ${created.join(", ")}`);
  if (skipped.length) console.log(`  Omitidos (ya existían, usa --force para sobrescribir): ${skipped.join(", ")}`);
  process.exit(0);
}

if (command === "verify") {
  const asJson = args.includes("--json");
  const targetDirArg = args.slice(1).find((a) => !a.startsWith("--"));
  if (!targetDirArg) {
    console.error("Error: debes indicar <ruta-feature>.");
    usage();
    process.exit(1);
  }

  const targetDir = path.resolve(targetDirArg);
  if (!fs.existsSync(targetDir)) {
    console.error(`Error: la ruta no existe: ${targetDir}`);
    process.exit(1);
  }

  const readIfExists = (names) => {
    for (const n of names) {
      const full = path.join(targetDir, n);
      if (fs.existsSync(full)) return { name: n, content: fs.readFileSync(full, "utf8") };
    }
    return null;
  };

  const countPlaceholders = (text) => {
    const stripped = text.replace(/<!--[\s\S]*?-->/g, "");
    const matches = stripped.match(/<[^>\n]{3,60}>|\bTODO\b/g) || [];
    return matches.length;
  };

  const countCheckboxes = (text) => {
    const checked = (text.match(/^\s*-\s*\[x\]/gim) || []).length;
    const unchecked = (text.match(/^\s*-\s*\[\s\]/gm) || []).length;
    return { checked, unchecked, total: checked + unchecked };
  };

  const spec = readIfExists(["spec.md", "SPEC.md"]);
  const design = readIfExists(["design.md", "DESIGN.md"]);
  const tasks = readIfExists(["tasks.md", "TASKS.md"]);
  const evidence = readIfExists(["evidence.md", "EVIDENCE.md"]);

  const checks = [];
  const addCheck = (id, label, passed, detail) => checks.push({ id, label, passed, detail });

  // 1. Existencia de cadena de 4 artefactos
  addCheck("ART-SPEC", "Existe spec.md", Boolean(spec), spec ? spec.name : "Falta spec.md");
  addCheck("ART-DESIGN", "Existe design.md / DESIGN.md", Boolean(design), design ? design.name : "Falta design.md");
  addCheck("ART-TASKS", "Existe tasks.md", Boolean(tasks), tasks ? tasks.name : "Falta tasks.md");
  addCheck("ART-EVIDENCE", "Existe evidence.md", Boolean(evidence), evidence ? evidence.name : "Falta evidence.md");

  // 2. Contenido de spec.md
  if (spec) {
    const reqs = new Set(spec.content.match(/\bREQ-\d+\b/g) || []);
    const examples = new Set(spec.content.match(/\bEX-\d+\b/g) || []);
    const hasOutOfScope = /fuera de alcance|out of scope/i.test(spec.content);
    const ac = countCheckboxes(spec.content);
    const ph = countPlaceholders(spec.content);

    addCheck("SPEC-REQ", "spec.md define requisitos verificables (REQ-XX)", reqs.size > 0, `${reqs.size} requisito(s)`);
    addCheck("SPEC-EX", "spec.md incluye Worked Examples (EX-XX)", examples.size >= 2, `${examples.size} ejemplo(s) (mínimo recomendado: 2)`);
    addCheck("SPEC-SCOPE", "spec.md delimita explícitamente fuera de alcance", hasOutOfScope, hasOutOfScope ? "Sección presente" : "Agregar sección 'Fuera de alcance'");
    addCheck("SPEC-AC", "spec.md define criterios de aceptación", ac.total > 0, `${ac.checked}/${ac.total} cumplidos`);
    addCheck("SPEC-CLEAN", "spec.md sin placeholders pendientes", ph === 0, ph === 0 ? "Limpio" : `${ph} placeholder(s) sin completar`);
  }

  // 3. Contenido de design.md
  if (design) {
    const ph = countPlaceholders(design.content);
    addCheck("DES-CLEAN", "design.md sin placeholders pendientes", ph === 0, ph === 0 ? "Limpio" : `${ph} placeholder(s) sin completar`);
  }

  // 4. Contenido de tasks.md
  if (tasks) {
    const cb = countCheckboxes(tasks.content);
    const hasReqLink = /\bREQ-\d+\b/.test(tasks.content);
    const ph = countPlaceholders(tasks.content);
    addCheck("TSK-LIST", "tasks.md descompone tareas ejecutables", cb.total > 0, `${cb.checked}/${cb.total} completadas`);
    addCheck("TSK-TRACE", "tasks.md enlaza tareas a requisitos (REQ-XX)", hasReqLink, hasReqLink ? "Trazabilidad presente" : "Vincular tareas con REQ-XX");
    addCheck("TSK-DONE", "Todas las tareas en tasks.md están completadas", cb.total > 0 && cb.unchecked === 0, `${cb.unchecked} pendiente(s)`);
    addCheck("TSK-CLEAN", "tasks.md sin placeholders pendientes", ph === 0, ph === 0 ? "Limpio" : `${ph} placeholder(s) sin completar`);
  }

  // 5. Contenido de evidence.md
  if (evidence) {
    const cb = countCheckboxes(evidence.content);
    const hasPendingRow = /\|\s*Pendiente\s*\|/i.test(evidence.content);
    const ph = countPlaceholders(evidence.content);
    addCheck("EVD-MATRIX", "evidence.md sin filas marcadas como Pendiente", !hasPendingRow, hasPendingRow ? "Hay filas Pendiente en la matriz" : "Matriz verificada");
    addCheck("EVD-DONE", "Checklist de convergencia en evidence.md completo", cb.total > 0 && cb.unchecked === 0, `${cb.checked}/${cb.total} marcados`);
    addCheck("EVD-CLEAN", "evidence.md sin placeholders pendientes", ph === 0, ph === 0 ? "Limpio" : `${ph} placeholder(s) sin completar`);
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const allPassed = passedCount === checks.length;
  const report = {
    target: targetDir,
    status: allPassed ? "PASS" : "INCOMPLETE",
    passed: passedCount,
    total: checks.length,
    checks,
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`# Verificación SDD — ${path.basename(targetDir)}`);
    console.log(`- **Estado:** ${report.status} (${report.passed}/${report.total} controles)\n`);
    for (const c of checks) {
      console.log(`- [${c.passed ? "x" : " "}] **${c.id}** ${c.label} — ${c.detail}`);
    }
  }

  process.exit(allPassed ? 0 : 2);
}

console.error(`Comando desconocido: ${command}`);
usage();
process.exit(1);
