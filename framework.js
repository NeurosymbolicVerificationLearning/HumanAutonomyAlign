const stages = document.querySelector('.framework-stages');
const buttons = [...stages.querySelectorAll('button')];
const panels = buttons.map((button) => document.getElementById(button.getAttribute('aria-controls')));
const diagram = document.querySelector('.framework-visual');
const caption = document.getElementById('framework-caption');
const previous = document.getElementById('framework-prev');
const next = document.getElementById('framework-next');
const play = document.getElementById('framework-play');
const restart = document.getElementById('framework-reset');
const progress = document.getElementById('framework-progress');
const captions = [
  'Candidate passing trajectories',
  'Score each candidate for this driver',
  'Select a trajectory that passes the safety filter',
  'A braking intervention provides ambiguous feedback',
  'Preference evidence updates the driver model',
  'If uncertainty remains, decide whether to ask',
];

let current = 0;
let timer = null;

function stopPlayback() {
  window.clearInterval(timer);
  timer = null;
  play.textContent = 'Play';
}

function showStage(index) {
  current = index;
  panels.forEach((panel, position) => {
    panel.hidden = position !== index;
  });
  buttons.forEach((button, position) => {
    if (position === index) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  diagram.dataset.stage = panels[index].id;
  caption.textContent = captions[index];
  progress.textContent = `${index + 1} / ${panels.length}`;
  previous.disabled = index === 0;
  next.disabled = index === panels.length - 1;
}

function goToStage(index) {
  stopPlayback();
  showStage(index);
}

buttons.forEach((button, index) => button.addEventListener('click', () => goToStage(index)));
previous.addEventListener('click', () => goToStage(current - 1));
next.addEventListener('click', () => goToStage(current + 1));
restart.addEventListener('click', () => goToStage(0));
play.addEventListener('click', () => {
  if (timer !== null) {
    stopPlayback();
    return;
  }
  if (next.disabled) showStage(0);
  play.textContent = 'Pause';
  timer = window.setInterval(() => {
    showStage(current + 1);
    if (next.disabled) stopPlayback();
  }, 5000);
});

showStage(0);
stages.hidden = false;
diagram.hidden = false;
document.querySelector('.framework-controls').hidden = false;
