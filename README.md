# Vultr LLM Translator

Firefox WebExtension for translating, digesting, and explaining selected browser text with an OpenAI-compatible LLM server.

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

Then edit `config.js` directly or open the extension options page in Firefox. `config.js` is intentionally ignored by Git because it may contain an API key.

Configure:

- **Base URL:** the address of your LLM server, without `/v1/chat/completions`. For a Mac mini on your LAN, this may look like `http://your-mac-mini.local:8000`.
- **Model:** the exact model ID exposed by the server.
- **API key:** optional for a trusted local server; required if your server enforces authentication.
- **Max tokens:** `512` is a responsive starting point for short translations. Increase it only if longer translations are being cut off.

The server must expose an OpenAI-compatible endpoint at:

```text
<base-url>/v1/chat/completions
```

For lower perceived latency on an Apple-silicon server, responses are streamed into the inline panel as tokens arrive. Translation requests use deterministic sampling, ask reasoning-capable models to disable thinking, and avoid generating an additional summary.

## Important

Any API key stored in `config.js` or the extension options can be inspected by someone with access to the Firefox profile or extension files. Do not distribute a configured copy containing a real key.
