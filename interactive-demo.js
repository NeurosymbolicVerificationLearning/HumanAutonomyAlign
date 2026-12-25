(() => {
  const players = [document.getElementById('scenario-video'), document.getElementById('next-scenario-video')];
  const status = document.getElementById('demo-status');
  const scenarios = [...document.querySelectorAll('[data-scenario]')];
  const responses = [...document.querySelectorAll('[data-response]')];
  const styleValue = document.getElementById('driving-style-value');
  const styleLabels = { default: 'Default', aggressive: 'Earlier passing', conservative: 'More cautious' };
  const scenarioClips = {
    '1': { folder: 'mountain-loop', version: '20261214-20s' },
    '2': { folder: 'city-highway-rain', version: '20261214-rain' }
  };
  let activePlayer = 0;
  let scenario = '1';
  let segment = 1;
  let currentStyle = 'default';
  let drivingStyle = 'default';
  let playbackVersion = 0;

  // Both segments of a scenario/style pair share one illustrative embedding.
  const trajectories = {
    1: { aggressive: [38, 49], default: [165, 91], conservative: [40, 184] },
    2: { aggressive: [95, 29], default: [180, 150], conservative: [98, 226] }
  };
  const initialPreference = [132, 128];
  let preference = initialPreference;
  const points = document.getElementById('trajectory-points');
  const ring = document.getElementById('current-trajectory');
  const star = document.getElementById('user-vector');

  for (const [id, candidates] of Object.entries(trajectories)) {
    for (const [x, y] of Object.values(candidates)) {
      const point = document.createElementNS(points.namespaceURI, 'circle');
      point.setAttribute('class', id === '1' ? 'mountain' : 'rain');
      point.setAttribute('cx', x);
      point.setAttribute('cy', y);
      point.setAttribute('r', 8);
      points.append(point);
    }
  }

  function nearestStyle() {
    const candidates = trajectories[scenario];
    const distance = ([x, y]) => Math.hypot(x - preference[0], y - preference[1]);
    return Object.keys(candidates).reduce((best, style) =>
      distance(candidates[style]) < distance(candidates[best]) ? style : best);
  }

  function renderMap() {
    const [x, y] = trajectories[scenario][currentStyle];
    ring.setAttribute('cx', x);
    ring.setAttribute('cy', y);
    star.style.transform = `translate(${preference[0]}px, ${preference[1]}px)`;
  }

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
    renderMap();
    styleValue.textContent = styleLabels[currentStyle];
  }

  function clearResponse() {
    responses.forEach(button => button.setAttribute('aria-pressed', 'false'));
    status.textContent = '';
  }

  function playClip(player) {
    const version = ++playbackVersion;
    player.play().catch(error => {
      if (version === playbackVersion && error.name !== 'AbortError') {
        status.textContent = 'Automatic playback is unavailable.';
      }
    });
  }

  function selectScenario(nextScenario) {
    scenario = nextScenario;
    drivingStyle = nearestStyle();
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
    playClip(player);
  }

  players.forEach(player => {
    player.addEventListener('ended', () => {
      if (player !== players[activePlayer]) return;
      player.hidden = true;
      activePlayer = 1 - activePlayer;
      segment = segment === 1 ? 2 : 1;
      currentStyle = drivingStyle;
      const next = players[activePlayer];
      next.currentTime = 0;
      next.hidden = false;
      renderStyle();
      status.textContent = '';
      playClip(next);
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
    const choice = { B: 'aggressive', C: 'conservative' }[button.dataset.response] || currentStyle;
    const target = trajectories[scenario][choice];
    // Keep some prior evidence while moving toward the requested trajectory.
    preference = preference.map((value, i) => value + .76 * (target[i] - value));
    drivingStyle = nearestStyle();
    responses.forEach(response => response.setAttribute('aria-pressed', String(response === button)));
    renderStyle();
    prepareNext();
    status.textContent = drivingStyle === currentStyle
      ? `Keeping the ${styleLabels[currentStyle].toLowerCase()} driving style.`
      : `${styleLabels[drivingStyle]} driving starts in the next segment.`;
  }));
  document.getElementById('reset-demo').addEventListener('click', () => {
    preference = initialPreference;
    selectScenario(scenario);
    status.textContent = 'Demo reset.';
  });

  renderMap();
  players[0].dataset.clip = clipPath(1, 'default');
  prepareNext();
  playClip(players[0]);
})();
