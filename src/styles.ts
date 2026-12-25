/** UI レビューパネルの CSS。サイトの CSS と混ざらないよう、everything is prefixed */
export const PANEL_CSS = `
.uir-root, .uir-root * { box-sizing: border-box; }
.uir-root {
  --uir-bg: #16171d; --uir-fg: #ececf1; --uir-mute: #9a9cab; --uir-line: #2c2e38;
  --uir-accent: #7c6cff; --uir-ok: #3ccf91;
  font: 13px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Hiragino Sans", sans-serif;
  color: var(--uir-fg); letter-spacing: normal; text-align: left;
}
.uir-root button { font: inherit; color: inherit; cursor: pointer; }
.uir-root button:disabled { opacity: .4; cursor: default; }
.uir-root kbd, .uir-root code { font: 11px ui-monospace, SFMono-Regular, Menlo, monospace; }
.uir-root kbd { margin-left: auto; padding: 1px 6px; border: 1px solid var(--uir-line); border-radius: 4px; color: var(--uir-mute); }

.uir-fab, .uir-panel, .uir-note, .uir-style {
  position: fixed; z-index: 2147483646; max-height: min(640px, calc(100vh - 16px)); overflow: auto;
  display: flex; flex-direction: column; gap: 6px; padding: 10px; border-radius: 10px;
  background: var(--uir-bg); border: 1px solid var(--uir-line); box-shadow: 0 10px 30px rgba(0,0,0,.35);
}
.uir-group { margin: 0; padding: 6px 0 0; border: 0; border-top: 1px solid var(--uir-line); display: flex; flex-direction: column; gap: 4px; }
.uir-group legend { padding: 0 4px 0 0; color: var(--uir-mute); font-size: 11px; font-weight: 600; }
.uir-row { display: grid; grid-template-columns: 76px 1fr 22px; align-items: center; gap: 6px; }
.uir-row-label { color: var(--uir-mute); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.uir-row.is-changed .uir-row-label { color: var(--uir-ok); font-weight: 600; }
.uir-row-control { display: flex; gap: 4px; align-items: center; min-width: 0; }
.uir-row-control .uir-seg { margin: 0; }
.uir-row-control .uir-seg button { padding: 1px 6px; font-size: 11px; }
.uir-row-reset { width: 22px; height: 22px; }
.uir-input, .uir-select {
  min-width: 0; flex: 1; height: 24px; padding: 0 6px; border: 1px solid var(--uir-line); border-radius: 5px;
  background: #0e0f13; color: var(--uir-fg); font: 12px ui-monospace, SFMono-Regular, Menlo, monospace;
}
.uir-input::placeholder { color: var(--uir-mute); opacity: .8; }
.uir-token { flex: 0 0 56px; }
.uir-swatch { flex: none; width: 24px; height: 24px; padding: 0; border: 1px solid var(--uir-line); border-radius: 5px; background: none; cursor: pointer; }
.uir-style-foot {
  position: sticky; bottom: -10px; margin: 0 -10px -10px; padding: 8px 10px;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  border-top: 1px solid var(--uir-line); background: var(--uir-bg);
}
.uir-check { display: flex; align-items: center; gap: 6px; font-size: 12px; }
.uir-style-foot .uir-ghost { flex: none; padding: 4px 10px; white-space: nowrap; }
.uir-variant-area {
  position: fixed; z-index: 2147483644; pointer-events: none;
  border: 2px dashed #f5a524; border-radius: 6px; background: rgba(245,165,36,.05);
}
.uir-variant-area.is-empty { border-width: 2px 0 0; border-radius: 0; background: none; }
.uir-variant-area.is-hot { border-style: solid; background: rgba(245,165,36,.12); }
.uir-variant-badge {
  position: absolute; left: -2px; bottom: 100%; margin-bottom: 4px; pointer-events: auto;
  display: flex; align-items: center; gap: 4px; padding: 3px 4px 3px 8px; border-radius: 6px;
  background: #f5a524; color: #1b1300; box-shadow: 0 4px 12px rgba(0,0,0,.3); white-space: nowrap;
}
.uir-variant-badge.is-inside { bottom: auto; top: 4px; left: 4px; }
.uir-variant-area.is-empty .uir-variant-badge { bottom: auto; top: 4px; }
.uir-variant-badge code { font-weight: 600; margin-right: 2px; }
.uir-variant-badge small { font-size: 11px; opacity: .8; }
.uir-variant-badge button {
  padding: 1px 8px; border: 1px solid rgba(27,19,0,.35); border-radius: 4px; background: transparent;
  color: #1b1300 !important; font-size: 12px;
}
.uir-variant-badge button.is-on { background: #1b1300; color: #f5a524 !important; border-color: #1b1300; }
.uir-item-btn { border: 0; padding: 0; background: none; text-align: left; cursor: pointer; }
.uir-item-btn:hover span, .uir-item-btn:hover s { text-decoration-color: currentColor; }
.uir-pin, .uir-pin-inline {
  display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 5px;
  border-radius: 999px; background: #e5484d; color: #fff; font: 600 11px/1 ui-sans-serif, system-ui, sans-serif;
}
.uir-pin {
  position: fixed; z-index: 2147483645; border: 2px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,.35);
  cursor: pointer !important; transition: transform .1s;
}
.uir-pin:hover, .uir-pin.is-active { transform: scale(1.2); }
.uir-note-foot { display: flex; align-items: center; gap: 6px; }
.uir-note-foot .uir-meta { flex: 1; }
.uir-small { flex: none; padding: 4px 12px; font-size: 12px; }
.uir-danger { flex: none; padding: 4px 10px; font-size: 12px; color: #ff8a8f !important; border-color: rgba(229,72,77,.5); }
.uir-toast {
  position: fixed; z-index: 2147483646; background: var(--uir-bg);
  border: 1px solid var(--uir-line); box-shadow: 0 10px 30px rgba(0,0,0,.35);
}
.uir-fab {
  right: 16px; bottom: 16px; display: flex; flex-direction: row; align-items: center; gap: 8px;
  padding: 8px 14px; border-radius: 999px;
}
.uir-badge { min-width: 18px; padding: 0 5px; border-radius: 999px; background: var(--uir-accent); font-size: 11px; text-align: center; }
.uir-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--uir-mute); flex: none; }
.uir-dot.is-on, .is-on > .uir-dot { background: var(--uir-ok); box-shadow: 0 0 0 3px rgba(60,207,145,.25); }

.uir-style { z-index: 2147483647; max-height: min(640px, calc(100vh - 64px)); }
.uir-panel {
  right: 16px; bottom: 16px; width: 340px; max-width: calc(100vw - 32px);
  max-height: min(640px, calc(100vh - 32px));
  display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 12px; overflow: auto;
}
.uir-head { display: flex; align-items: center; justify-content: space-between; }
.uir-icon { width: 24px; height: 24px; border: 0; border-radius: 6px; background: transparent; color: var(--uir-mute) !important; flex: none; }
.uir-icon:hover { background: var(--uir-line); color: var(--uir-fg) !important; }
.uir-toggle {
  display: flex; align-items: center; gap: 8px; width: 100%; padding: 8px 10px;
  border: 1px solid var(--uir-line); border-radius: 8px; background: transparent;
}
.uir-toggle.is-on { border-color: var(--uir-ok); }
.uir-hint, .uir-empty { margin: 0; color: var(--uir-mute); font-size: 12px; }
.uir-h { display: flex; gap: 6px; align-items: center; margin: 8px 0 0; font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--uir-mute); }
.uir-h span { color: var(--uir-fg); }
.uir-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.uir-list li { display: flex; gap: 6px; align-items: flex-start; padding: 6px 8px; border-radius: 8px; background: rgba(255,255,255,.03); }
.uir-list li:hover { background: rgba(124,108,255,.12); }
.uir-item { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; word-break: break-word; }
.uir-item s { color: var(--uir-mute); }
.uir-item small, .uir-meta { color: var(--uir-mute); font-size: 11px; }
.uir-seg { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.uir-seg button { padding: 2px 10px; border: 1px solid var(--uir-line); border-radius: 6px; background: transparent; }
.uir-seg button.is-on { border-color: var(--uir-accent); background: var(--uir-accent); }
.uir-foot { display: flex; gap: 8px; margin-top: 8px; position: sticky; bottom: -12px; padding: 8px 0 0; background: var(--uir-bg); }
.uir-primary { flex: 1; padding: 8px; border: 0; border-radius: 8px; background: var(--uir-accent); font-weight: 600; }
.uir-ghost { padding: 8px 10px; border: 1px solid var(--uir-line); border-radius: 8px; background: transparent; }

.uir-box {
  position: fixed; z-index: 2147483645; pointer-events: none;
  border: 2px solid var(--uir-accent); border-radius: 4px; background: rgba(124,108,255,.08);
}
.uir-box.is-focus { border-color: var(--uir-ok); background: rgba(60,207,145,.1); }
.uir-box-label {
  position: absolute; left: -2px; bottom: 100%; margin-bottom: 2px; padding: 1px 6px; border-radius: 4px;
  background: var(--uir-accent); color: #fff; font-size: 11px; white-space: nowrap;
}
.uir-note {
  width: 320px; max-width: calc(100vw - 16px);
  display: flex; flex-direction: column; gap: 6px; padding: 10px; border-radius: 10px;
}
.uir-note textarea {
  min-height: 64px; resize: vertical; padding: 6px 8px; border: 1px solid var(--uir-line); border-radius: 6px;
  background: #0e0f13; color: var(--uir-fg); font: inherit;
}
.uir-toast { left: 50%; bottom: 20px; transform: translateX(-50%); max-width: min(560px, calc(100vw - 32px)); padding: 10px 14px; border-radius: 10px; }

html.uir-edit-mode, html.uir-edit-mode * { cursor: text; }
html.uir-edit-mode .uir-root * { cursor: auto; }
html.uir-edit-mode .uir-root button { cursor: pointer; }
.uir-editing { outline: 2px solid #3ccf91 !important; outline-offset: 2px; border-radius: 2px; cursor: text; }
`;
