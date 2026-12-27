(() => {
  const { api, ACTIONS, DEFAULT_BINDINGS, comboFromEvent, loadBindings } = globalThis.IGB;

  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  const VOLUME_STEP = 0.05;
  const SEEK_SECONDS = 5;

  // Instagram's buttons can only be told apart by their localized aria-label.
  // Add your language here if a button is not found.
  const LABELS = {
    next: ['next', 'avançar', 'próximo', 'seguinte', 'siguiente'],
    previous: ['previous', 'go back', 'voltar', 'anterior', 'atrás'],
    audio: [
      'audio is muted', 'audio is playing', 'toggle audio',
      'áudio desativado', 'o áudio está desativado', 'o áudio está sendo reproduzido',
      'ativar ou desativar áudio', 'alternar áudio',
      'el audio está silenciado', 'se está reproduciendo el audio', 'activar o desactivar audio',
    ],
  };

  let bindings = { ...DEFAULT_BINDINGS };
  let speed = 1;
  let volume = null; // null until the user changes it
  let muted = null; // only set when Instagram's own mute button could not be used

  loadBindings().then((b) => { bindings = b; });
  api.storage.local.get('volume').then((s) => { volume = s.volume ?? null; });
  api.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.bindings) {
      bindings = { ...DEFAULT_BINDINGS, ...changes.bindings.newValue };
    }
  });

  // ---- Finding things on the page ----

  function visibleArea(el) {
    const r = el.getBoundingClientRect();
    const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0);
    const h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    return w > 0 && h > 0 ? w * h : 0;
  }

  function distanceFromCenter(el) {
    const r = el.getBoundingClientRect();
    return Math.abs((r.top + r.bottom) / 2 - innerHeight / 2);
  }

  function openDialog() {
    return [...document.querySelectorAll('[role="dialog"]')].filter(visibleArea).pop() ?? null;
  }

  // The video the user is looking at: the most visible one, ties going to the most central.
  function activeVideo() {
    const root = openDialog() ?? document;
    return [...root.querySelectorAll('video')]
      .filter(visibleArea)
      .sort((a, b) => visibleArea(b) - visibleArea(a) || distanceFromCenter(a) - distanceFromCenter(b))[0] ?? null;
  }

  function buttonsLabelled(root, labels) {
    return [...root.querySelectorAll('[aria-label]')]
      .filter((el) => labels.includes(el.getAttribute('aria-label').trim().toLowerCase()))
      .map((el) => el.closest('button, [role="button"]'))
      .filter((button) => button && visibleArea(button));
  }

  // The mute button is overlaid on its video, so search outwards from the video
  // and stop before reaching a container that holds other videos too.
  function muteButtonFor(video) {
    for (let el = video.parentElement; el && el !== document.body; el = el.parentElement) {
      if (el.querySelectorAll('video').length > 1) break;
      const [button] = buttonsLabelled(el, LABELS.audio);
      if (button) return button;
    }
    return null;
  }

  // ---- Feedback ----

  let toastEl = null;
  let toastTimer = null;
  let seekRun = null; // seconds skipped by consecutive presses while the toast is up

  function toast(text) {
    seekRun = null; // any other message ends the run
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'igb-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.style.cssText =
        'position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:2147483647;' +
        'padding:8px 16px;border-radius:8px;background:rgba(0,0,0,.8);color:#fff;' +
        'font:600 14px system-ui,sans-serif;pointer-events:none;';
    }
    toastEl.textContent = text;
    document.documentElement.append(toastEl);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.remove();
      seekRun = null;
    }, 900);
  }

  // ---- Progress bar ----

  const BAR_INSET = 8; // distance from the video's sides and bottom
  const BAR_HEIGHT = 4;

  const bar = document.createElement('div');
  bar.id = 'igb-progress';
  bar.setAttribute('aria-hidden', 'true');
  bar.style.cssText =
    `position:absolute;height:${BAR_HEIGHT}px;border-radius:${BAR_HEIGHT}px;z-index:2;` +
    'background:rgba(255,255,255,.3);box-shadow:0 1px 4px rgba(0,0,0,.45);pointer-events:none;';

  // The gradient spans the whole bar and is uncovered as the video plays.
  const barFill = document.createElement('div');
  barFill.style.cssText =
    'height:100%;border-radius:inherit;' +
    'background:linear-gradient(90deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5);';

  const barKnob = document.createElement('div');
  barKnob.style.cssText =
    'position:absolute;top:50%;width:10px;height:10px;border-radius:50%;background:#fff;' +
    'box-shadow:0 0 4px rgba(0,0,0,.5);transform:translate(-50%,-50%);';

  bar.append(barFill, barKnob);

  // Runs every frame, so the bar moves smoothly and follows the video while
  // the page scrolls or resizes. Browsers pause it in background tabs.
  function drawProgress() {
    requestAnimationFrame(drawProgress);
    const video = activeVideo();
    // Live videos and videos still loading have no length to measure against.
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
      bar.remove();
      return;
    }

    // Next to the video, so that whatever covers the video covers the bar too.
    if (bar.parentElement !== video.parentElement) video.after(bar);
    bar.style.left = `${video.offsetLeft + BAR_INSET}px`;
    bar.style.top = `${video.offsetTop + video.offsetHeight - BAR_INSET - BAR_HEIGHT}px`;
    bar.style.width = `${Math.max(0, video.offsetWidth - 2 * BAR_INSET)}px`;

    const percent = Math.min(100, (video.currentTime / video.duration) * 100);
    barFill.style.clipPath = `inset(0 ${100 - percent}% 0 0 round ${BAR_HEIGHT}px)`;
    barKnob.style.left = `${percent}%`;
  }
  requestAnimationFrame(drawProgress);

  // ---- Playback actions ----

  function playPause(video) {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }

  function seek(video, direction) {
    const end = Number.isFinite(video.duration) ? video.duration : Infinity;
    video.currentTime = Math.max(0, Math.min(end, video.currentTime + direction * SEEK_SECONDS));
    // A new video or a change of direction starts counting again.
    const continues = seekRun?.video === video && seekRun.direction === direction;
    const total = (continues ? seekRun.total : 0) + SEEK_SECONDS;
    toast(`${direction > 0 ? '+' : '−'}${total}s`);
    seekRun = { video, direction, total };
  }

  function changeSpeed(video, direction) {
    const i = SPEEDS.indexOf(speed);
    speed = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + direction))];
    video.playbackRate = speed;
    toast(`Speed ${speed}×`);
  }

  function toggleMute(video) {
    const before = video.muted;
    muteButtonFor(video)?.click();
    if (video.muted !== before) {
      muted = null;
      toast(video.muted ? 'Muted' : 'Unmuted');
      return;
    }
    // Instagram may update the video a moment after the click, so check again.
    setTimeout(() => {
      if (video.muted === before) video.muted = muted = !before;
      toast(video.muted ? 'Muted' : 'Unmuted');
    }, 100);
  }

  function changeVolume(video, direction) {
    const current = video.muted ? 0 : video.volume;
    volume = Math.round(Math.max(0, Math.min(1, current + direction * VOLUME_STEP)) * 100) / 100;
    if (direction > 0 && video.muted) toggleMute(video);
    video.volume = volume;
    api.storage.local.set({ volume });
    toast(`Volume ${Math.round(volume * 100)}%`);
  }

  // Instagram creates and recycles <video> elements while you scroll,
  // so the chosen speed and volume are applied again whenever one starts.
  function applySettings(e) {
    const video = e.target;
    if (!(video instanceof HTMLVideoElement)) return;
    if (video.playbackRate !== speed) video.playbackRate = speed;
    if (volume !== null) video.volume = volume;
    if (muted !== null) video.muted = muted;
  }
  document.addEventListener('loadeddata', applySettings, true);
  document.addEventListener('play', applySettings, true);

  // Instagram also resets the volume of a video that is already playing, such as
  // when it loops, which fires neither event above. Put the chosen one back.
  document.addEventListener('volumechange', (e) => {
    const video = e.target;
    if (!(video instanceof HTMLVideoElement)) return;
    if (volume !== null && video.volume !== volume) video.volume = volume;
  }, true);

  // A real click may be on Instagram's mute button: stop overriding its choice.
  document.addEventListener('click', (e) => { if (e.isTrusted) muted = null; }, true);

  // ---- Navigation ----

  function scrollToSibling(direction) {
    const videos = [...document.querySelectorAll('video')];
    const articles = [...document.querySelectorAll('article')];
    const onReels = location.pathname.startsWith('/reels');
    const items = (onReels || !articles.length ? videos : articles)
      .filter((el) => el.getBoundingClientRect().height > 0);

    let current = -1;
    items.forEach((el, i) => {
      if (current < 0 || distanceFromCenter(el) < distanceFromCenter(items[current])) current = i;
    });

    const target = items[current + direction];
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    else window.scrollBy({ top: direction * innerHeight * 0.85, behavior: 'smooth' });
  }

  function navigate(direction) {
    const labels = direction > 0 ? LABELS.next : LABELS.previous;

    if (location.pathname.startsWith('/stories/')) {
      buttonsLabelled(document, labels)[0]?.click();
      return;
    }

    const dialog = openDialog();
    if (dialog) {
      // The arrows that change post sit outside the <article>; the ones inside
      // it page through a carousel.
      const buttons = buttonsLabelled(dialog, labels);
      (buttons.find((b) => !b.closest('article')) ?? buttons[0])?.click();
      return;
    }

    scrollToSibling(direction);
  }

  // ---- Keyboard ----

  const videoActions = {
    playPause,
    seekForward: (v) => seek(v, 1),
    seekBackward: (v) => seek(v, -1),
    speedUp: (v) => changeSpeed(v, 1),
    speedDown: (v) => changeSpeed(v, -1),
    mute: toggleMute,
    volumeUp: (v) => changeVolume(v, 1),
    volumeDown: (v) => changeVolume(v, -1),
  };

  function isTyping(el) {
    return el instanceof Element &&
      (el.isContentEditable || el.closest('input, textarea, select, [role="textbox"]') !== null);
  }

  const swallowed = new Set(); // physical keys whose keyup Instagram must not see either

  // A clicked button keeps the focus, so focus alone doesn't tell that the user
  // means to press it with the keyboard.
  let tabbing = false;
  document.addEventListener('pointerdown', (e) => { if (e.isTrusted) tabbing = false; }, true);

  function onKeyDown(e) {
    if (e.isComposing) return;
    if (e.key === 'Tab') tabbing = true;
    const target = e.composedPath()[0];
    if (isTyping(target)) return;

    const combo = comboFromEvent(e);
    const action = ACTIONS.find((a) => bindings[a.id] === combo);
    if (!combo || !action) return;

    // Leave Space and Enter to a button or link reached with Tab, so keyboard navigation keeps working.
    if (tabbing && (combo === 'Space' || combo === 'Enter') && target.closest?.('button, a, [role="button"], [role="link"]')) {
      return;
    }

    let run;
    if (action.id === 'next') run = () => navigate(1);
    else if (action.id === 'previous') run = () => navigate(-1);
    else {
      const video = activeVideo();
      if (!video) return; // no video: the key keeps its normal behaviour
      run = () => videoActions[action.id](video);
    }

    e.preventDefault();
    e.stopImmediatePropagation();
    swallowed.add(e.code);
    if (!e.repeat || action.repeatable) run();
  }

  function onKeyUp(e) {
    if (!swallowed.delete(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  // Capture phase on window, registered at document_start, so these run before Instagram's handlers.
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
})();
