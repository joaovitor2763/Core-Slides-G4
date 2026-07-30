#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const bridgeSource = fs.readFileSync(path.join(root, "runtime", "g4-presentation-bridge.js"), "utf8");
const bridgeBlock = `<script data-g4-presentation-bridge="1">\n${bridgeSource}\n</script>`;
const targets = [
  "examples/index.html",
  "templates-short-deck/index.html",
  "templates-expanded-deck/index.html",
  "deck-frameworks/index.html",
  "templates-column/index.html"
];
for (const identity of ["id-next", "id-scale", "id-club", "id-primo"]) {
  for (const collection of ["templates-short-deck", "templates-expanded-deck", "deck-frameworks"]) {
    targets.push(`${identity}/${collection}/index.html`);
  }
}

function patch(file) {
  let html = fs.readFileSync(file, "utf8");
  html = html.replace(/\s*<script\b[^>]*data-g4-presentation-bridge=["']1["'][^>]*>[\s\S]*?<\/script\s*>\s*/gi, "\n");
  html = html.replace(/<\/head\s*>/i, `${bridgeBlock}\n</head>`);
  if (!html.includes("function g4ThumbnailUrl(")) {
    const helper = `  function g4ThumbnailUrl(file){\n    const url = new URL(file, location.href);\n    url.searchParams.set('g4-render', 'thumbnail');\n    return url.href;\n  }\n\n`;
    if (html.includes("  const grid = document.getElementById('grid');")) {
      html = html.replace("  const grid = document.getElementById('grid');", `${helper}  const grid = document.getElementById('grid');`);
    } else {
      throw new Error(`${path.relative(root, file)}: marcador do grid não encontrado`);
    }
  }
  html = html.replace(/ifr\.src = s\.file;/g, "ifr.src = g4ThumbnailUrl(s.file);");
  html = html.replace(/presenterCurrentFrame\.src = slides\[idx\]\.file;/g, "presenterCurrentFrame.src = g4ThumbnailUrl(slides[idx].file);");
  html = html.replace(/presenterNextFrame\.src = slides\[next\]\.file;/g, "presenterNextFrame.src = g4ThumbnailUrl(slides[next].file);");
  fs.writeFileSync(file, html, "utf8");
  console.log(`OK ${path.relative(root, file)}`);
}

for (const relative of targets) {
  const file = path.join(root, relative);
  if (!fs.existsSync(file)) throw new Error(`passador ausente: ${relative}`);
  patch(file);
}
