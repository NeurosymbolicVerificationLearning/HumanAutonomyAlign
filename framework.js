const get = id => document.getElementById(id);
const slides = [...document.querySelectorAll('main section')];
const menu = document.querySelector('select');
slides.forEach((slide, index) => menu.add(new Option(slide.querySelector('small').textContent, index)));
const header = document.querySelector('.site-header');
const controls = document.querySelector('.bar');
function measureBars() {
  document.body.style.setProperty('--header', header.getBoundingClientRect().height + 'px');
  document.body.style.setProperty('--controls', controls.getBoundingClientRect().height + 'px');
}
const barObserver = new ResizeObserver(measureBars);
barObserver.observe(header);
barObserver.observe(controls);
measureBars();

function syncMenu() {
  const top = header.getBoundingClientRect().bottom;
  const distances = slides.map(slide => Math.abs(slide.getBoundingClientRect().top - top));
  menu.selectedIndex = Math.max(0, distances.indexOf(Math.min(...distances)));
  if (window.innerHeight + scrollY >= document.documentElement.scrollHeight - 1) menu.selectedIndex = slides.length - 1;
  get('prev').disabled = menu.selectedIndex === 0;
  get('next').disabled = menu.selectedIndex === slides.length - 1;
}
function go(offset) {
  slides[menu.selectedIndex + offset]?.scrollIntoView();
}
menu.onchange = () => go(0);
get('prev').onclick = () => go(-1);
get('next').onclick = () => go(1);
addEventListener('keydown', event => {
  if (event.target === menu || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === 'ArrowRight') go(1);
  if (event.key === 'ArrowLeft') go(-1);
});
addEventListener('scroll', syncMenu);
addEventListener('resize', syncMenu);
syncMenu();

const icons = {
  camera:'M3 6h12v12H3z M15 10l6-3v10l-6-3',
  model:'M12 2L2 7l10 5 10-5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  paths:'M12 22V11L4 3M4 9V3h6M12 11l8-8M14 3h6v6',
  choice:'M2 4h8v16H2zM14 4h8v16h-8zM4 11l2 2 2-3',
  map:'M3 3v18h18M7 13h2v2H7zM12 6h2v2h-2zM17 11h2v2h-2z',
  user:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0 -8 0M4 21a8 7 0 0 1 16 0',
  match:'M3 5h18M3 12h13M3 19h8',
  safety:'M12 2l9 4v6q-1 7-9 10-8-3-9-10V6zM8 12l3 3 5-6',
  car:'M3 17v-6l3-6h12l3 6v6zM3 11h18M6 17v3M18 17v3M6 14h2M16 14h2',
  speech:'M3 3h18v14H10l-6 5v-5H3zM7 8h10M7 12h6',
  update:'M4 10a8 8 0 1 1 2 8M4 4v6h6M9 13l2 2 5-5'
};
const colors = ['#50625b','#225b49','#a24b18','#255c97'];
const offline = [
  ['camera','Perception','Camera + LiDAR',0],
  ['model','Driving model','Encode and decode',0],
  ['paths','Two plans','Pass or follow',0],
  ['choice','User choices','Compare A and B',2],
  ['map','Contrastive training','Scene + plans + choices',1],
  ['model','Shared projector','Map each plan',1],
  ['user','User vectors','One per participant',2],
  ['match','Population prior','Start for new users',1]
];
const online = [
  ['car','Driving model','Scene and plans',0],
  ['map','Frozen projector','Map A and B',1],
  ['match','Rank plans','Use the user vector',1],
  ['safety','Safety filter','Check feasibility',3],
  ['car','Execute','Stay in lane',0],
  ['speech','Driver request','“Please pass.”',2],
  ['choice','Identify cause','Preference likely',2],
  ['update','Update vector','Favor passing',2]
];
function pipeline(isOnline) {
  const steps = isOnline ? online : offline;
  get('online').setAttribute('aria-pressed', isOnline);
  get('offline').setAttribute('aria-pressed', !isOnline);
  get('summary').textContent = isOnline
    ? 'Rank the plans, check safety and use feedback to personalize the next choice.'
    : 'Learn a shared preference map from many users’ choices between two plans.';
  get('legend').innerHTML = ['Driving model','Preference model','Human feedback','Safety check']
    .slice(0,isOnline ? 4 : 3).map((label,i)=>`<span style="color:${colors[i]}">${label}</span>`).join('');
  const nodes = steps.map(([icon,label,detail,c],i)=>{
    const x = 5 + (i<4 ? i : 7-i)*255;
    const y = i<4 ? 4 : 181;
    const arrow = i<3 ? 'M225 65h24' : i===3 ? 'M112 133v38' : i<7 ? 'M-4 65h-22' :
      isOnline ? 'M112 -4v-21H622v-16' : '';
    return `<g transform="translate(${x} ${y})"><g class="step">
      <rect width="220" height="130" rx="16" fill="${['#eff2f1','#e3f2eb','#fff0e2','#e7f1fc'][c]}"/>
      <path transform="translate(92 13) scale(1.5)" d="${icons[icon]}" fill="none" stroke="${colors[c]}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/>
      <text x="110" y="78" fill="${colors[c]}" font-size="20" font-weight="700">${label}</text>
      <text x="110" y="105" fill="#42564d" font-size="16.5">${detail}</text>
      ${arrow ? `<path d="${arrow}" fill="none" stroke="#70887d" stroke-width="2" marker-end="url(#tip)"/>` : ''}
    </g></g>`;
  }).join('');
  get('pipeline').innerHTML = `<svg viewBox="0 0 995 316" text-anchor="middle" role="img" aria-label="${steps.map(s=>s[1]+' '+s[2]).join(', ')}">
    <defs><marker id="tip" markerWidth="5" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0 0L5 3 0 6" fill="#70887d"/></marker></defs>${nodes}</svg>`;
}
pipeline(false);

