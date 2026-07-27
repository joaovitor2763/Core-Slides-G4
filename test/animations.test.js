"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const animations = require("../runtime/g4-animations.js");
const { reconcileHtml, nativeMotionConflicts, animationTags } = require("../scripts/reconcile-animations.js");

const documentHtml = (body, htmlAttributes = "") => `<!doctype html><html${htmlAttributes}><head><meta charset="utf-8"><title>Teste</title></head><body><div class="stage"><article class="slide">${body}</article></div></body></html>`;

test("timeline uses group-relative delays for consecutive with-previous items", () => {
  const schedule = animations.sequenceSchedule([
    { effect: "fade", duration: 500, delay: 0, trigger: "after-previous", order: 1 },
    { effect: "zoom", duration: 300, delay: 100, trigger: "with-previous", order: 2 },
    { effect: "wipe", duration: 200, delay: 200, trigger: "with-previous", order: 3 }
  ]);
  assert.deepEqual(schedule.map(({ start, end }) => ({ start, end })), [
    { start: 0, end: 500 },
    { start: 100, end: 400 },
    { start: 200, end: 400 }
  ]);
});

test("runtime supports embedded static mode and parent readiness", () => {
  const script = animations.runtimeScript();
  assert.match(script, /embeddedRenderMode/);
  assert.match(script, /g4-animation-runtime-static/);
  assert.match(script, /g4-animation-ready/);
  const css = animations.runtimeCss();
  assert.match(css, /data-g4-animation="zoom"\]\s*\{ scale: 1 !important/);
  const genericStaticRule = css.match(/runtime-static \[data-g4-animation\] \{([^}]*)\}/)?.[1] || "";
  assert.doesNotMatch(genericStaticRule, /translate|scale|clip-path/);
});

test("reconciler normalizes existing metadata without duplicating runtime", () => {
  const input = documentHtml(`<div id="a" data-g4-animation="fade-up" data-g4-animation-duration="20" data-g4-animation-order="9">A</div>
<div id="b" data-g4-animation="zoom" data-g4-animation-trigger="on-click" data-g4-animation-order="2">B</div>`);
  const first = reconcileHtml(input, { next: "02-next.html" });
  const second = reconcileHtml(first.html, { next: "02-next.html" });
  assert.equal((second.html.match(/data-g4-animation-runtime="1"/g) || []).length, 2);
  assert.match(second.html, /data-g4-slide-next="02-next\.html"/);
  assert.match(second.html, /id="b"[^>]*data-g4-animation-order="1"/);
  assert.match(second.html, /id="a"[^>]*data-g4-animation-duration="100"[^>]*data-g4-animation-order="2"/);
  assert.equal(second.html, first.html);
});

test("scanner ignores raw text and handles greater-than signs inside attributes", () => {
  const html = documentHtml(`<script>const fake = '<div data-g4-animation="zoom">';</script>
<template><div data-g4-animation="wipe">Template</div></template>
<!-- <div data-g4-animation="fade">Comment</div> -->
<div title="A > B" data-g4-animation="fade-up">Real</div>`);
  const tags = animationTags(html);
  assert.equal(tags.length, 1);
  assert.match(tags[0].tag, /title="A > B"/);
});

test("check diagnostics preserve but flag invalid or conflicting motion", () => {
  const input = documentHtml(`<div style="animation: pulse 1s infinite; translate: 2px 0" data-g4-animation="fade-up" data-g4-animation-duration="10">A</div>`);
  const result = reconcileHtml(input, {}, true);
  assert.ok(result.diagnostics.some((issue) => issue.includes("duração")));
  assert.ok(result.diagnostics.some((issue) => issue.includes("wrapper")));
  assert.deepEqual(nativeMotionConflicts('<div style="scale: .9" data-g4-animation="zoom">', { effect: "zoom" }), ["scale"]);
});
