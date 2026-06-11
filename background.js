"use strict";

const DEFAULT_CONFIG = {
  baseUrl: "http://your-vllm-host:8000",
  model: "Qwen/Qwen2.5-1.5B-Instruct",
  apiKey: "",
  targetLanguage: "Traditional Chinese",
  maxTokens: 700,
  ...(window.VULTR_LLM_CONFIG || {})
};

const STORAGE_CONFIG_KEY = "vultr_llm_config";
const STORAGE_JOBS_KEY = "vultr_llm_jobs";

const MODES = {
  translate: {
    title: "Translate",
    menuTitle: "Translate with Vultr LLM",
    userPrompt: (text, config) => [
      `Translate the selected text into ${config.targetLanguage}.`,
      "Preserve names, URLs, code, numbers, and formatting where practical.",
      "If the text has multiple possible meanings, choose the most likely meaning from context.",
      "After the translation, add a concise Digest section with the key point only when it helps.",
      "",
      "Selected text:",
      text
    ].join("\n")
  },
  digest: {
    title: "Digest",
    menuTitle: "Digest with Vultr LLM",
    userPrompt: (text) => [
      "Digest the selected text for a busy reader.",
      "Return: 1) one-sentence gist, 2) key points, 3) action items or implications if any.",
      "Do not add facts that are not in the text.",
      "",
      "Selected text:",
      text
    ].join("\n")
  },
  explain: {
    title: "Explain",
    menuTitle: "Explain with Vultr LLM",
    userPrompt: (text, config) => [
      `Explain the selected text in ${config.targetLanguage}.`,
      "Keep it practical and concise. Define jargon and clarify the main point.",
      "Do not add unsupported claims.",
      "",
      "Selected text:",
      text
    ].join("\n")
  }
};

function normalizeBaseUrl(baseUrl) {
  return String(baseUrl || "").replace(/\/+$/, "");
}

async function getConfig() {
  const saved = await browser.storage.local.get(STORAGE_CONFIG_KEY);
  return {
    ...DEFAULT_CONFIG,
    ...(saved[STORAGE_CONFIG_KEY] || {})
  };
}

async function setConfig(config) {
  const clean = {
    baseUrl: normalizeBaseUrl(config.baseUrl),
    model: String(config.model || "").trim(),
    apiKey: String(config.apiKey || "").trim(),
    targetLanguage: String(config.targetLanguage || "").trim() || DEFAULT_CONFIG.targetLanguage,
    maxTokens: Number(config.maxTokens) || DEFAULT_CONFIG.maxTokens
  };

  await browser.storage.local.set({ [STORAGE_CONFIG_KEY]: clean });
  return clean;
}

async function getJobs() {
  const saved = await browser.storage.local.get(STORAGE_JOBS_KEY);
  return saved[STORAGE_JOBS_KEY] || {};
}

async function saveJob(job) {
  const jobs = await getJobs();
  jobs[job.id] = job;

  const ids = Object.keys(jobs).sort((a, b) => jobs[b].createdAt - jobs[a].createdAt);
  for (const id of ids.slice(20)) {
    delete jobs[id];
  }

  await browser.storage.local.set({ [STORAGE_JOBS_KEY]: jobs });
}

function makeJob(mode, text, sourceUrl) {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    mode,
    text,
    sourceUrl: sourceUrl || "",
    status: "loading",
    result: "",
    error: "",
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

function systemPrompt() {
  return [
    "You are a precise translation and reading assistant.",
    "Keep meaning faithful to the source text.",
    "Do not invent context, citations, or facts.",
    "When translating, preserve technical terms, names, URLs, code, and numbers."
  ].join(" ");
}

function extractModelText(payload) {
  const choice = payload && payload.choices && payload.choices[0];
  const content = choice && choice.message && choice.message.content;
  if (typeof content === "string" && content.trim()) return content.trim();
  throw new Error("The vLLM response did not include choices[0].message.content");
}

async function callVllm(mode, text) {
  const config = await getConfig();
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  const modeDef = MODES[mode] || MODES.translate;

  if (!baseUrl) throw new Error("Missing vLLM base URL. Open extension options.");
  if (!config.model) throw new Error("Missing vLLM model. Open extension options.");
  if (!config.apiKey) throw new Error("Missing vLLM API key. Open extension options.");

  const response = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${config.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        { role: "system", content: systemPrompt() },
        { role: "user", content: modeDef.userPrompt(text, config) }
      ],
      max_tokens: config.maxTokens,
      temperature: 0.1
    })
  });

  const bodyText = await response.text();
  let payload = null;
  try {
    payload = bodyText ? JSON.parse(bodyText) : {};
  } catch (_) {
    payload = null;
  }

  if (!response.ok) {
    const detail = payload && payload.error && (payload.error.message || payload.error);
    throw new Error(detail || `vLLM HTTP ${response.status}: ${bodyText.slice(0, 500)}`);
  }

  return extractModelText(payload);
}

