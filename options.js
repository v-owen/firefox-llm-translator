"use strict";

const form = document.getElementById("form");
const statusEl = document.getElementById("status");
const testEl = document.getElementById("test");

const fields = {
  baseUrl: document.getElementById("baseUrl"),
  model: document.getElementById("model"),
  apiKey: document.getElementById("apiKey"),
  targetLanguage: document.getElementById("targetLanguage"),
  maxTokens: document.getElementById("maxTokens")
};

function setStatus(message, type = "") {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`.trim();
}

function readForm() {
  return {
    baseUrl: fields.baseUrl.value.trim(),
    model: fields.model.value.trim(),
    apiKey: fields.apiKey.value.trim(),
    targetLanguage: fields.targetLanguage.value.trim(),
    maxTokens: Number(fields.maxTokens.value)
  };
}

function fillForm(config) {
  fields.baseUrl.value = config.baseUrl || "";
  fields.model.value = config.model || "";
  fields.apiKey.value = config.apiKey || "";
  fields.targetLanguage.value = config.targetLanguage || "";
  fields.maxTokens.value = config.maxTokens || 700;
}

async function save() {
  const config = readForm();
  await browser.runtime.sendMessage({ type: "set-config", config });
  setStatus("Saved.", "ok");
  return config;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await save();
  } catch (error) {
    setStatus(error && error.message ? error.message : String(error), "error");
  }
});

testEl.addEventListener("click", async () => {
  try {
    await save();
    setStatus("Opening a test request...");
    await browser.runtime.sendMessage({
      type: "run-text",
      mode: "translate",
      text: "Hello. This is a short test for the Vultr vLLM Firefox extension.",
      sourceUrl: "extension-options-test"
    });
  } catch (error) {
    setStatus(error && error.message ? error.message : String(error), "error");
  }
});

async function init() {
  const config = await browser.runtime.sendMessage({ type: "get-config" });
  fillForm(config);
}

init();

