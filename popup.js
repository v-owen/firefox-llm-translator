"use strict";

const textEl = document.getElementById("text");
const modeEl = document.getElementById("mode");
const runEl = document.getElementById("run");
const statusEl = document.getElementById("status");
const optionsEl = document.getElementById("options");

let sourceUrl = "";

function setStatus(message, type = "") {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`.trim();
}

async function init() {
  try {
    const selection = await browser.runtime.sendMessage({ type: "get-selection" });
    if (selection && selection.text) {
      textEl.value = selection.text;
      sourceUrl = selection.sourceUrl || "";
      setStatus("Selected text loaded.", "ok");
    } else {
      setStatus("No selected text detected. Paste text or select text first.");
    }
  } catch (error) {
    setStatus("Selection is unavailable on this page. Paste text manually.", "warn");
  }
}

runEl.addEventListener("click", async () => {
  const text = textEl.value.trim();
  if (!text) {
    setStatus("Text is required.", "error");
    return;
  }

  runEl.disabled = true;
  setStatus("Sending...");

  try {
    await browser.runtime.sendMessage({
      type: "run-text",
      mode: modeEl.value,
      text,
      sourceUrl
    });
    window.close();
  } catch (error) {
    setStatus(error && error.message ? error.message : String(error), "error");
    runEl.disabled = false;
  }
});

optionsEl.addEventListener("click", () => {
  browser.runtime.openOptionsPage();
});

init();

