/** UI レビューパネルの CSS。サイトの CSS と混ざらないよう、すべて kur- で始める */
export const PANEL_CSS = `
.kur-root, .kur-root * { box-sizing: border-box; }
.kur-root {
  --kur-bg: #16171d; --kur-fg: #ececf1; --kur-mute: #9a9cab; --kur-line: #2c2e38;
  --kur-accent: #7c6cff; --kur-ok: #3ccf91;
  font: 13px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Hiragino Sans", sans-serif;
  color: var(--kur-fg); letter-spacing: normal; text-align: left;
}
.kur-root button { font: inherit; color: inherit; cursor: pointer; }
.kur-root button:disabled { opacity: .4; cursor: default; }
.kur-root kbd, .kur-root code { font: 11px ui-monospace, SFMono-Regular, Menlo, monospace; }
.kur-root kbd { margin-left: auto; padding: 1px 6px; border: 1px solid var(--kur-line); border-radius: 4px; color: var(--kur-mute); }

.kur-fab, .kur-panel, .kur-note, .kur-style {
  position: fixed; z-index: 2147483646; max-height: min(640px, calc(100vh - 16px)); overflow: auto;
  display: flex; flex-direction: column; gap: 6px; padding: 10px; border-radius: 10px;
  background: var(--kur-bg); border: 1px solid var(--kur-line); box-shadow: 0 10px 30px rgba(0,0,0,.35);
}
.kur-group { margin: 0; padding: 6px 0 0; border: 0; border-top: 1px solid var(--kur-line); display: flex; flex-direction: column; gap: 4px; }
.kur-group legend { padding: 0 4px 0 0; color: var(--kur-mute); font-size: 11px; font-weight: 600; }
.kur-row { display: grid; grid-template-columns: 56px 1fr 22px; align-items: center; gap: 6px; }
.kur-row-label { color: var(--kur-mute); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kur-row.is-changed .kur-row-label { color: var(--kur-ok); font-weight: 600; }
.kur-row-control { display: flex; gap: 4px; align-items: center; min-width: 0; }
.kur-row-control .kur-seg { margin: 0; }
.kur-row-control .kur-seg button { padding: 1px 6px; font-size: 11px; }
.kur-row-reset { width: 22px; height: 22px; }
.kur-input, .kur-select {
  min-width: 0; flex: 1; height: 24px; padding: 0 6px; border: 1px solid var(--kur-line); border-radius: 5px;
  background: #0e0f13; color: var(--kur-fg); font: 12px ui-monospace, SFMono-Regular, Menlo, monospace;
}
.kur-input::placeholder { color: var(--kur-mute); opacity: .8; }
.kur-token { flex: 0 0 56px; }
.kur-swatch { flex: none; width: 24px; height: 24px; padding: 0; border: 1px solid var(--kur-line); border-radius: 5px; background: none; cursor: pointer; }
.kur-style-foot {
  position: sticky; bottom: -10px; margin: 0 -10px -10px; padding: 8px 10px;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  border-top: 1px solid var(--kur-line); background: var(--kur-bg);
}
.kur-check { display: flex; align-items: center; gap: 6px; font-size: 12px; }
.kur-style-foot .kur-ghost { flex: none; padding: 4px 10px; white-space: nowrap; }
.kur-variant-area {
  position: fixed; z-index: 2147483644; pointer-events: none;
  border: 2px dashed #f5a524; border-radius: 6px; background: rgba(245,165,36,.05);
}
.kur-variant-area.is-empty { border-width: 2px 0 0; border-radius: 0; background: none; }
.kur-variant-area.is-hot { border-style: solid; background: rgba(245,165,36,.12); }
.kur-variant-badge {
  position: absolute; left: -2px; bottom: 100%; margin-bottom: 4px; pointer-events: auto;
  display: flex; align-items: center; gap: 4px; padding: 3px 4px 3px 8px; border-radius: 6px;
  background: #f5a524; color: #1b1300; box-shadow: 0 4px 12px rgba(0,0,0,.3); white-space: nowrap;
}
.kur-variant-badge.is-inside { bottom: auto; top: 4px; left: 4px; }
.kur-variant-area.is-empty .kur-variant-badge { bottom: auto; top: 4px; }
.kur-variant-badge code { font-weight: 600; margin-right: 2px; }
.kur-variant-badge small { font-size: 11px; opacity: .8; }
.kur-variant-badge button {
  padding: 1px 8px; border: 1px solid rgba(27,19,0,.35); border-radius: 4px; background: transparent;
  color: #1b1300 !important; font-size: 12px;
}
.kur-variant-badge button.is-on { background: #1b1300; color: #f5a524 !important; border-color: #1b1300; }
.kur-item-btn { border: 0; padding: 0; background: none; text-align: left; cursor: pointer; }
.kur-item-btn:hover span, .kur-item-btn:hover s { text-decoration-color: currentColor; }
.kur-pin, .kur-pin-inline {
  display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 5px;
  border-radius: 999px; background: #e5484d; color: #fff; font: 600 11px/1 ui-sans-serif, system-ui, sans-serif;
}
.kur-pin {
  position: fixed; z-index: 2147483645; border: 2px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,.35);
  cursor: pointer !important; transition: transform .1s;
}
.kur-pin:hover, .kur-pin.is-active { transform: scale(1.2); }
.kur-note-foot { display: flex; align-items: center; gap: 6px; }
.kur-note-foot .kur-meta { flex: 1; }
.kur-small { flex: none; padding: 4px 12px; font-size: 12px; }
.kur-danger { flex: none; padding: 4px 10px; font-size: 12px; color: #ff8a8f !important; border-color: rgba(229,72,77,.5); }
.kur-toast {
  position: fixed; z-index: 2147483646; background: var(--kur-bg);
  border: 1px solid var(--kur-line); box-shadow: 0 10px 30px rgba(0,0,0,.35);
}
.kur-fab {
  right: 16px; bottom: 16px; display: flex; align-items: center; gap: 8px;
  padding: 8px 14px; border-radius: 999px;
}
.kur-badge { min-width: 18px; padding: 0 5px; border-radius: 999px; background: var(--kur-accent); font-size: 11px; text-align: center; }
.kur-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--kur-mute); flex: none; }
.kur-dot.is-on, .is-on > .kur-dot { background: var(--kur-ok); box-shadow: 0 0 0 3px rgba(60,207,145,.25); }

.kur-panel {
  right: 16px; bottom: 16px; width: 340px; max-height: min(640px, calc(100vh - 32px));
  display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 12px; overflow: auto;
}
.kur-head { display: flex; align-items: center; justify-content: space-between; }
.kur-icon { width: 24px; height: 24px; border: 0; border-radius: 6px; background: transparent; color: var(--kur-mute) !important; flex: none; }
.kur-icon:hover { background: var(--kur-line); color: var(--kur-fg) !important; }
.kur-toggle {
  display: flex; align-items: center; gap: 8px; width: 100%; padding: 8px 10px;
  border: 1px solid var(--kur-line); border-radius: 8px; background: transparent;
}
.kur-toggle.is-on { border-color: var(--kur-ok); }
.kur-hint, .kur-empty { margin: 0; color: var(--kur-mute); font-size: 12px; }
.kur-h { display: flex; gap: 6px; align-items: center; margin: 8px 0 0; font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--kur-mute); }
.kur-h span { color: var(--kur-fg); }
.kur-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.kur-list li { display: flex; gap: 6px; align-items: flex-start; padding: 6px 8px; border-radius: 8px; background: rgba(255,255,255,.03); }
.kur-list li:hover { background: rgba(124,108,255,.12); }
.kur-item { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; word-break: break-word; }
.kur-item s { color: var(--kur-mute); }
.kur-item small, .kur-meta { color: var(--kur-mute); font-size: 11px; }
.kur-seg { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.kur-seg button { padding: 2px 10px; border: 1px solid var(--kur-line); border-radius: 6px; background: transparent; }
.kur-seg button.is-on { border-color: var(--kur-accent); background: var(--kur-accent); }
.kur-foot { display: flex; gap: 8px; margin-top: 8px; position: sticky; bottom: -12px; padding: 8px 0 0; background: var(--kur-bg); }
.kur-primary { flex: 1; padding: 8px; border: 0; border-radius: 8px; background: var(--kur-accent); font-weight: 600; }
.kur-ghost { padding: 8px 10px; border: 1px solid var(--kur-line); border-radius: 8px; background: transparent; }

.kur-box {
  position: fixed; z-index: 2147483645; pointer-events: none;
  border: 2px solid var(--kur-accent); border-radius: 4px; background: rgba(124,108,255,.08);
}
.kur-box.is-focus { border-color: var(--kur-ok); background: rgba(60,207,145,.1); }
.kur-box-label {
  position: absolute; left: -2px; bottom: 100%; margin-bottom: 2px; padding: 1px 6px; border-radius: 4px;
  background: var(--kur-accent); color: #fff; font-size: 11px; white-space: nowrap;
}
.kur-note { width: 320px; display: flex; flex-direction: column; gap: 6px; padding: 10px; border-radius: 10px; }
.kur-note textarea {
  min-height: 64px; resize: vertical; padding: 6px 8px; border: 1px solid var(--kur-line); border-radius: 6px;
  background: #0e0f13; color: var(--kur-fg); font: inherit;
}
.kur-toast { left: 50%; bottom: 20px; transform: translateX(-50%); max-width: min(560px, calc(100vw - 32px)); padding: 10px 14px; border-radius: 10px; }

html.kur-edit-mode, html.kur-edit-mode * { cursor: text; }
html.kur-edit-mode .kur-root * { cursor: auto; }
html.kur-edit-mode .kur-root button { cursor: pointer; }
.kur-editing { outline: 2px solid #3ccf91 !important; outline-offset: 2px; border-radius: 2px; cursor: text; }
`;
