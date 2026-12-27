// Loaded by both the content script and the options page.
globalThis.IGB = (() => {
  const api = globalThis.browser ?? globalThis.chrome;

  const ACTIONS = [
    { id: 'playPause', label: 'Play / pause', defaultKey: 'Space' },
    { id: 'next', label: 'Next reel / post / story', defaultKey: 'j' },
    { id: 'previous', label: 'Previous reel / post / story', defaultKey: 'k' },
    { id: 'seekForward', label: 'Forward 5 seconds', defaultKey: 'l', repeatable: true },
    { id: 'seekBackward', label: 'Back 5 seconds', defaultKey: 'h', repeatable: true },
    { id: 'speedUp', label: 'Speed up', defaultKey: 'Shift+l', repeatable: true },
    { id: 'speedDown', label: 'Speed down', defaultKey: 'Shift+h', repeatable: true },
    { id: 'mute', label: 'Mute / unmute', defaultKey: 'm' },
    { id: 'volumeUp', label: 'Volume up', defaultKey: 'Shift+k', repeatable: true },
    { id: 'volumeDown', label: 'Volume down', defaultKey: 'Shift+j', repeatable: true },
  ];

  const DEFAULT_BINDINGS = Object.fromEntries(ACTIONS.map((a) => [a.id, a.defaultKey]));

  // Turns a keydown event into a string such as "j", "Shift+k" or "Ctrl+Alt+m".
  // Returns null for events that are not a usable hotkey.
  function comboFromEvent(e) {
    if (['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'Dead', 'Unidentified'].includes(e.key)) {
      return null;
    }
    let key = e.key === ' ' ? 'Space' : e.key;
    const isSymbol = key.length === 1 && key.toLowerCase() === key.toUpperCase();
    if (key.length === 1) key = key.toLowerCase();

    const parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.metaKey) parts.push('Meta');
    // Symbols such as ">" already reflect Shift in the character itself.
    if (e.shiftKey && !isSymbol) parts.push('Shift');
    parts.push(key);
    return parts.join('+');
  }

  async function loadBindings() {
    const { bindings } = await api.storage.sync.get('bindings');
    return { ...DEFAULT_BINDINGS, ...bindings };
  }

  return { api, ACTIONS, DEFAULT_BINDINGS, comboFromEvent, loadBindings };
})();
