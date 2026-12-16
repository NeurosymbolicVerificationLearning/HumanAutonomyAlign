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
  const offset = {ArrowRight:1, ArrowDown:1, ArrowLeft:-1, ArrowUp:-1}[event.key];
  if (offset) {
    event.preventDefault();
    go(offset);
  }
});
addEventListener('scroll', syncMenu);
addEventListener('resize', syncMenu);
syncMenu();

const green = '#187051', blue = '#285ba0', orange = '#ad4916';
const chart = (label, content) => `<svg viewBox="0 0 360 200" role="img" aria-label="${label}" font-size="20" font-weight="600" fill="#344f45">${content}</svg>`;
const stage = (title, art) => `<div class="stage step">${art}<strong>${title}</strong></div>`;
const joinStages = (...parts) => parts.join('<span class="connector" aria-hidden="true">→</span>');

function preferenceMap(personal = false, updated = false) {
  const dot = (name,color,x,y,dx,dy) => `<g transform="translate(${x} ${y})"><g ${personal?'':`data-from="${dx},${dy}"`} fill="${color}">
    <circle r="9"/><text x="16" y="7">${name}</text></g></g>`;
  const star = (name,x,y,dx,dy) => `<g transform="translate(${x} ${y})"><g data-from="${dx},${dy}" fill="${orange}">
    <path d="M0 -13L4 -4L14 -4L6 3L9 13L0 7L-9 13L-6 3L-14 -4L-4 -4Z"/><text x="18" y="7">${name}</text></g></g>`;
  const users = personal
    ? updated ? star('New user',83,74,110,52) : star('New user',193,126,0,0)
    : star('User 1',83,74,165,0)+star('User 2',193,126,-148,0);
  return chart(personal ? 'Fixed trajectory points and a new user preference' : 'User 1 prefers Pass. User 2 prefers Stay.',
    `<path stroke="#9db7ad" fill="none" stroke-width="2" d="M12 10V190H350"/>
     <path stroke="#d5e2da" stroke-dasharray="4 5" d="M12 100H350M180 10V190"/>`+
    dot('Pass',green,48,32,53,0)+dot('Stay',blue,252,166,-55,0)+users);
}