async function getActiveTabSelection() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) throw new Error("No active tab found.");

  let results = [];
  try {
    results = await browser.tabs.executeScript(tab.id, {
      allFrames: true,
      code: "String(window.getSelection ? window.getSelection().toString() : '').trim();"
    });
  } catch (_) {
    results = await browser.tabs.executeScript(tab.id, {
      allFrames: false,
      code: "String(window.getSelection ? window.getSelection().toString() : '').trim();"
    });
  }

  const text = (results || []).find((value) => typeof value === "string" && value.trim());
  return {
    text: text || "",
    sourceUrl: tab.url || "",
    tab
  };
}

async function runText(mode, text, sourceUrl) {
  const cleanText = String(text || "").trim();
  if (!cleanText) {
    await browser.notifications.create({
      type: "basic",
      title: "Vultr LLM Translator",
      message: "Select text first."
    });
    return null;
  }

  const job = makeJob(mode, cleanText, sourceUrl);
  await saveJob(job);
  await browser.tabs.create({ url: browser.runtime.getURL(`result.html?id=${encodeURIComponent(job.id)}`) });

  try {
    const result = await callVllm(mode, cleanText);
    await saveJob({
      ...job,
      status: "done",
      result,
      updatedAt: Date.now()
    });
  } catch (error) {
    await saveJob({
      ...job,
      status: "error",
      error: error && error.message ? error.message : String(error),
      updatedAt: Date.now()
    });
  }

  return job.id;
}

async function ensureContentScript(tabId) {
  try {
    await browser.tabs.sendMessage(tabId, { type: "vultr-overlay-ping" });
    return true;
  } catch (_) {
    try {
      await browser.tabs.executeScript(tabId, { file: "content.js" });
      await browser.tabs.sendMessage(tabId, { type: "vultr-overlay-ping" });
      return true;
    } catch (_) {
      return false;
    }
  }
}

async function sendOverlayMessage(tabId, message) {
  const ready = await ensureContentScript(tabId);
  if (!ready) return false;

  try {
    await browser.tabs.sendMessage(tabId, message);
    return true;
  } catch (_) {
    return false;
  }
}

async function runTextInline(mode, text, sourceUrl, tab) {
  const cleanText = String(text || "").trim();
  if (!cleanText) {
    await browser.notifications.create({
      type: "basic",
      title: "Vultr LLM Translator",
      message: "Select text first."
    });
    return null;
  }

  if (!tab || !tab.id) {
    return runText(mode, cleanText, sourceUrl);
  }

  const shown = await sendOverlayMessage(tab.id, {
    type: "vultr-overlay-loading",
    mode
  });

  if (!shown) {
    return runText(mode, cleanText, sourceUrl);
  }

  const job = makeJob(mode, cleanText, sourceUrl);
  await saveJob(job);

  try {
    const result = await callVllm(mode, cleanText);
    await saveJob({
      ...job,
      status: "done",
      result,
      updatedAt: Date.now()
    });
    await sendOverlayMessage(tab.id, {
      type: "vultr-overlay-result",
      result
    });
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    await saveJob({
      ...job,
      status: "error",
      error: message,
      updatedAt: Date.now()
    });
    await sendOverlayMessage(tab.id, {
      type: "vultr-overlay-error",
      error: message
    });
  }

  return job.id;
}

async function runSelection(mode) {
  try {
    const selection = await getActiveTabSelection();
    return runTextInline(mode, selection.text, selection.sourceUrl, selection.tab);
  } catch (error) {
    await browser.notifications.create({
      type: "basic",
      title: "Vultr LLM Translator",
      message: error && error.message ? error.message : String(error)
    });
    return null;
  }
}

browser.runtime.onInstalled.addListener(async () => {
  await setConfig(await getConfig());

  browser.contextMenus.create({
    id: "translate",
    title: MODES.translate.menuTitle,
    contexts: ["selection"]
  });

  browser.contextMenus.create({
    id: "digest",
    title: MODES.digest.menuTitle,
    contexts: ["selection"]
  });

  browser.contextMenus.create({
    id: "explain",
    title: MODES.explain.menuTitle,
    contexts: ["selection"]
  });
});

browser.contextMenus.onClicked.addListener((info, tab) => {
  if (!MODES[info.menuItemId]) return;
  runTextInline(info.menuItemId, info.selectionText || "", tab && tab.url, tab);
});

browser.commands.onCommand.addListener((command) => {
  if (command === "translate-selection") runSelection("translate");
  if (command === "digest-selection") runSelection("digest");
});

browser.runtime.onMessage.addListener((message) => {
  if (!message || !message.type) return undefined;

  if (message.type === "get-config") {
    return getConfig();
  }

  if (message.type === "set-config") {
    return setConfig(message.config || {});
  }

  if (message.type === "get-selection") {
    return getActiveTabSelection();
  }

  if (message.type === "run-text") {
    return runText(message.mode || "translate", message.text || "", message.sourceUrl || "");
  }

  if (message.type === "get-job") {
    return getJobs().then((jobs) => jobs[message.id] || null);
  }

  return undefined;
});
