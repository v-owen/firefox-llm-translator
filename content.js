"use strict";

(() => {
  if (window.__VULTR_LLM_CONTENT_LOADED__) return;
  window.__VULTR_LLM_CONTENT_LOADED__ = true;

  const HOST_ID = "vultr-llm-inline-host";
  let host = null;
  let shadow = null;
  let resultText = "";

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
    const old = document.getElementById(HOST_ID);
    if (old) old.remove();

    host = document.createElement("div");
    host.id = HOST_ID;
    host.style.all = "initial";
    host.style.position = "fixed";
    host.style.zIndex = "2147483647";

    const position = getPanelPosition();
    host.style.left = `${position.left}px`;
    host.style.top = `${position.top}px`;
    host.style.width = `${position.width}px`;

    shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <style>
        :host {
          color-scheme: light;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }

        .panel {
          background: #ffffff;
          border: 1px solid #d9dce3;
          border-radius: 8px;
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
          color: #171717;
          overflow: hidden;
          width: 100%;
        }

        .header {
          align-items: center;
          background: #f6f7f9;
          border-bottom: 1px solid #e4e6eb;
          display: flex;
          gap: 8px;
          justify-content: space-between;
          padding: 9px 10px;
        }

        .title {
          font-size: 13px;
          font-weight: 700;
          line-height: 1.2;
        }

        .actions {
          display: flex;
          gap: 6px;
        }

        button {
          background: #edf0f5;
          border: 0;
          border-radius: 5px;
          color: #1f1f1f;
          cursor: pointer;
          font: 600 12px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          padding: 6px 8px;
        }

        button:hover {
          background: #dfe4ed;
        }

        .body {
          font-size: 13px;
          line-height: 1.45;
          max-height: min(420px, 55vh);
          overflow: auto;
          padding: 11px 12px;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .loading {
          color: #5f6368;
        }

        .error {
          color: #b3261e;
        }
      </style>
      <section class="panel" role="dialog" aria-live="polite">
        <div class="header">
          <div class="title"></div>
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
  }

  function closePanel() {
    if (host) host.remove();
    host = null;
    shadow = null;
    resultText = "";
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
    ensurePanel();
    resultText = "";
    shadow.querySelector(".title").textContent = `Vultr LLM ${modeTitle(mode)}`;
    const body = shadow.querySelector(".body");
    body.className = "body loading";
    body.textContent = "Sending to Vultr LLM...";
    shadow.querySelector(".copy").hidden = true;
  }

  function renderResult(text) {
    if (!shadow) ensurePanel();
    resultText = text || "";
    const body = shadow.querySelector(".body");
    body.className = "body";
    body.textContent = resultText || "No result returned.";
    shadow.querySelector(".copy").hidden = !resultText;
  }

  function renderError(message) {
    if (!shadow) ensurePanel();
    resultText = "";
    const body = shadow.querySelector(".body");
    body.className = "body error";
    body.textContent = message || "Request failed.";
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
