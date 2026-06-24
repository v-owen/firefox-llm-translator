"use strict";

(() => {
  if (window.__VULTR_LLM_CONTENT_LOADED__) return;
  window.__VULTR_LLM_CONTENT_LOADED__ = true;

  const HOST_ID = "vultr-llm-inline-host";
  let host = null;
  let shadow = null;
  let resultText = "";
  let outsideClickController = null;
  let dismissed = false;
  let closingPanel = false;

  function modeTitle(mode) {
    if (mode === "digest") return "Digest";
    if (mode === "explain") return "Explain";
    return "Translation";
  }

  function getAnchorRect() {
    const selection = window.getSelection && window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      if (rect && (rect.width || rect.height)) return rect;
    }

    return {
      left: window.innerWidth - 390,
      right: window.innerWidth - 24,
      top: 24,
      bottom: 24,
      width: 360,
      height: 0
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function getPanelPosition() {
    const rect = getAnchorRect();
    const width = Math.min(360, window.innerWidth - 24);
    const left = clamp(rect.left, 12, window.innerWidth - width - 12);
    let top = rect.bottom + 10;

    if (top > window.innerHeight - 220) {
      top = Math.max(12, rect.top - 220);
    }

    return { left, top, width };
  }

  function ensurePanel() {
    if (host) {
      closePanel({ markDismissed: false });
    } else {
      const old = document.getElementById(HOST_ID);
      if (old) old.remove();
    }

    host = document.createElement("div");
    host.id = HOST_ID;
    host.popover = "auto";
    host.style.all = "initial";
    host.style.position = "fixed";
    host.style.zIndex = "2147483647";
    host.style.background = "transparent";
    host.style.border = "0";
    host.style.margin = "0";
    host.style.overflow = "visible";
    host.style.padding = "0";

    const position = getPanelPosition();
    host.style.left = `${position.left}px`;
    host.style.top = `${position.top}px`;
    host.style.width = `${position.width}px`;

    shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <style>
        :host {
          color-scheme: light;
          font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
        }

        .panel {
          background:
            radial-gradient(circle at top right, rgba(11, 95, 255, 0.10), transparent 10rem),
            linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(248, 250, 252, 0.96));
          border: 1px solid rgba(148, 163, 184, 0.28);
          border-radius: 18px;
          box-shadow: 0 20px 50px rgba(15, 23, 42, 0.22);
          color: #0f172a;
          overflow: hidden;
          width: 100%;
        }

        .accent {
          background: linear-gradient(90deg, #0b5fff 0%, #00c2ab 100%);
          height: 4px;
          width: 100%;
        }

        .header {
          align-items: center;
          background: rgba(255, 255, 255, 0.72);
          border-bottom: 1px solid rgba(148, 163, 184, 0.18);
          backdrop-filter: blur(14px);
          display: flex;
          gap: 12px;
          justify-content: space-between;
          padding: 12px 13px;
        }

        .title-block {
          min-width: 0;
        }

        .eyebrow {
          color: #2563eb;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.14em;
          margin-bottom: 3px;
          text-transform: uppercase;
        }

        .title {
          font-size: 14px;
          font-weight: 700;
          line-height: 1.2;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .subtitle {
          color: #64748b;
          font-size: 11px;
          line-height: 1.3;
          margin-top: 3px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .actions {
          display: flex;
          gap: 8px;
          flex-shrink: 0;
        }

        button {
          background: rgba(255, 255, 255, 0.78);
          border: 1px solid rgba(148, 163, 184, 0.24);
          border-radius: 999px;
          color: #0f172a;
          cursor: pointer;
          font: 700 12px/1 "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
          padding: 7px 11px;
          transition: transform 120ms ease, box-shadow 120ms ease, background 120ms ease;
        }

        button:hover {
          background: rgba(255, 255, 255, 0.96);
          box-shadow: 0 8px 18px rgba(15, 23, 42, 0.10);
          transform: translateY(-1px);
        }

        .body {
          background:
            radial-gradient(circle at top left, rgba(11, 95, 255, 0.05), transparent 12rem),
            rgba(255, 255, 255, 0.68);
          font-size: 13px;
          line-height: 1.65;
          max-height: min(420px, 55vh);
          overflow: auto;
          padding: 14px 15px 15px;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .body p {
          margin: 0;
        }

        .body::selection {
          background: rgba(11, 95, 255, 0.18);
        }

        .loading {
          color: #475569;
          font-style: italic;
        }

        .error {
          color: #b3261e;
        }

        .hint {
          color: #64748b;
          font-size: 11px;
          margin-top: 10px;
        }
      </style>
      <section class="panel" role="dialog" aria-live="polite">
        <div class="accent"></div>
        <div class="header">
          <div class="title-block">
            <div class="eyebrow">Vultr LLM</div>
            <div class="title"></div>
            <div class="subtitle"></div>
          </div>
          <div class="actions">
            <button class="copy" type="button" hidden>Copy</button>
            <button class="close" type="button">Close</button>
          </div>
        </div>
        <div class="body loading">Sending to Vultr LLM...</div>
      </section>
    `;

    shadow.querySelector(".close").addEventListener("click", closePanel);
    shadow.querySelector(".copy").addEventListener("click", copyResult);
    document.documentElement.appendChild(host);
    startDismissBehavior();
  }

  function supportsNativePopover() {
    return host && typeof host.showPopover === "function" && typeof host.hidePopover === "function";
  }

  function isNativePopoverOpen() {
    try {
      return Boolean(host && host.matches(":popover-open"));
    } catch (_) {
      return false;
    }
  }

  function closePanel(options = {}) {
    if (closingPanel) return;
    closingPanel = true;

    const {
      markDismissed = true,
      skipHidePopover = false
    } = options;

    if (markDismissed) dismissed = true;
    stopWatchingOutsideClicks();
    if (host) {
      host.removeEventListener("toggle", closePanelWhenPopoverCloses);

      if (!skipHidePopover && supportsNativePopover() && isNativePopoverOpen()) {
        try {
          host.hidePopover();
        } catch (_) {}
      }

      host.remove();
    }
    host = null;
    shadow = null;
    resultText = "";
    closingPanel = false;
  }

  function closePanelWhenPopoverCloses(event) {
    if (!host || event.target !== host || closingPanel) return;
    if (event.newState === "closed" || !isNativePopoverOpen()) {
      closePanel({ skipHidePopover: true });
    }
  }

  function isPanelEvent(event) {
    if (!host) return false;
    const path = typeof event.composedPath === "function" ? event.composedPath() : [];
    return path.includes(host) || event.target === host || host.contains(event.target);
  }

  function closePanelOnOutsideClick(event) {
    if (!host || isPanelEvent(event)) return;
    closePanel();
  }

  function stopWatchingOutsideClicks() {
    if (!outsideClickController) return;
    outsideClickController.abort();
    outsideClickController = null;
  }

  function watchOutsideClicks() {
    stopWatchingOutsideClicks();
    outsideClickController = new AbortController();
    const options = {
      capture: true,
      signal: outsideClickController.signal
    };

    document.addEventListener("pointerdown", closePanelOnOutsideClick, options);
    document.addEventListener("contextmenu", closePanelOnOutsideClick, options);
  }

  function startDismissBehavior() {
    stopWatchingOutsideClicks();

    if (supportsNativePopover()) {
      host.addEventListener("toggle", closePanelWhenPopoverCloses);

      try {
        host.showPopover();
        return;
      } catch (_) {
        host.removeEventListener("toggle", closePanelWhenPopoverCloses);
      }
    }

    watchOutsideClicks();
  }

  async function copyResult() {
    if (!resultText) return;
    await navigator.clipboard.writeText(resultText);
    const copy = shadow && shadow.querySelector(".copy");
    if (!copy) return;
    copy.textContent = "Copied";
    window.setTimeout(() => {
      if (copy.isConnected) copy.textContent = "Copy";
    }, 1200);
  }

  function renderLoading(mode) {
    dismissed = false;
    ensurePanel();
    resultText = "";
    shadow.querySelector(".title").textContent = `Vultr LLM ${modeTitle(mode)}`;
    shadow.querySelector(".subtitle").textContent = "Generating an inline response panel.";
    const body = shadow.querySelector(".body");
    body.className = "body loading";
    body.textContent = "Sending to Vultr LLM...";
    shadow.querySelector(".copy").hidden = true;
  }

  function renderResult(text) {
    if (dismissed) return;
    if (!shadow) ensurePanel();
    resultText = text || "";
    const body = shadow.querySelector(".body");
    body.className = "body";
    body.textContent = resultText || "No result returned.";
    shadow.querySelector(".subtitle").textContent = "Ready. You can copy the response or close the panel.";
    shadow.querySelector(".copy").hidden = !resultText;
  }

  function renderStream(text) {
    if (dismissed) return;
    if (!shadow) ensurePanel();
    resultText = text || "";
    const body = shadow.querySelector(".body");
    body.className = "body";
    body.textContent = resultText || "Waiting for the first token...";
    shadow.querySelector(".subtitle").textContent = "Receiving the response from the LLM server.";
    shadow.querySelector(".copy").hidden = true;
  }

  function renderError(message) {
    if (dismissed) return;
    if (!shadow) ensurePanel();
    resultText = "";
    const body = shadow.querySelector(".body");
    body.className = "body error";
    body.textContent = message || "Request failed.";
    shadow.querySelector(".subtitle").textContent = "The inline request could not be completed.";
    shadow.querySelector(".copy").hidden = true;
  }

  browser.runtime.onMessage.addListener((message) => {
    if (!message || !message.type) return undefined;

    if (message.type === "vultr-overlay-loading") {
      renderLoading(message.mode || "translate");
      return Promise.resolve({ ok: true });
    }

    if (message.type === "vultr-overlay-result") {
      renderResult(message.result || "");
      return Promise.resolve({ ok: true });
    }

    if (message.type === "vultr-overlay-stream") {
      renderStream(message.result || "");
      return Promise.resolve({ ok: true });
    }

    if (message.type === "vultr-overlay-error") {
      renderError(message.error || "");
      return Promise.resolve({ ok: true });
    }

    if (message.type === "vultr-overlay-ping") {
      return Promise.resolve({ ok: true });
    }

    return undefined;
  });
})();
