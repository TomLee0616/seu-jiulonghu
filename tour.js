'use strict';
const chapters = [
  [0, '南门与中央大道'],
  [14.708, '李文正图书馆与九曲桥'],
  [28.5, '九龙湖西岸'],
  [48.167, '橘园与教学科研区'],
  [72.333, '梅园与体育馆'],
  [90.583, '公共教学区与焦廷标馆'],
  [108.75, '北区与至善亭'],
  [128.167, '学院组团'],
  [140.667, '土木交通教学科研楼'],
  [155, '到站与院名墙']
];

const film = document.querySelector('video');
const start = document.getElementById('begin');
const counter = document.getElementById('counter');
const track = document.getElementById('chapters');
const clock = t => [Math.floor(t / 60), Math.floor(t % 60)]
  .map(n => String(n).padStart(2,'0')).join(':');

function playAt(sec) {
  start.hidden = true;
  if (sec !== undefined) film.currentTime = sec;
  film.play().catch(e => {
    if (e.name === 'NotAllowedError') film.focus();
  });
}

let selected = -1;
function sync() {
  const now = film.currentTime;
  counter.textContent = clock(now) + ' / 02:48';
  let i = chapters.length - 1;
  while (i && chapters[i][0] > now + 0.001) i--;
  if (selected === i) return;
  if (selected !== -1) track.children[selected].removeAttribute('aria-current');
  selected = i;
  const button = track.children[i];
  button.setAttribute('aria-current', 'true');
  // Only follow the current stop inside the chapter strip, without moving the page.
  for (const [offset,size,scroll,visible] of [
    ['offsetTop','offsetHeight','scrollTop','clientHeight'],
    ['offsetLeft','offsetWidth','scrollLeft','clientWidth']
  ]) {
    const a = button[offset], b = a + button[size];
    if (a < track[scroll]) track[scroll] = a;
    else if (b > track[scroll] + track[visible]) track[scroll] = b - track[visible];
  }
}

for (const [sec,name] of chapters) {
  const button = document.createElement('button');
  const label = document.createElement('span');
  label.textContent = clock(sec);
  button.append(label,name);
  button.type = 'button';
  button.addEventListener('click', () => playAt(sec));
  track.append(button);
}
start.addEventListener('click', () => playAt());
start.hidden = false;
film.addEventListener('play', () => start.hidden = true);
film.addEventListener('error', () => {
  start.hidden = true;
  document.querySelector('.fallback').hidden = false;
});
for (const event of ['timeupdate','loadedmetadata','seeked','ended']) {
  film.addEventListener(event,sync);
}
sync();
