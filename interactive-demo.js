(() => {
  const players = [document.getElementById('scenario-video'), document.getElementById('next-scenario-video')];
  const status = document.getElementById('demo-status');
  const scenarios = [...document.querySelectorAll('[data-scenario]')];
  const responses = [...document.querySelectorAll('[data-response]')];
  const styleValue = document.getElementById('driving-style-value');
  const queuedStyle = document.getElementById('queued-style');
  const history = document.getElementById('preference-history');
  const styleLabels = { default: 'Default', aggressive: 'Aggressive', conservative: 'Conservative' };
  const scenarioClips = {
    '1': { folder: 'mountain-loop', version: '20261214-20s' },
    '2': { folder: 'city-highway-rain', version: '20261214-rain' }
  };
  let activePlayer = 0;
  let scenario = '1';
  let segment = 1;
  let currentStyle = 'default';
  let drivingStyle = 'default';
  let selectionCount = 0;
  let playbackVersion = 0;

  function clipPath(part, style) {
    const { folder, version } = scenarioClips[scenario];
    return `videos/${folder}/segment_0${part}_${style}.mp4?v=${version}`;
  }

  function setClip(player, part, style) {
    const path = clipPath(part, style);
    if (player.dataset.clip === path && !player.error) return;
    player.dataset.clip = path;
    player.src = path;
    player.setAttribute('aria-label', `Scenario ${scenario}, segment ${part}, ${styleLabels[style]} driving style`);
    player.load();
  }

  function prepareNext() {
    setClip(players[1 - activePlayer], segment === 1 ? 2 : 1, drivingStyle);
  }

  function renderStyle() {
    styleValue.textContent = styleLabels[currentStyle];
    queuedStyle.hidden = drivingStyle === currentStyle;
    queuedStyle.textContent = `${styleLabels[drivingStyle]} · next segment`;
  }

  function recordSelection(button, previous) {
    if (selectionCount === 0) history.replaceChildren();
    selectionCount += 1;
    const entry = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = `${selectionCount}. ${button.textContent.trim()}`;
    const change = document.createElement('span');
    change.className = 'state-change';
    change.textContent = previous === drivingStyle
      ? `${styleLabels[drivingStyle]} (unchanged)`
      : `${styleLabels[previous]} → ${styleLabels[drivingStyle]} (next segment)`;
    entry.append(label, change);
    history.prepend(entry);
    history.scrollTop = 0;
  }

  function clearResponse() {
    responses.forEach(button => button.setAttribute('aria-pressed', 'false'));
    status.textContent = '';
  }

  function selectScenario(nextScenario) {
    playbackVersion += 1;
    scenario = nextScenario;
    players.forEach(player => { player.pause(); player.hidden = true; });
    activePlayer = 0;
    segment = 1;
    currentStyle = drivingStyle;
    const player = players[activePlayer];
    setClip(player, segment, currentStyle);
    player.currentTime = 0;
    player.hidden = false;
    prepareNext();
    scenarios.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.scenario === scenario)));
    clearResponse();
    renderStyle();
  }

  players.forEach(player => {
    player.addEventListener('ended', () => {
      if (player !== players[activePlayer]) return;
      playbackVersion += 1;
      const version = playbackVersion;
      player.hidden = true;
      activePlayer = 1 - activePlayer;
      segment = segment === 1 ? 2 : 1;
      currentStyle = drivingStyle;
      const next = players[activePlayer];
      next.currentTime = 0;
      next.hidden = false;
      renderStyle();
      status.textContent = '';
      next.play().catch(() => {
        if (version === playbackVersion) status.textContent = 'Press play to continue.';
      });
      prepareNext();
    });
    player.addEventListener('error', () => {
      status.textContent = 'A video could not load. Try Reset to reload the demo.';
    });
  });

  scenarios.forEach(button => button.addEventListener('click', () => {
    if (button.dataset.scenario !== scenario) selectScenario(button.dataset.scenario);
  }));
  responses.forEach(button => button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    const previous = drivingStyle;
    drivingStyle = { B: 'aggressive', C: 'conservative' }[button.dataset.response] || currentStyle;
    recordSelection(button, previous);
    responses.forEach(response => response.setAttribute('aria-pressed', String(response === button)));
    renderStyle();
    prepareNext();
    status.textContent = drivingStyle === currentStyle
      ? `Keeping the ${styleLabels[currentStyle].toLowerCase()} driving style.`
      : `${styleLabels[drivingStyle]} driving starts in the next segment.`;
  }));
  document.getElementById('reset-demo').addEventListener('click', () => {
    drivingStyle = 'default';
    selectScenario(scenario);
    selectionCount = 0;
    const entry = document.createElement('li');
    entry.textContent = 'No selections yet.';
    history.replaceChildren(entry);
    status.textContent = 'Demo reset.';
  });

  players[0].dataset.clip = clipPath(1, 'default');
  prepareNext();
})();
