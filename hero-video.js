const video = document.getElementById('hero-video');
const control = document.querySelector('.hero-control');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

function updateControl() {
  control.textContent = video.paused ? 'Play video' : 'Pause video';
}

function playVideo() {
  video.play().catch(updateControl);
}

video.removeAttribute('controls');
video.addEventListener('play', updateControl);
video.addEventListener('pause', updateControl);
control.addEventListener('click', () => {
  if (video.paused) {
    playVideo();
  } else {
    video.pause();
  }
});

motion.addEventListener('change', () => {
  if (motion.matches) video.pause();
});

control.hidden = false;
if (!motion.matches) playVideo();
