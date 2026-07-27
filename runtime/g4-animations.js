(function initG4Animations(global) {
  "use strict";

  const RUNTIME_STYLE_ATTRIBUTE = "data-g4-animation-runtime";
  const RUNTIME_ROOT_CLASS = "g4-animation-runtime-active";
  const EFFECT_ATTRIBUTE = "data-g4-animation";
  const DURATION_ATTRIBUTE = "data-g4-animation-duration";
  const DELAY_ATTRIBUTE = "data-g4-animation-delay";
  const EASING_ATTRIBUTE = "data-g4-animation-easing";
  const TRIGGER_ATTRIBUTE = "data-g4-animation-trigger";
  const ORDER_ATTRIBUTE = "data-g4-animation-order";
  const DEFAULTS = Object.freeze({
    effect: "none",
    duration: 600,
    delay: 0,
    easing: "ease-out",
    trigger: "after-previous",
    order: 0
  });
  const PRESETS = Object.freeze({
    none: Object.freeze({ label: "Sem animação", shortLabel: "Nenhuma" }),
    fade: Object.freeze({ label: "Surgir", shortLabel: "Surgir" }),
    "fade-up": Object.freeze({ label: "Surgir de baixo", shortLabel: "De baixo" }),
    "fade-down": Object.freeze({ label: "Surgir de cima", shortLabel: "De cima" }),
    "fade-left": Object.freeze({ label: "Surgir da direita", shortLabel: "Da direita" }),
    "fade-right": Object.freeze({ label: "Surgir da esquerda", shortLabel: "Da esquerda" }),
    zoom: Object.freeze({ label: "Aproximar", shortLabel: "Aproximar" }),
    wipe: Object.freeze({ label: "Revelar", shortLabel: "Revelar" })
  });
  const EASINGS = Object.freeze({
    "ease-out": "Suave no final",
    "ease-in-out": "Suave nas pontas",
    linear: "Constante",
    "cubic-bezier(0.2, 0.8, 0.2, 1)": "Expressiva"
  });
  const TRIGGERS = Object.freeze({
    "after-previous": "Depois do anterior",
    "with-previous": "Com o anterior",
    "on-click": "Ao clicar"
  });

  function clampNumber(value, min, max, fallback) {
    if (value === null || value === undefined || value === "") return fallback;
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, Math.round(number)));
  }

  function normalizeConfig(value = {}) {
    const effect = Object.hasOwn(PRESETS, value.effect) ? value.effect : DEFAULTS.effect;
    return {
      effect,
      duration: clampNumber(value.duration, 100, 5000, DEFAULTS.duration),
      delay: clampNumber(value.delay, 0, 30000, DEFAULTS.delay),
      easing: Object.hasOwn(EASINGS, value.easing) ? value.easing : DEFAULTS.easing,
      trigger: Object.hasOwn(TRIGGERS, value.trigger) ? value.trigger : DEFAULTS.trigger,
      order: clampNumber(value.order, 0, 999, DEFAULTS.order)
    };
  }

  function read(element) {
    if (!element?.getAttribute) return { ...DEFAULTS };
    return normalizeConfig({
      effect: element.getAttribute(EFFECT_ATTRIBUTE) || "none",
      duration: element.getAttribute(DURATION_ATTRIBUTE),
      delay: element.getAttribute(DELAY_ATTRIBUTE),
      easing: element.getAttribute(EASING_ATTRIBUTE),
      trigger: element.getAttribute(TRIGGER_ATTRIBUTE),
      order: element.getAttribute(ORDER_ATTRIBUTE)
    });
  }

  function clear(element) {
    if (!element?.removeAttribute) return;
    element.removeAttribute(EFFECT_ATTRIBUTE);
    element.removeAttribute(DURATION_ATTRIBUTE);
    element.removeAttribute(DELAY_ATTRIBUTE);
    element.removeAttribute(EASING_ATTRIBUTE);
    element.removeAttribute(TRIGGER_ATTRIBUTE);
    element.removeAttribute(ORDER_ATTRIBUTE);
    element.style?.removeProperty("--g4-animation-duration");
    element.style?.removeProperty("--g4-animation-delay");
    element.style?.removeProperty("--g4-animation-easing");
    element.style?.removeProperty("--g4-animation-effective-delay");
    if (element.getAttribute("style") === "") element.removeAttribute("style");
  }

  function write(element, value) {
    if (!element?.setAttribute) return { ...DEFAULTS };
    const config = normalizeConfig(value);
    if (config.effect === "none") {
      clear(element);
      return config;
    }
    element.setAttribute(EFFECT_ATTRIBUTE, config.effect);
    element.setAttribute(DURATION_ATTRIBUTE, String(config.duration));
    element.setAttribute(DELAY_ATTRIBUTE, String(config.delay));
    element.setAttribute(EASING_ATTRIBUTE, config.easing);
    element.setAttribute(TRIGGER_ATTRIBUTE, config.trigger);
    element.setAttribute(ORDER_ATTRIBUTE, String(config.order));
    element.style?.setProperty("--g4-animation-duration", `${config.duration}ms`);
    element.style?.setProperty("--g4-animation-delay", `${config.delay}ms`);
    element.style?.setProperty("--g4-animation-easing", config.easing);
    element.style?.setProperty("--g4-animation-effective-delay", `${config.delay}ms`);
    return config;
  }

  function hasAnimation(element) {
    return read(element).effect !== "none";
  }

  function keyframes(effect, reducedMotion = false) {
    if (reducedMotion) return [{ opacity: 0 }, { opacity: 1 }];
    const frames = {
      fade: [{ opacity: 0 }, { opacity: 1 }],
      "fade-up": [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "none" }],
      "fade-down": [{ opacity: 0, translate: "0 -24px" }, { opacity: 1, translate: "none" }],
      "fade-left": [{ opacity: 0, translate: "24px 0" }, { opacity: 1, translate: "none" }],
      "fade-right": [{ opacity: 0, translate: "-24px 0" }, { opacity: 1, translate: "none" }],
      zoom: [{ opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1 }],
      wipe: [{ opacity: 0, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0 0 0)" }]
    };
    return frames[effect] || frames.fade;
  }

  function sequenceSchedule(values = []) {
    let groupStart = 0;
    let sequenceEnd = 0;
    return values.map((value, index) => {
      const config = normalizeConfig(value);
      let start;
      if (index === 0) {
        start = config.delay;
        groupStart = start;
      } else if (config.trigger === "with-previous") {
        // Runtime players in the same group all measure delay from the group start.
        start = groupStart + config.delay;
      } else {
        start = sequenceEnd + config.delay;
        groupStart = start;
      }
      const end = start + config.duration;
      sequenceEnd = Math.max(sequenceEnd, end);
      return { ...config, start, end, clickRequired: config.trigger === "on-click" };
    });
  }

  function runtimeCss() {
    return `
/* G4 Slide Studio · runtime de animações */
[data-g4-animation] {
  animation: none;
}
html.g4-animation-runtime-static [data-g4-animation] {
  animation: none !important;
  opacity: 1 !important;
}
html.g4-animation-runtime-static [data-g4-animation="fade-up"],
html.g4-animation-runtime-static [data-g4-animation="fade-down"],
html.g4-animation-runtime-static [data-g4-animation="fade-left"],
html.g4-animation-runtime-static [data-g4-animation="fade-right"] { translate: none !important; }
html.g4-animation-runtime-static [data-g4-animation="zoom"] { scale: 1 !important; }
html.g4-animation-runtime-static [data-g4-animation="wipe"] { clip-path: none !important; }
html.${RUNTIME_ROOT_CLASS} [data-g4-animation] { animation: none !important; opacity: 0; }
html.${RUNTIME_ROOT_CLASS} [data-g4-animation="fade-up"] { translate: 0 24px; }
html.${RUNTIME_ROOT_CLASS} [data-g4-animation="fade-down"] { translate: 0 -24px; }
html.${RUNTIME_ROOT_CLASS} [data-g4-animation="fade-left"] { translate: 24px 0; }
html.${RUNTIME_ROOT_CLASS} [data-g4-animation="fade-right"] { translate: -24px 0; }
html.${RUNTIME_ROOT_CLASS} [data-g4-animation="zoom"] { scale: .92; }
html.${RUNTIME_ROOT_CLASS} [data-g4-animation="wipe"] { clip-path: inset(0 100% 0 0); }
@keyframes g4-animate-fade { from { opacity: 0; } }
@keyframes g4-animate-fade-up { from { opacity: 0; translate: 0 24px; } }
@keyframes g4-animate-fade-down { from { opacity: 0; translate: 0 -24px; } }
@keyframes g4-animate-fade-left { from { opacity: 0; translate: 24px 0; } }
@keyframes g4-animate-fade-right { from { opacity: 0; translate: -24px 0; } }
@keyframes g4-animate-zoom { from { opacity: 0; scale: .92; } }
@keyframes g4-animate-wipe { from { opacity: 0; clip-path: inset(0 100% 0 0); } }
@media (prefers-reduced-motion: reduce) {
  [data-g4-animation] { animation-duration: 1ms !important; animation-delay: 0ms !important; }
}
`.trim();
  }

  function runtimeScript() {
    return `
(function g4AnimationRuntime() {
  "use strict";
  var root = document.documentElement;
  var renderParams = new URLSearchParams(window.location.search);
  var embeddedRenderMode = root.getAttribute("data-g4-render");
  var staticRender = root.classList.contains("g4-animation-runtime-static")
    || renderParams.has("thumb")
    || renderParams.get("g4-render") === "thumbnail"
    || embeddedRenderMode === "thumbnail"
    || embeddedRenderMode === "static";
  if (staticRender) {
    root.classList.add("g4-animation-runtime-static");
    root.classList.remove("${RUNTIME_ROOT_CLASS}");
    root.setAttribute("data-g4-animation-state", "static");
    return;
  }
  root.classList.add("${RUNTIME_ROOT_CLASS}");

  function numberAttribute(element, name, fallback, min, max) {
    var value = Number(element.getAttribute(name));
    if (!Number.isFinite(value)) value = fallback;
    return Math.min(max, Math.max(min, value));
  }

  function frames(effect, reducedMotion) {
    if (reducedMotion) return [{ opacity: 0 }, { opacity: 1 }];
    var values = {
      fade: [{ opacity: 0 }, { opacity: 1 }],
      "fade-up": [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "none" }],
      "fade-down": [{ opacity: 0, translate: "0 -24px" }, { opacity: 1, translate: "none" }],
      "fade-left": [{ opacity: 0, translate: "24px 0" }, { opacity: 1, translate: "none" }],
      "fade-right": [{ opacity: 0, translate: "-24px 0" }, { opacity: 1, translate: "none" }],
      zoom: [{ opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1 }],
      wipe: [{ opacity: 0, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0 0 0)" }]
    };
    return values[effect] || values.fade;
  }

  function start() {
    var reducedMotion = !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var elements = Array.prototype.slice.call(document.querySelectorAll("[data-g4-animation]"));
    elements.sort(function (a, b) {
      return numberAttribute(a, "data-g4-animation-order", 999, 0, 999)
        - numberAttribute(b, "data-g4-animation-order", 999, 0, 999);
    });
    var groups = [];
    elements.forEach(function (element) {
      var trigger = element.getAttribute("data-g4-animation-trigger") || "after-previous";
      var item = {
        element: element,
        effect: element.getAttribute("data-g4-animation") || "fade",
        duration: numberAttribute(element, "data-g4-animation-duration", 600, 100, 5000),
        delay: numberAttribute(element, "data-g4-animation-delay", 0, 0, 30000),
        easing: element.getAttribute("data-g4-animation-easing") || "ease-out",
        trigger: trigger
      };
      if (!groups.length || trigger !== "with-previous") groups.push({ clickRequired: trigger === "on-click", items: [item] });
      else groups[groups.length - 1].items.push(item);
    });

    var nextGroupIndex = 0;
    var transition = null;
    var transitionToken = 0;
    var pausedAfterBack = false;
    var navigationPending = false;

    function setState(value) { root.setAttribute("data-g4-animation-state", value); }

    function isInteractiveTarget(target) {
      return !!target && !!target.closest
        && !!target.closest("a,button,input,select,textarea,[contenteditable]:not([contenteditable='false'])");
    }

    function requestSlide(direction, source) {
      if (navigationPending) return;
      var forward = direction === "forward";
      var eventName = forward ? "g4-slide-advance" : "g4-slide-back";
      var attributeName = forward ? "data-g4-slide-next" : "data-g4-slide-previous";
      var detail = { direction: direction, source: source || direction };
      var navigationEvent = new CustomEvent(eventName, { detail: detail, cancelable: true });
      document.dispatchEvent(navigationEvent);
      if (navigationEvent.defaultPrevented) return;
      if (window.parent && window.parent !== window) {
        navigationPending = true;
        window.parent.postMessage({ type: eventName, detail: detail }, "*");
        return;
      }
      var slide = root.getAttribute(attributeName);
      if (!slide) return;
      navigationPending = true;
      window.location.assign(new URL(slide, window.location.href).toString());
    }

    function animationOptions(item, direction) {
      return {
        duration: reducedMotion ? 1 : item.duration,
        delay: direction === "forward" && !reducedMotion ? item.delay : 0,
        easing: reducedMotion ? "linear" : item.easing,
        fill: "both",
        iterations: 1
      };
    }

    function waitForPlayers(players) {
      return Promise.all(players.map(function (player) {
        return player.finished.catch(function () {});
      }));
    }

    function playForward(index) {
      if (transition || index < 0 || index >= groups.length) return Promise.resolve();
      var group = groups[index];
      var token = ++transitionToken;
      var players = group.items.map(function (item) {
        return item.element.animate(frames(item.effect, reducedMotion), animationOptions(item, "forward"));
      });
      transition = { direction: "forward", index: index, players: players, token: token };
      setState("playing-forward");
      return waitForPlayers(players).then(function () {
        if (!transition || transition.token !== token) return;
        group.players = players;
        transition = null;
        nextGroupIndex = index + 1;
        continueAutomatic();
      });
    }

    function playBackward(index) {
      if (transition || index < 0 || index >= groups.length) return Promise.resolve();
      var group = groups[index];
      var token = ++transitionToken;
      var players = group.items.map(function (item) {
        return item.element.animate(frames(item.effect, reducedMotion).slice().reverse(), animationOptions(item, "backward"));
      });
      (group.players || []).forEach(function (player) { player.cancel(); });
      group.players = [];
      transition = { direction: "backward", index: index, players: players, token: token };
      setState("playing-backward");
      return waitForPlayers(players).then(function () {
        if (!transition || transition.token !== token) return;
        players.forEach(function (player) { player.cancel(); });
        transition = null;
        nextGroupIndex = index;
        pausedAfterBack = true;
        setState("waiting");
      });
    }

    function continueAutomatic() {
      if (transition) return;
      if (nextGroupIndex >= groups.length) {
        setState("complete");
        return;
      }
      if (pausedAfterBack || groups[nextGroupIndex].clickRequired) {
        setState("waiting");
        return;
      }
      playForward(nextGroupIndex);
    }

    function finishTransition() {
      if (!transition) return false;
      transition.players.forEach(function (player) {
        try { player.finish(); } catch (_) {}
      });
      return true;
    }

    function reverseActiveForward() {
      if (!transition || transition.direction !== "forward") return false;
      var active = transition;
      var token = ++transitionToken;
      transition = { direction: "backward", index: active.index, players: active.players, token: token };
      setState("playing-backward");
      active.players.forEach(function (player) {
        try { player.reverse(); } catch (_) { player.cancel(); }
      });
      waitForPlayers(active.players).then(function () {
        if (!transition || transition.token !== token) return;
        active.players.forEach(function (player) { player.cancel(); });
        transition = null;
        nextGroupIndex = active.index;
        pausedAfterBack = true;
        setState("waiting");
      });
      return true;
    }

    function move(direction, source) {
      if (direction === "forward") {
        if (transition) {
          finishTransition();
          return;
        }
        if (nextGroupIndex < groups.length) {
          pausedAfterBack = false;
          playForward(nextGroupIndex);
          return;
        }
        requestSlide("forward", source);
        return;
      }

      if (transition) {
        if (transition.direction === "forward") reverseActiveForward();
        else finishTransition();
        return;
      }
      if (nextGroupIndex > 0) {
        playBackward(nextGroupIndex - 1);
        return;
      }
      requestSlide("backward", source);
    }

    function eventDirection(event) {
      if (!event || event.type === "click" || event.type === "g4-animation-advance") return "forward";
      if (event.type === "g4-animation-back") return "backward";
      if (event.type !== "keydown") return "";
      if (event.altKey || event.ctrlKey || event.metaKey) return "";
      if (event.key === " " && event.shiftKey) return "backward";
      if (["ArrowRight", "ArrowDown", "PageDown", "Enter", " "].includes(event.key)) return "forward";
      if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(event.key)) return "backward";
      return "";
    }

    function handleNavigation(event) {
      if ((event.type === "click" || event.type === "keydown") && isInteractiveTarget(event.target)) return;
      var direction = eventDirection(event);
      if (!direction) return;
      if (event.cancelable) event.preventDefault();
      event.stopPropagation && event.stopPropagation();
      event.stopImmediatePropagation && event.stopImmediatePropagation();
      if (event.type === "keydown" && event.repeat) return;
      move(direction, event.type);
    }

    document.addEventListener("click", handleNavigation, true);
    document.addEventListener("keydown", handleNavigation, true);
    document.addEventListener("g4-animation-advance", handleNavigation);
    document.addEventListener("g4-animation-back", handleNavigation);
    window.addEventListener("message", function (event) {
      if (window.parent === window || event.source !== window.parent || !event.data) return;
      if (event.data.type === "g4-animation-advance") move("forward", "message");
      if (event.data.type === "g4-animation-back") move("backward", "message");
    });
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        type: "g4-animation-ready",
        detail: { hasAnimations: groups.length > 0 }
      }, "*");
    }
    continueAutomatic();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
`.trim();
  }

  function reconcileRoot(root) {
    if (!root?.querySelectorAll) return 0;
    const candidates = [];
    let documentIndex = 0;
    for (const element of root.querySelectorAll(`[${EFFECT_ATTRIBUTE}]`)) {
      const config = read(element);
      if (config.effect === "none") clear(element);
      else candidates.push({ element, config, documentIndex: documentIndex++ });
    }
    candidates.sort((a, b) => {
      const aOrder = a.config.order || a.documentIndex + 1;
      const bOrder = b.config.order || b.documentIndex + 1;
      return aOrder - bOrder || a.documentIndex - b.documentIndex;
    });
    const scheduled = sequenceSchedule(candidates.map((item, index) => ({ ...item.config, order: index + 1 })));
    const animated = candidates.map((item, index) => {
      const config = scheduled[index];
      write(item.element, config);
      item.element.style?.setProperty("--g4-animation-effective-delay", `${config.start}ms`);
      return item.element;
    });
    root.querySelectorAll(`style[${RUNTIME_STYLE_ATTRIBUTE}],script[${RUNTIME_STYLE_ATTRIBUTE}]`).forEach((node) => node.remove());
    const needsRuntime = animated.length > 0
      || !!root.getAttribute?.("data-g4-slide-next")
      || !!root.getAttribute?.("data-g4-slide-previous");
    if (!needsRuntime) return 0;
    const head = root.matches?.("html") ? root.querySelector("head") : root.querySelector("head");
    if (!head) return animated.length;
    const style = root.ownerDocument.createElement("style");
    style.setAttribute(RUNTIME_STYLE_ATTRIBUTE, "1");
    style.textContent = runtimeCss();
    const script = root.ownerDocument.createElement("script");
    script.setAttribute(RUNTIME_STYLE_ATTRIBUTE, "1");
    script.textContent = runtimeScript();
    head.append(style, script);
    return animated.length;
  }

  const api = Object.freeze({
    DEFAULTS,
    PRESETS,
    EASINGS,
    TRIGGERS,
    attributes: Object.freeze({
      runtime: RUNTIME_STYLE_ATTRIBUTE,
      effect: EFFECT_ATTRIBUTE,
      duration: DURATION_ATTRIBUTE,
      delay: DELAY_ATTRIBUTE,
      easing: EASING_ATTRIBUTE,
      trigger: TRIGGER_ATTRIBUTE,
      order: ORDER_ATTRIBUTE
    }),
    normalizeConfig,
    read,
    write,
    clear,
    hasAnimation,
    keyframes,
    sequenceSchedule,
    runtimeCss,
    runtimeScript,
    reconcileRoot
  });

  global.G4Animations = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