const features = chart('Encoder compresses sensor features into a representation for the decoder',
  [32,65,100,135,168].map(y=>`<path d="M25 ${y} L119 ${70+y*.3} M335 ${y} L241 ${70+y*.3}" stroke="#94aa9f" stroke-width="3"/>
    <circle cx="25" cy="${y}" r="6"/><circle cx="335" cy="${y}" r="6"/>`).join('')+
  [[140,80],[168,54],[200,73],[155,116],[191,98],[218,128],[178,148]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7" fill="#427967"/>`).join(''));
const choices = chart('User 1 chooses Pass and User 2 chooses Stay',
  ['Pass','Stay'].map((name,i)=>`<g transform="translate(0 ${i*98})">
    <circle cx="24" cy="30" r="11" fill="${orange}"/><path d="M4 65Q24 22 44 65Z" fill="${orange}"/>
    <text x="53" y="52">User ${i+1}</text>
    <path stroke="${i?blue:green}" stroke-width="5" fill="none" d="${i?'M134 60H280':'M134 60C167 60 150 18 188 18H233C263 18 245 60 280 60'}"/>
    <text x="292" y="66" fill="${i?blue:green}">${name}</text></g>`).join(''));

function pipeline(isOnline) {
  get('online').setAttribute('aria-pressed',isOnline);
  get('offline').setAttribute('aria-pressed',!isOnline);
  get('summary').textContent = isOnline
    ? 'A new user asks to pass. Update their preference and check traffic before acting.'
    : 'Learn how different users compare trajectories generated from the same scene.';
  get('pipeline').innerHTML = isOnline
    ? joinStages(stage('“Please pass.”',get('stay').innerHTML),stage('Update the user vector',preferenceMap(true,true)),stage('Clear road · Pass',get('pass').innerHTML))
    : joinStages(stage('Encoder → Decoder',features),stage('Trajectory choices',choices),stage('Contrastive learning',preferenceMap()));
  get('legend').innerHTML = `<span class="pass">Pass</span><span class="stay">Stay</span><span style="color:${orange}">User preference</span>`;
}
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
    <path class="route" data-pass="${pass}" d="${path}" stroke="${pass?green:blue}" stroke-width="3" stroke-dasharray="8 5" fill="none"/>
    ${vehicle('lead','#50625b')}${vehicle('ego','#225b49')}</svg>`;
}
road(true);
road(false);
pipeline(false);
get('generation').innerHTML = joinStages(stage('Driving scene',get('stay').innerHTML),
  stage('Encoder → Decoder',features),stage('Pairwise choices',choices));
get('training').innerHTML = preferenceMap();
get('train').onclick = () => run(get('space'));
function updateTraffic(blocked) {
  get('traffic').setAttribute('aria-pressed',blocked);
  get('traffic').textContent = blocked ? 'Clear traffic' : 'Add oncoming traffic';
  get('gate').classList.toggle('blocked',blocked);
  get('gate').textContent = blocked ? 'Blocked' : 'Feasible';
  get('decision').textContent = blocked ? 'Oncoming traffic blocks Pass. The car chooses Stay.' : 'Clear road · Pass is preferred and feasible.';
  const roadView = get(blocked?'stay':'pass').firstElementChild.cloneNode(true);
  if (blocked) {
    const incoming = roadView.querySelector('.lead').parentNode.cloneNode(true);
    incoming.setAttribute('transform','translate(440 66) rotate(180)');
    incoming.firstElementChild.setAttribute('class','incoming');
    incoming.querySelector('rect').setAttribute('fill','#b54e20');
    roadView.append(incoming);
    roadView.setAttribute('aria-label','The car stays behind the lead car as traffic approaches.');
  }
  get('trafficRoad').replaceChildren(roadView);
}
updateTraffic(false);
get('traffic').onclick = () => {
  updateTraffic(get('traffic').getAttribute('aria-pressed') === 'false');
  if (motion.matches) run(get('rank'));
};

get('weights').innerHTML = ['Pass','Stay'].map(name=>
  `<div class="${name.toLowerCase()}"><span>${name}</span><i><b></b></i><strong></strong></div>`).join('');
function personalize(changed) {
  get('personal').innerHTML = preferenceMap(true,changed);
  get('learn').textContent = changed ? 'Reset example' : 'Apply request';
  get('result').textContent = changed ? 'Pass ranks first. The safety check still applies.' : 'The population estimate favors Stay.';
  [...get('weights').children].forEach((row,i)=>{
    const value = (changed?[75,25]:[40,60])[i]+'%';
    row.querySelector('b').style.width=value;
    row.querySelector('strong').textContent=value;
  });
}
personalize(false);
get('learn').onclick = () => {
  stop();
  const changed = get('learn').textContent === 'Apply request';
  personalize(changed);
  if (changed && motion.matches) run(get('update'));
};


const motion = matchMedia('(prefers-reduced-motion: no-preference)');
let animations = [];
function stop() {
  animations.forEach(animation => animation.cancel());
  animations = [];
  get('play').textContent = 'Play';
}
function run(slide) {
  stop();
  if (slide.id === 'scene' || slide.id === 'rank') {
    for (const view of slide.querySelectorAll('svg')) {
      const route = view.querySelector('.route');
      const passing = route.dataset.pass === 'true';
      const frames = Array.from({length:121},(_,i)=>{
        const t = i/120;
        const d = passing ? t*route.getTotalLength() : 110*t + 43*(1-(1-t)**4);
        const p = route.getPointAtLength(d);
        const q = route.getPointAtLength(d+1);
        const angle = Math.atan2(q.y-p.y,q.x-p.x);
        return {transform:`translate(${p.x-40}px,${p.y-154}px) rotate(${angle}rad)`};
      });
      const options = {duration:5600,fill:'forwards'};
      const incoming = view.querySelector('.incoming');
      if (incoming) animations.push(incoming.animate([{transform:'translateX(0)'},{transform:'translateX(410px)'}],options));
      animations.push(view.querySelector('.ego').animate(frames,options),
        view.querySelector('.lead').animate([{transform:'translateX(0)'},{transform:'translateX(110px)'}],options));
    }
  } else {
    const items = slide.querySelectorAll('.step,.reasons div');
    items.forEach((item,i)=> animations.push(item.animate(
      [{opacity:.12,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],
      {delay:i*440,duration:550,fill:'backwards'})));
    for (const point of slide.querySelectorAll('[data-from]')) {
      const [x,y] = point.dataset.from.split(',');
      animations.push(point.animate([
        {transform:`translate(${x}px,${y}px)`},
        {transform:'translate(0,0)'}
      ], {delay:items.length*440+350,duration:slide.id==='update'?1000:2300,easing:'ease-in-out',fill:'backwards'}));
    }
  }
  get('play').textContent = 'Pause';
  animations.at(-1).onfinish = () => get('play').textContent = 'Play';
}
const active = () => slides[menu.selectedIndex];
function replayCurrent() {
  if (active().id === 'update') personalize(true);
  run(active());
}
get('play').onclick = () => {
  const last = animations.at(-1);
  if (!last || last.playState === 'finished') return replayCurrent();
  const pause = last.playState === 'running';
  animations.forEach(a=>pause ? a.pause() : a.play());
  get('play').textContent = pause ? 'Play' : 'Pause';
};
get('replay').onclick = replayCurrent;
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
  if (motion.matches && previous.id !== 'update') run(previous);
}
addEventListener('scroll',onSlide);
addEventListener('resize',onSlide);
onSlide();
get('full').hidden = !document.fullscreenEnabled;
get('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