function road(pass) {
  const id = pass ? 'pass' : 'stay';
  const path = pass ? 'M40 154H54C105 154 104 66 158 66H350C395 66 400 154 450 154H467' : 'M40 154H193';
  const vehicle = (type,color) => `<g transform="translate(${type==='lead'?167:40} 154)">
    <g class="${type}"><rect x="-21" y="-11" width="42" height="22" rx="6" fill="${color}"/>
    <path fill="#c9dfdb" d="M4 -9L12 -7V7L4 9Z M-11 -8L-15 -6V6L-11 8Z"/>
    <path stroke="white" stroke-width="2" d="M19 -7v4M19 3v4"/></g></g>`;
  get(id).innerHTML = `<svg viewBox="0 0 500 220" role="img" aria-label="${pass?'The green car passes and returns':'The green car stays behind the lead car'}">
    <rect y="20" width="500" height="180" rx="12" fill="#e4ece8"/>
    <path d="M0 110H500" stroke="white" stroke-width="4" stroke-dasharray="20 12"/>
    <g font-size="19" fill="#50625b"><text x="10" y="45">← Opposing lane</text><text x="348" y="191">Travel lane →</text></g>
    <path class="route" d="${path}" stroke="#36826a" stroke-width="3" stroke-dasharray="8 5" fill="none"/>
    ${vehicle('lead','#50625b')}${vehicle('ego','#225b49')}</svg>`;
}
road(true);
road(false);

const motion = matchMedia('(prefers-reduced-motion: no-preference)');
let animations = [];
function stop() {
  animations.forEach(animation => animation.cancel());
  animations = [];
  get('play').textContent = 'Play';
}
function run(slide) {
  stop();
  if (slide.id === 'scene') {
    for (const view of slide.querySelectorAll('svg')) {
      const route = view.querySelector('.route');
      const passing = view.parentElement.id === 'pass';
      const frames = Array.from({length:121},(_,i)=>{
        const t = i/120;
        const d = passing ? t*route.getTotalLength() : 110*t + 43*(1-(1-t)**4);
        const p = route.getPointAtLength(d);
        const q = route.getPointAtLength(d+1);
        const angle = Math.atan2(q.y-p.y,q.x-p.x);
        return {transform:`translate(${p.x-40}px,${p.y-154}px) rotate(${angle}rad)`};
      });
      const options = {duration:5600,fill:'forwards'};
      animations.push(view.querySelector('.ego').animate(frames,options),
        view.querySelector('.lead').animate([{transform:'translateX(0)'},{transform:'translateX(110px)'}],options));
    }
  } else {
    const items = slide.querySelectorAll('.step,.flow>div,.votes b,.map b,.map i,.ranking div,.reasons div');
    items.forEach((item,i)=> animations.push(item.animate(
      [{opacity:.12,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],
      {delay:i*440,duration:550,fill:'backwards'})));
  }
  get('play').textContent = 'Pause';
  animations.at(-1).onfinish = () => get('play').textContent = 'Play';
}
const active = () => slides[menu.selectedIndex];
get('play').onclick = () => {
  const last = animations.at(-1);
  if (!last || last.playState === 'finished') return run(active());
  const pause = last.playState === 'running';
  animations.forEach(a=>pause ? a.pause() : a.play());
  get('play').textContent = pause ? 'Play' : 'Pause';
};
get('replay').onclick = () => run(active());
get('compare').onclick = () => run(get('scene'));
for (const mode of ['offline','online']) get(mode).onclick = () => {
  pipeline(mode === 'online');
  if (motion.matches) run(get('overview'));
};
let previous;
function onSlide() {
  if (previous === active()) return;
  previous = active();
  stop();
  if (motion.matches) run(previous);
}
addEventListener('scroll',onSlide);
addEventListener('resize',onSlide);
onSlide();
get('full').hidden = !document.fullscreenEnabled;
get('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

get('traffic').onclick = event => {
  const blocked = get('gate').classList.toggle('blocked');
  event.target.setAttribute('aria-pressed', blocked);
  event.target.textContent = blocked ? 'Clear traffic' : 'Add oncoming traffic';
  get('gate').textContent = blocked ? 'Blocked' : 'Feasible';
  get('decision').textContent = blocked ? 'Only B is feasible, even if the driver asks to pass.' : 'Both plans pass the safety check. B ranks first.';
};
get('learn').onclick = event => {
  const changed = get('personal').classList.toggle('changed');
  event.target.textContent = changed ? 'Reset example' : 'Apply request';
  get('personal').setAttribute('aria-label', changed ? 'New user closer to A' : 'New user closer to B');
  get('result').textContent = changed ? 'A now ranks first in a similar scene, subject to safety.' : 'Before feedback, B ranks first.';
};
