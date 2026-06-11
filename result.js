"use strict";

const params = new URLSearchParams(window.location.search);
const jobId = params.get("id");
const titleEl = document.getElementById("title");
const metaEl = document.getElementById("meta");
const resultEl = document.getElementById("result");
const sourceEl = document.getElementById("source");
const copyEl = document.getElementById("copy");

let lastResult = "";

function modeTitle(mode) {
  if (mode === "digest") return "Digest";
  if (mode === "explain") return "Explain";
  return "Translation";
}

function render(job) {
  if (!job) {
    titleEl.textContent = "Result not found";
    metaEl.textContent = "The saved result was not found in extension storage.";
    resultEl.textContent = "";
    sourceEl.textContent = "";
    copyEl.disabled = true;
    return;
  }

  titleEl.textContent = modeTitle(job.mode);
  sourceEl.textContent = job.text || "";

  if (job.status === "loading") {
    metaEl.textContent = "Waiting for vLLM...";
    resultEl.textContent = "Loading...";
    copyEl.disabled = true;
    return;
  }

  if (job.status === "error") {
    metaEl.textContent = "Request failed.";
    resultEl.textContent = job.error || "Unknown error";
    copyEl.disabled = true;
    return;
  }

  lastResult = job.result || "";
  metaEl.textContent = job.sourceUrl ? `Source: ${job.sourceUrl}` : "Done.";
  resultEl.textContent = lastResult;
  copyEl.disabled = !lastResult;
}

async function load() {
  if (!jobId) {
    render(null);
    return;
  }

  const job = await browser.runtime.sendMessage({ type: "get-job", id: jobId });
  render(job);
}

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.vultr_llm_jobs || !jobId) return;
  const jobs = changes.vultr_llm_jobs.newValue || {};
  if (jobs[jobId]) render(jobs[jobId]);
});

copyEl.addEventListener("click", async () => {
  if (!lastResult) return;
  await navigator.clipboard.writeText(lastResult);
  copyEl.textContent = "Copied";
  window.setTimeout(() => {
    copyEl.textContent = "Copy";
  }, 1200);
});

load();

