# Vultr LLM Translator

Firefox WebExtension for translating, digesting, and explaining selected browser text with your Vultr vLLM OpenAI-compatible server.

## Use

1. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
2. Click `Load Temporary Add-on`.
3. Select `manifest.json` inside this folder.
4. Select text on any normal web page.
5. Right-click and choose `Translate with Vultr LLM`, `Digest with Vultr LLM`, or `Explain with Vultr LLM`.
6. The result appears in a floating panel on the same page.

You can also press:

- `Ctrl+Shift+Y` for translation.
- `Ctrl+Shift+U` for digest.
- On macOS, use `Command+Shift+Y` and `Command+Shift+U`.

The keyboard shortcuts also show the floating panel. The toolbar popup accepts selected text or pasted text and opens the full result page.

## Configure

Create a local config from the example before loading the extension:

```bash
cp config.example.js config.js
```

Then edit `config.js` directly or open the extension options page in Firefox. `config.js` is intentionally ignored by Git because it contains your API key.

The extension calls:

```text
http://your-vllm-host:8000/v1/chat/completions
```

using the model:

```text
Qwen/Qwen2.5-1.5B-Instruct
```

## Important

This is a personal/local extension. `config.js` contains the vLLM API key, and any browser extension user can inspect extension files. Do not distribute this folder with a real API key.
