#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const animations = require("../runtime/g4-animations.js");

const RUNTIME_ATTR = animations.attributes.runtime;
const ATTRIBUTE_NAMES = Object.freeze(Object.values(animations.attributes).filter((name) => name !== RUNTIME_ATTR));
const NUMBERED_SLIDE = /^\d{2,3}[-_. ].*\.html$/i;

function usage(message = "") {
  if (message) console.error(`Erro: ${message}\n`);
  console.error(`Uso:
  node scripts/reconcile-animations.js --deck <pasta> [--check]
  node scripts/reconcile-animations.js --slide <arquivo.html> [--check]

Sem --check, normaliza metadados, links anterior/próximo e runtime de forma idempotente.
Com --check, não escreve e retorna erro se encontrar contrato inválido ou conflito inline.`);
  process.exit(message ? 2 : 0);
}

function parseArgs(argv) {
  const options = { check: false, deck: "", slide: "" };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--check") options.check = true;
    else if (arg === "--deck" || arg === "--slide") {
      const value = argv[++index];
      if (!value) usage(`${arg} exige um caminho.`);
      options[arg.slice(2)] = path.resolve(value);
    } else if (arg === "--help" || arg === "-h") usage();
    else usage(`argumento desconhecido: ${arg}`);
  }
  if (!!options.deck === !!options.slide) usage("informe exatamente um de --deck ou --slide.");
  return options;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readAttribute(tag, name) {
  const expression = new RegExp(`\\s${escapeRegExp(name)}(?![\\w:-])(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\\x60]+)))?`, "i");
  const match = tag.match(expression);
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : null;
}

function removeAttribute(tag, name) {
  return tag.replace(new RegExp(`\\s${escapeRegExp(name)}(?![\\w:-])(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s"'=<>\\x60]+))?`, "ig"), "");
}

function setAttribute(tag, name, value) {
  const clean = removeAttribute(tag, name);
  const escaped = String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  return clean.replace(/\s*\/?>(\s*)$/, (ending, tail) => `${clean.endsWith("/>") ? " " : " "}${name}="${escaped}"${clean.endsWith("/>") ? "/>" : ">"}${tail}`);
}

function setHtmlAttribute(html, name, value) {
  return html.replace(/<html\b[^>]*>/i, (tag) => setAttribute(tag, name, value));
}

function removeHtmlAttribute(html, name) {
  return html.replace(/<html\b[^>]*>/i, (tag) => removeAttribute(tag, name));
}

function stripRuntime(html) {
  const attr = escapeRegExp(RUNTIME_ATTR);
  return html
    .replace(new RegExp(`[ \\t\\r\\n]*<style\\b[^>]*\\s${attr}(?:=[^>]*)?>[\\s\\S]*?<\\/style\\s*>[ \\t\\r\\n]*`, "gi"), "")
    .replace(new RegExp(`[ \\t\\r\\n]*<script\\b[^>]*\\s${attr}(?:=[^>]*)?>[\\s\\S]*?<\\/script\\s*>[ \\t\\r\\n]*`, "gi"), "");
}

function animationTags(html) {
  const tags = [];
  const rawTextElements = new Set(["script", "style", "template"]);
  let cursor = 0;
  while (cursor < html.length) {
    const start = html.indexOf("<", cursor);
    if (start < 0) break;
    if (html.startsWith("<!--", start)) {
      const end = html.indexOf("-->", start + 4);
      cursor = end < 0 ? html.length : end + 3;
      continue;
    }
    if (!/[a-zA-Z]/.test(html[start + 1] || "")) {
      cursor = start + 1;
      continue;
    }
    let end = start + 1;
    let quote = "";
    while (end < html.length) {
      const char = html[end];
      if (quote) {
        if (char === quote) quote = "";
      } else if (char === '"' || char === "'") quote = char;
      else if (char === ">") break;
      end += 1;
    }
    if (end >= html.length) break;
    const tag = html.slice(start, end + 1);
    const name = tag.match(/^<([a-zA-Z][\w:-]*)/)?.[1]?.toLowerCase() || "";
    if (readAttribute(tag, animations.attributes.effect) !== null) {
      tags.push({ tag, index: start, documentIndex: tags.length });
    }
    if (rawTextElements.has(name)) {
      const close = new RegExp(`<\\/${name}\\s*>`, "ig");
      close.lastIndex = end + 1;
      const match = close.exec(html);
      cursor = match ? close.lastIndex : html.length;
    } else cursor = end + 1;
  }
  return tags;
}

function rawConfig(tag) {
  return {
    effect: readAttribute(tag, animations.attributes.effect),
    duration: readAttribute(tag, animations.attributes.duration),
    delay: readAttribute(tag, animations.attributes.delay),
    easing: readAttribute(tag, animations.attributes.easing),
    trigger: readAttribute(tag, animations.attributes.trigger),
    order: readAttribute(tag, animations.attributes.order)
  };
}

function nativeMotionConflicts(tag, config) {
  const style = readAttribute(tag, "style") || "";
  const conflicts = [];
  if (/(^|;)\s*animation(?:-[\w-]+)?\s*:/i.test(style)) conflicts.push("animation");
  if (["fade-up", "fade-down", "fade-left", "fade-right"].includes(config.effect)
      && /(^|;)\s*translate\s*:/i.test(style)) conflicts.push("translate");
  if (config.effect === "zoom" && /(^|;)\s*scale\s*:/i.test(style)) conflicts.push("scale");
  if (config.effect === "wipe" && /(^|;)\s*clip-path\s*:/i.test(style)) conflicts.push("clip-path");
  return conflicts;
}

