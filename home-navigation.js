const header = document.querySelector('.site-header');
const navigation = [...header.querySelectorAll('nav a')];
const presentMode = document.getElementById('present-mode');
const main = document.querySelector('main');
const stops = [...main.querySelectorAll('.scroll-stop')];
const tolerance = 4;
const interactive = 'a, button, input, select, textarea, label, summary, video[controls], audio[controls], [contenteditable], [role="button"], [role="tab"]';

function updateActiveLink() {
  const top = header.getBoundingClientRect().bottom + tolerance;
  const current = navigation.findLast((link) => {
    const section = document.getElementById(link.hash.slice(1));
    return section.getBoundingClientRect().top <= top;
  }) ?? navigation[0];

  for (const link of navigation) {
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

main.addEventListener('click', (event) => {
  if (!presentMode.checked) return;
  if (event.defaultPrevented || event.detail === 0 || event.target.closest(interactive)) return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!window.getSelection().isCollapsed) return;

  const top = header.getBoundingClientRect().bottom + tolerance;
  const next = stops.find((stop) => stop.getBoundingClientRect().top > top);
  next?.scrollIntoView({ block: 'start' });
});

window.addEventListener('scroll', updateActiveLink, { passive: true });
window.addEventListener('pageshow', updateActiveLink);
presentMode.closest('label').hidden = false;
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
  updateActiveLink();
}).observe(header);
updateActiveLink();
