"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");

function slide(content) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Teste</title><link rel="stylesheet" href="style.css" /></head><body><div class="stage"><article class="slide">${content}</article></div><script>console.log('fit')</script></body></html>`;
}

test("all maintained passadores contain bridge and static thumbnail URLs", () => {
  const targets = [
    "examples/index.html", "templates-short-deck/index.html", "templates-expanded-deck/index.html",
    "deck-frameworks/index.html", "templates-column/index.html"
  ];
  for (const identity of ["id-next", "id-scale", "id-club", "id-primo"]) {
    for (const collection of ["templates-short-deck", "templates-expanded-deck", "deck-frameworks"]) {
      targets.push(`${identity}/${collection}/index.html`);
    }
  }
  for (const relative of targets) {
    const html = fs.readFileSync(path.join(root, relative), "utf8");
    assert.match(html, /data-g4-presentation-bridge="1"/, relative);
    assert.match(html, /function g4ThumbnailUrl\(/, relative);
    assert.match(html, /g4-render/, relative);
  }
});

test("reconcile, inlined build and PDF preparation agree on animated state", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "g4-animations-test-"));
  const deck = path.join(temp, "deck");
  fs.mkdirSync(path.join(deck, "assets"), { recursive: true });
  fs.writeFileSync(path.join(deck, "style.css"), ".stage{width:1600px;height:900px}.slide{width:1600px;height:900px}");
  fs.writeFileSync(path.join(deck, "01-one.html"), slide('<div DATA-G4-ANIMATION = "fade-up" data-g4-animation-trigger="on-click">One</div>'));
  fs.writeFileSync(path.join(deck, "02-two.html"), slide("<div>Two</div>"));

  execFileSync(process.execPath, [path.join(root, "scripts/reconcile-animations.js"), "--deck", deck]);
  execFileSync(process.execPath, [path.join(root, "scripts/reconcile-animations.js"), "--deck", deck, "--check"]);

  const output = path.join(temp, "deck-inlined.html");
  execFileSync("python3", [path.join(root, "build-deck-inlined.py"), "--slides", deck, "--assets", path.join(deck, "assets"), "--index", path.join(root, "examples/index.html"), "--out", output, "--title", "Teste"]);
  const inlined = fs.readFileSync(output, "utf8");
  assert.match(inlined, /g4StaticSlideHtml/);
  assert.match(inlined, /frame\.setAttribute\('srcdoc', slides\[idx\]\.html\)/);
  assert.match(inlined, /g4-animation-ready/);

  const pdfHtml = path.join(temp, "01-pdf.html");
  execFileSync("python3", [path.join(root, "scripts/prepare-pdf-slide.py"), path.join(deck, "01-one.html"), pdfHtml, "--background", "light"]);
  const prepared = fs.readFileSync(pdfHtml, "utf8");
  assert.doesNotMatch(prepared, /<script\b/i);
  assert.match(prepared, /data-g4-render="static"/);
  assert.match(prepared, /opacity: 1 !important/);
});
