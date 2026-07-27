(function initG4PresentationBridge(global) {
  "use strict";
  if (global.G4PresentationBridge) return;

  var readyFrames = new WeakMap();
  var bypass = false;
  var audienceWindow = null;

  function frameReady(frame) { return !!frame && readyFrames.get(frame) === true; }
  function markLoading(frame) { if (frame) readyFrames.set(frame, false); }
  function command(frame, direction) {
    if (!frameReady(frame) || !frame.contentWindow) return false;
    frame.contentWindow.postMessage({ type: direction === "backward" ? "g4-animation-back" : "g4-animation-advance" }, "*");
    return true;
  }
  function normalFrame() { return document.getElementById("presentFrame"); }
  function audienceFrame() {
    try { return audienceWindow && !audienceWindow.closed ? audienceWindow.document.getElementById("audienceFrame") : null; }
    catch (_) { return null; }
  }
  function activeFrame() {
    if (document.body && document.body.classList.contains("presenter-mode")) return audienceFrame();
    if (document.body && document.body.classList.contains("presenting")) return normalFrame();
    return null;
  }
  function directionForKey(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return "";
    if (event.key === " " && event.shiftKey) return "backward";
    if (["ArrowRight", "ArrowDown", "PageDown", "Enter", " "].includes(event.key)) return "forward";
    if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(event.key)) return "backward";
    return "";
  }
  function interactiveTarget(target) {
    return !!target && !!target.closest && !!target.closest("a,button,input,select,textarea,[contenteditable]:not([contenteditable='false'])");
  }
  function consume(event) {
    if (event.cancelable) event.preventDefault();
    event.stopPropagation && event.stopPropagation();
    event.stopImmediatePropagation && event.stopImmediatePropagation();
  }
  function navigateShell(direction, presenter) {
    bypass = true;
    try {
      var id = presenter
        ? (direction === "backward" ? "presenterPrev" : "presenterNextBtn")
        : (direction === "backward" ? "prevBtn" : "nextBtn");
      document.getElementById(id)?.click();
    } finally { bypass = false; }
  }
  function handleFrameMessage(event, frame, presenter) {
    if (!frame || event.source !== frame.contentWindow || !event.data) return false;
    if (event.data.type === "g4-animation-ready") {
      readyFrames.set(frame, true);
      return true;
    }
    if (event.data.type === "g4-slide-advance" || event.data.type === "g4-slide-back") {
      markLoading(frame);
      navigateShell(event.data.type === "g4-slide-back" ? "backward" : "forward", presenter);
      return true;
    }
    return false;
  }
  function handleParentMessage(event) {
    handleFrameMessage(event, normalFrame(), false);
  }
  function attachFrame(frame) {
    if (!frame || frame.dataset.g4AnimationBridge === "1") return;
    frame.dataset.g4AnimationBridge = "1";
    markLoading(frame);
    frame.addEventListener("load", function () { markLoading(frame); });
  }
  function attachAudience(win) {
    audienceWindow = win;
    if (!win) return;
    var onMessage = function (event) { handleFrameMessage(event, audienceFrame(), true); };
    win.addEventListener("message", onMessage);
    var wire = function () {
      var frame = audienceFrame();
      attachFrame(frame);
      var stage = win.document.getElementById("audienceStage");
      stage?.addEventListener("click", function (event) {
        if (command(frame, "forward")) consume(event);
      }, true);
      win.addEventListener("keydown", function (event) {
        if (interactiveTarget(event.target) || event.repeat) return;
        var direction = directionForKey(event);
        if (direction && command(frame, direction)) consume(event);
      }, true);
    };
    if (win.document.readyState === "loading") win.addEventListener("DOMContentLoaded", wire, { once: true });
    else queueMicrotask(wire);
  }

  var nativeOpen = global.open;
  global.open = function patchedOpen(url, target, features) {
    var opened = nativeOpen.call(global, url, target, features);
    if (target === "g4-slides-audience" && opened) attachAudience(opened);
    return opened;
  };

  global.addEventListener("message", handleParentMessage);
  document.addEventListener("DOMContentLoaded", function () {
    attachFrame(normalFrame());
    new MutationObserver(function () { attachFrame(normalFrame()); }).observe(document.body, { childList: true, subtree: true });
  });
  document.addEventListener("keydown", function (event) {
    if (bypass || interactiveTarget(event.target) || event.repeat) return;
    var direction = directionForKey(event);
    var frame = direction && activeFrame();
    if (frame && command(frame, direction)) consume(event);
  }, true);
  document.addEventListener("click", function (event) {
    if (bypass) return;
    var presenter = document.body?.classList.contains("presenter-mode");
    var button = event.target?.closest?.("#nextBtn,#prevBtn,#presenterNextBtn,#presenterPrev");
    var direction = button && (button.id === "prevBtn" || button.id === "presenterPrev") ? "backward" : "forward";
    var frame = presenter ? audienceFrame() : normalFrame();
    if (button && command(frame, direction)) { consume(event); return; }
    if (!presenter && document.body?.classList.contains("presenting") && event.target?.closest?.("#present") && !event.target.closest(".hud")) {
      if (command(frame, "forward")) consume(event);
    }
  }, true);

  global.G4PresentationBridge = Object.freeze({ command, frameReady, attachAudience });
})(window);