function validateRaw(raw, normalized) {
  const issues = [];
  if (!Object.hasOwn(animations.PRESETS, raw.effect || "")) issues.push(`efeito inválido '${raw.effect || ""}'`);
  if (raw.duration !== null && Number(raw.duration) !== normalized.duration) issues.push(`duração fora do contrato '${raw.duration}'`);
  if (raw.delay !== null && Number(raw.delay) !== normalized.delay) issues.push(`delay fora do contrato '${raw.delay}'`);
  if (raw.easing !== null && raw.easing !== normalized.easing) issues.push(`easing inválido '${raw.easing}'`);
  if (raw.trigger !== null && raw.trigger !== normalized.trigger) issues.push(`trigger inválido '${raw.trigger}'`);
  return issues;
}

function normalizeTag(tag, config) {
  let output = tag;
  const values = {
    [animations.attributes.effect]: config.effect,
    [animations.attributes.duration]: config.duration,
    [animations.attributes.delay]: config.delay,
    [animations.attributes.easing]: config.easing,
    [animations.attributes.trigger]: config.trigger,
    [animations.attributes.order]: config.order
  };
  for (const [name, value] of Object.entries(values)) output = setAttribute(output, name, value);
  return output;
}

function injectRuntime(html) {
  const block = `<style ${RUNTIME_ATTR}="1">${animations.runtimeCss()}</style>\n<script ${RUNTIME_ATTR}="1">${animations.runtimeScript()}</script>`;
  if (!/<\/head\s*>/i.test(html)) throw new Error("documento sem </head> para receber o runtime");
  return html.replace(/[ \t\r\n]*<\/head\s*>/i, `\n${block}\n</head>`);
}

function reconcileHtml(input, navigation = null) {
  let html = stripRuntime(input);
  const candidates = animationTags(html).map((item) => {
    const raw = rawConfig(item.tag);
    const config = animations.normalizeConfig(raw);
    return { ...item, raw, config, issues: validateRaw(raw, config) };
  });
  candidates.sort((left, right) => {
    const leftOrder = left.config.order || left.documentIndex + 1;
    const rightOrder = right.config.order || right.documentIndex + 1;
    return leftOrder - rightOrder || left.documentIndex - right.documentIndex;
  });

  const diagnostics = [];
  const seenOrders = new Set();
  for (const candidate of candidates) {
    if (candidate.config.order && seenOrders.has(candidate.config.order)) candidate.issues.push(`ordem duplicada '${candidate.config.order}'`);
    seenOrders.add(candidate.config.order);
    const conflicts = nativeMotionConflicts(candidate.tag, candidate.config);
    if (conflicts.length) candidate.issues.push(`movimento inline existente (${conflicts.join(", ")}); use wrapper dedicado`);
    diagnostics.push(...candidate.issues);
  }

  const replacements = candidates.map((candidate, sortedIndex) => ({
    index: candidate.index,
    oldTag: candidate.tag,
    newTag: normalizeTag(candidate.tag, { ...candidate.config, order: sortedIndex + 1 })
  })).sort((left, right) => right.index - left.index);
  for (const replacement of replacements) {
    html = html.slice(0, replacement.index) + replacement.newTag + html.slice(replacement.index + replacement.oldTag.length);
  }

  if (navigation) {
    if (navigation.next) html = setHtmlAttribute(html, "data-g4-slide-next", navigation.next);
    else html = removeHtmlAttribute(html, "data-g4-slide-next");
    if (navigation.previous) html = setHtmlAttribute(html, "data-g4-slide-previous", navigation.previous);
    else html = removeHtmlAttribute(html, "data-g4-slide-previous");
  }

  const htmlTag = html.match(/<html\b[^>]*>/i)?.[0] || "";
  const hasNavigation = readAttribute(htmlTag, "data-g4-slide-next") !== null
    || readAttribute(htmlTag, "data-g4-slide-previous") !== null;
  const needsRuntime = candidates.length > 0 || hasNavigation;
  if (needsRuntime) html = injectRuntime(html);
  return { html, count: candidates.length, diagnostics };
}

function deckFiles(directory) {
  if (!fs.existsSync(directory) || !fs.statSync(directory).isDirectory()) throw new Error(`pasta não encontrada: ${directory}`);
  return fs.readdirSync(directory).filter((name) => NUMBERED_SLIDE.test(name)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

function processFile(file, navigation, options) {
  const input = fs.readFileSync(file, "utf8");
  const result = reconcileHtml(input, navigation);
  const relative = options.deck ? path.relative(options.deck, file) : file;
  if (options.check && result.html !== input) {
    result.diagnostics.push("arquivo não está no estado canônico; rode o reconciliador sem --check");
  }
  result.diagnostics.forEach((diagnostic) => console.error(`ERRO ${relative}: ${diagnostic}`));
  if (!options.check && result.html !== input) fs.writeFileSync(file, result.html, "utf8");
  console.log(`${options.check ? "CHECK" : "OK"} ${relative}: ${result.count} animação(ões)`);
  return result.diagnostics.length;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  let failures = 0;
  if (options.slide) {
    if (!fs.existsSync(options.slide)) throw new Error(`arquivo não encontrado: ${options.slide}`);
    failures += processFile(options.slide, null, options);
  } else {
    const files = deckFiles(options.deck);
    files.forEach((name, index) => {
      failures += processFile(path.join(options.deck, name), {
        previous: files[index - 1] || "",
        next: files[index + 1] || ""
      }, options);
    });
  }
  if (failures) process.exitCode = 1;
}

if (require.main === module) {
  try { main(); }
  catch (error) { console.error(`Erro: ${error.message}`); process.exitCode = 1; }
}

module.exports = { reconcileHtml, nativeMotionConflicts, animationTags };
