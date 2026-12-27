(() => {
  const { api, ACTIONS, DEFAULT_BINDINGS, comboFromEvent, loadBindings } = globalThis.IGB;
  const rows = document.getElementById('rows');
  const message = document.getElementById('message');

  let bindings = { ...DEFAULT_BINDINGS };
  let recording = null; // id of the action waiting for a key
  const buttons = {};

  function render() {
    for (const { id, label } of ACTIONS) {
      const text = recording === id ? 'Press a key…' : bindings[id] || 'Disabled';
      buttons[id].textContent = text;
      buttons[id].setAttribute('aria-label', `${label}: ${text}`);
    }
  }

  async function save(note) {
    await api.storage.sync.set({ bindings });
    message.textContent = note;
  }

  for (const { id, label } of ACTIONS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = id;
    button.addEventListener('click', () => {
      recording = id;
      message.textContent = '';
      render();
    });
    button.addEventListener('blur', () => {
      if (recording === id) { recording = null; render(); }
    });
    // Firefox and macOS do not focus buttons on click, which would break blur.
    button.addEventListener('mousedown', (e) => { e.preventDefault(); button.focus(); });
    buttons[id] = button;

    const row = rows.insertRow();
    row.insertCell().textContent = label;
    row.insertCell().append(button);
  }

  window.addEventListener('keydown', (e) => {
    if (!recording) return;
    // Tab moves focus away, which cancels recording.
    if (e.key === 'Tab') return;
    e.preventDefault();

    const combo = e.key === 'Backspace' ? '' : comboFromEvent(e);
    if (combo === null) return; // a modifier on its own: keep waiting

    const id = recording;
    recording = null;
    if (e.key !== 'Escape') {
      const taken = ACTIONS.find((a) => a.id !== id && combo && bindings[a.id] === combo);
      if (taken) bindings[taken.id] = '';
      bindings[id] = combo;
      save(taken ? `Saved. “${taken.label}” is now disabled.` : 'Saved.');
    }
    render();
  }, true);

  // Stops Space/Enter from clicking the button again right after being recorded.
  window.addEventListener('keyup', (e) => { if (e.key === ' ') e.preventDefault(); }, true);

  document.getElementById('reset').addEventListener('click', () => {
    bindings = { ...DEFAULT_BINDINGS };
    recording = null;
    render();
    save('Defaults restored.');
  });

  loadBindings().then((b) => { bindings = b; render(); });
  render();
})();
