'use strict';
// Aerial: a photo wallpaper with the TV's apps and inputs one press away.
// Runs as Glasshouse's custom launcher (window.Glasshouse); in a plain browser it shows an empty shelf.
var PHOTOS = window.PHOTOS || [];
var GH = window.Glasshouse;
var $ = function (id) { return document.getElementById(id); };
var root = document.documentElement;

/* ---------- Preferences: kept by Glasshouse, and also shown on its dashboard ---------- */
var prefs = { weekend: 'same', offAfter: '0', sleepTimer: '0', sleepAt: 0, appOrder: [], homeApps: {}, appSort: 'name', alwaysOn: false, idleReturn: '10', nightDim: true, dimFrom: 'sunset1', dimTo: '25', nightSleep: true, sleepFrom: '0', wakeAt: '9', sleepShow: 'photos', sleepLevel: '28', sleepEvery: '300', sleepBacklight: '10', sleepInfo: false, nightAfter: '300',
  homeOpensApps: true, downOpensInputs: true, keep: false, interval: '14400', shuffle: true, shift: true, saverInfo: true, clock: true, h24: false, weather: true, city: '', units: 'auto' };
var edits = 0;
function setPref(key, value) {
  prefs[key] = value; edits++;
  if (GH) GH.storage.set(key, value, function (err) { if (err) toast("Couldn't save that setting"); });
}
// Read again whenever Settings opens or the launcher comes back: the helper on the TV changes some too, unannounced.
var loaded = false;
function loadPrefs() {
  if (!GH) return begin();
  var at = edits;
  GH.storage.all(function (err, all) {
    if (err) return void setTimeout(loadPrefs, 3000);      // Glasshouse may still be starting
    if (loaded && at !== edits) return loadPrefs();        // changed here in the meantime
    var before = prefs.shuffle;
    Object.keys(prefs).forEach(function (k) { if (typeof all[k] === typeof prefs[k]) prefs[k] = all[k]; });
    if (prefs.shuffle !== before) reorder();
    if (!PLACE && all.place && typeof all.place.lat === 'number') PLACE = all.place;
    if (!loaded) {
      loaded = true; begin(all.shown);
      if (!all.welcomed) { toast('Press Home or Up for your apps', 9000); GH.storage.set('welcomed', true); }
    }
    remember(); drawKeep(); drift(); applyWidgets(); schedule(); tick(); loadWeather();
    drawRows();
    if (catalogue) drawCatalogue(catalogue);
  });
}

/* ---------- Icons ---------- */
var teeth = [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) {
  return '<rect x="13.4" y="1.5" width="5.2" height="7" rx="1.8" transform="rotate(' + a + ' 16 16)"/>';
}).join('');
Object.assign(ICON, {
  photos: svg('<path fill-rule="evenodd" d="M6 5h20a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zm.500 18.500h19L19 14l-5 6-3-3zM10 9.500a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600z"/>'),
  pin: svg('<path d="M11 3h10a1.500 1.500 0 0 1 0 3h-.800l.800 8 4 4.300a1.600 1.600 0 0 1-1.200 2.700h-6.300v8a1.500 1.500 0 0 1-3 0v-8H8.200A1.600 1.600 0 0 1 7 18.300L11 14l.800-8H11a1.500 1.500 0 0 1 0-3z"/>'),
  gear: svg(teeth + '<path fill-rule="evenodd" d="M16 5.500a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21zm0 6.300a4.200 4.200 0 1 1 0 8.400 4.200 4.200 0 0 1 0-8.400z"/>'),
  space: svg('<path d="M4 13h3.200v5.800h17.600V13H28v9H4z"/>'),
  delete: svg('<path fill-rule="evenodd" d="M11 6h16a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H11a3 3 0 0 1-2.300-1L1.500 16l7.200-9A3 3 0 0 1 11 6zm3.700 4.600L12.600 12.700 15.900 16l-3.300 3.300 2.100 2.100 3.300-3.300 3.300 3.300 2.100-2.100L20.100 16l3.300-3.300-2.100-2.100-3.300 3.300z"/>'),
  next: '<svg viewBox="0 0 18 28" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7l7 7-7 7"/></svg>',
  updown: '<svg viewBox="0 0 18 28" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l6-6 6 6M3 18l6 6 6-6"/></svg>'
});
var CLOUD = '<path d="M9.500 24a6 6 0 0 1-.6-12 8 8 0 0 1 15.200 1.600A5.300 5.300 0 0 1 23.500 24z"/>';
var HIGH = '<g transform="translate(0 -5)">' + CLOUD + '</g>';
var RAYS = [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) {
  return '<rect x="14.800" y="1.500" width="2.400" height="5" rx="1.200" transform="rotate(' + a + ' 16 16)"/>';
}).join('');
function drops(color) {
  return '<g stroke="' + color + '" stroke-width="2.200" stroke-linecap="round"><path d="M11 22.500l-1.500 4M17 22.500l-1.500 4M23 22.500l-1.500 4"/></g>';
}
var SKY = {
  sun: svg('<g fill="#ffcc00"><circle cx="16" cy="16" r="6.600"/>' + RAYS + '</g>'),
  moon: svg('<path d="M27 19.500A12 12 0 0 1 12.500 5a12 12 0 1 0 14.500 14.500z"/>'),
  partsun: svg('<circle cx="22" cy="10" r="6" fill="#ffcc00"/>' + CLOUD),
  partmoon: svg('<path opacity=".7" d="M29 12a7 7 0 0 1-8-8 7 7 0 1 0 8 8z"/>' + CLOUD),
  cloud: svg(CLOUD),
  fog: svg(HIGH + '<rect x="6" y="22" width="20" height="2.200" rx="1.100"/><rect x="9" y="26.500" width="14" height="2.200" rx="1.100"/>'),
  rain: svg(HIGH + drops('#64b5ff')),
  snow: svg(HIGH + '<g fill="#a8dcff"><circle cx="10" cy="24" r="1.700"/><circle cx="16" cy="27" r="1.700"/><circle cx="22" cy="24" r="1.700"/></g>'),
  storm: svg(HIGH + '<path fill="#ffcc00" d="M17.500 17.500l-5.500 7h3.500l-1.500 5.500 6-7.500h-3.500z"/>')
};

/* ---------- Work in slices ---------- */
// Jobs run one at a time with a frame or two between them, so that drawing never holds up a movement.
// Each queue has a name; starting it again drops what was left of it.
var queues = {};
function inSlices(name, jobs, gap) {
  clearTimeout(queues[name]);
  (function next() {
    if (jobs.length) queues[name] = setTimeout(function () { jobs.shift()(); next(); }, gap || 30);
  })();
}

/* ---------- Wallpaper ---------- */
var layers = document.querySelectorAll('.photo');
var front = 0, current = -1, shownAt = 0, order = [], slideTimer, token = 0, settleTimer, dropTimer;
function reorder() {
  order = PHOTOS.map(function (_, i) { return i; });
  if (!prefs.shuffle) return;
  for (var i = order.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1)), t = order[i];
    order[i] = order[j]; order[j] = t;
  }
}
// Never more than two photos in memory: the one on screen and the one fading in over it.
function show(i, failures, since) {
  var mine = ++token, next = layers[1 - front], old = layers[front], img = next.firstChild;
  if (!PHOTOS[i]) return;                     // an empty gallery: the plain gradient stays
  clearTimeout(settleTimer); clearTimeout(dropTimer);
  current = i; shownAt = since || Date.now();
  markCurrent(); schedule(); remember();
  next.className = 'photo';
  next.style.zIndex = 1; old.style.zIndex = 0;
  next.shows = i;
  // Everything slow comes before the fade: decoding the photo, then the blur for under the apps.
  var waiting = 2, ready = function () {
    if (mine !== token || --waiting) return;
    next.className = 'photo ready';           // all but invisible, so it is on the graphics chip before the fade
    settleTimer = setTimeout(function () {
      next.className = 'photo on';
      front = 1 - front;
      applyTone(i);
      dropTimer = setTimeout(function () { old.className = 'photo'; old.firstChild.removeAttribute('src'); }, 1300);
    }, 250);
  };
  img.onload = function () {
    if (mine !== token) return;
    if (img.decode) img.decode().then(ready, ready); else ready();
  };
  img.onerror = function () {
    failures = (failures || 0) + 1;
    if (mine === token && failures < PHOTOS.length) show(neighbour(1), failures);
  };
  paintVeil(next, i, ready);
  img.src = 'photos/' + PHOTOS[i].f;
}
// The blur under the apps: a small copy of the photo, mirrored past its lower edge, blurred and
// darkened once. Blurring the live picture instead is far too slow for this TV.
function paintVeil(layer, i, done) {
  var im = new Image();
  im.onload = function () {
    var W = 480, H = 330, pad = 24, a = element('canvas'), b = element('canvas');      // a quarter of the lifted wallpaper's 1920 x 1320
    var mine = function (job) { return function () { if (layer.shows === i) job(); }; };
    inSlices('veil', [mine(function () {
      if (!tones[i]) tones[i] = readTone(im);
      if (layer === layers[front]) applyTone(i);
    }), mine(function () {
      a.width = b.width = W + pad * 2; a.height = b.height = H + pad * 2;
      var g = a.getContext('2d');
      cover(g, im, W + pad * 2, 270 + pad);
      g.save(); g.translate(0, (270 + pad) * 2); g.scale(1, -1); cover(g, im, W + pad * 2, 270 + pad); g.restore();
    }), mine(function () {
      var f = b.getContext('2d');
      f.filter = 'blur(11px)';
      f.drawImage(a, 0, 0);
    }), mine(function () { copy(layer.querySelector('.skirt'), 270, 60, false); }),
    mine(function () { copy(layer.querySelector('.veil'), 175, 155, true); }), done]);
    function copy(c, top, height, fade) {
      c.width = W; c.height = height;
      var x = c.getContext('2d'), dark = x.createLinearGradient(0, 0, 0, height);
      x.drawImage(b, pad, pad + top, W, height, 0, 0, W, height);
      dark.addColorStop(0, 'rgba(12,12,16,' + (fade ? .2 : .5) + ')'); dark.addColorStop(.6, 'rgba(12,12,16,.56)'); dark.addColorStop(1, 'rgba(12,12,16,.7)');
      x.fillStyle = dark; x.fillRect(0, 0, W, height);
      if (!fade) return;
      var m = x.createLinearGradient(0, 0, 0, height);
      [[0, 0], [.12, .08], [.25, .32], [.38, .66], [.5, .88], [.62, 1]].forEach(function (p) { m.addColorStop(p[0], 'rgba(0,0,0,' + p[1] + ')'); });
      x.globalCompositeOperation = 'destination-in';
      x.fillStyle = m; x.fillRect(0, 0, W, height);
    }
  };
  im.onerror = function () { im.onerror = done; im.src = 'photos/' + PHOTOS[i].f; };      // no thumbnail
  im.src = 'thumbs/' + PHOTOS[i].f;
}
function cover(g, im, W, H) {
  var k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = W / k, h = H / k;
  g.drawImage(im, (im.naturalWidth - w) / 2, (im.naturalHeight - h) / 2, w, h, 0, 0, W, H);
}
// Dark text where the photo is bright behind it. Read from the photo itself, for both places the
// clock and weather can be: at rest, where a scrim helps white text, and lifted, where nothing does.
var tones = [];
function readTone(im) {
  var c = element('canvas'), g = c.getContext('2d'), W = c.width = 192, H = c.height = 108;
  function bright(x, y, limit) {
    var d = g.getImageData(x, y, 54, 17).data, n = 0;
    for (var p = 0; p < d.length; p += 4) if (.2126 * d[p] + .7152 * d[p + 1] + .0722 * d[p + 2] > limit * 255) n++;
    return n / (d.length / 4) > .75;
  }
  try {
    cover(g, im, W, H);
    return { 'bright-l': bright(9, 84, .76), 'bright-r': bright(129, 84, .76), 'lift-l': bright(9, 69, .62), 'lift-r': bright(129, 69, .62), 'lift-c': bright(69, 84, .8) };
  } catch (e) { return {}; }                  // opened straight from disk, where pictures can't be read
}
function applyTone(i) {
  ['bright-l', 'bright-r', 'lift-l', 'lift-r', 'lift-c'].forEach(function (k) { root.classList.toggle(k, !!(tones[i] && tones[i][k])); });
}
function neighbour(d) { return order[(order.indexOf(current) + d + order.length) % order.length]; }
function step(d) { if (PHOTOS.length > 1) show(neighbour(d)); }
// Counted from when the photo went up, so opening an app or restarting the TV doesn't start a long wait again.
function due() {
  var every = Math.max(5, +prefs.interval || 14400) * 1000;
  return Math.min(every, shownAt + every - Date.now());
}
function schedule() {
  clearTimeout(slideTimer);
  if (!prefs.keep && !asleep && current >= 0 && PHOTOS.length > 1) slideTimer = setTimeout(function () { step(1); }, Math.max(3000, due()));
}
function restart() { shownAt = Date.now(); schedule(); remember(); }
// Which photo is up and since when, kept across restarts. Not worth a write to the TV's flash on quick slideshows.
var rememberTimer;
function remember() {
  clearTimeout(rememberTimer);
  if (GH && loaded && current >= 0 && (prefs.keep || +prefs.interval >= 900)) rememberTimer = setTimeout(function () {
    GH.storage.set('shown', { photo: PHOTOS[current].f, at: shownAt });
  }, 1000);
}
// The first photo: the one that was up before, unless its time has passed.
var begun = false;
function begin(last) {
  var i = -1;
  if (last) PHOTOS.forEach(function (p, n) { if (p.f === last.photo) i = n; });
  if (begun && !(prefs.keep && i >= 0 && i !== current)) return;
  begun = true;
  if (i < 0) return show(order[0]);
  current = i; shownAt = +last.at || Date.now();
  if (!prefs.keep && due() <= 0) step(1);
  else show(i, 0, shownAt);
}
function setKeep(on) {
  if (on !== prefs.keep) setPref('keep', on);
  keepChanged();
  toast(on ? 'This photo will stay up' : 'Photos will change again');
}
function keepChanged() { drawKeep(); drawRows(); restart(); }
function drawKeep() {
  $('keep').classList.toggle('on', prefs.keep);
  $('keep').setAttribute('aria-pressed', prefs.keep);
}
// Against burn-in: every two minutes the whole photo glides a little way along a slow loop. It is
// enlarged just enough that its edges never show.
function drift() {
  var k = Math.floor(Date.now() / 120000) * .7;
  $('drift').style.transform = prefs.shift ? 'translate(' + Math.round(Math.sin(k) * 30) + 'px,' + Math.round(Math.cos(k * 1.3) * 16) + 'px) scale(1.04)' : '';
}

/* ---------- Clock ---------- */
var clockTimer, LOCALE = /^en/.test(navigator.language) ? navigator.language : 'en-US';
function tick() {
  var now = new Date(), h = now.getHours(), m = ('0' + now.getMinutes()).slice(-2);
  $('time').textContent = (prefs.h24 ? ('0' + h).slice(-2) : (h % 12 || 12)) + ':' + m;
  $('date').textContent = now.toLocaleDateString(LOCALE, { weekday: 'long', month: 'long', day: 'numeric' });
  // Drift a few pixels so nothing sits on the same pixels all day.
  var k = Math.floor(now.getTime() / 300000);
  root.style.setProperty('--dx', (k % 5 - 2) * 3 + 'px');
  root.style.setProperty('--dy', (Math.floor(k / 5) % 5 - 2) * 3 + 'px');
  drift(); dim();
}

/* ---------- Night: a wallpaper nobody has touched dims, then goes to sleep ---------- */
// Checked every minute, and ended by any button or pointer movement.
var lastTouch = performance.now(), sleeping = false, nightTimer, nightBag = [], nightFlag = null;
function within(from, to, h) { return from < to ? h >= from && h < to : h >= from && from !== to || h < to && from !== to; }
// Today's sunset where the weather is for, as an hour of the TV's clock (17.9 is 5:54 PM). null where
// the place isn't known or the sun doesn't set. Worked out here, so it needs no internet. Good to a few minutes.
function sunset() {
  if (!placed()) return null;
  var R = Math.PI / 180, noon = new Date(); noon.setHours(12, 0, 0, 0);
  var n = Math.round(noon / 864e5 - 10957.5 + PLACE.lon / 360), day = n - PLACE.lon / 360;       // days since the start of 2000
  var g = (357.5291 + .98560028 * day) * R, l = (280.4665 + .98564736 * day + 1.9148 * Math.sin(g) + .02 * Math.sin(2 * g)) * R;
  var tilt = Math.asin(Math.sin(l) * Math.sin(23.44 * R)), lat = PLACE.lat * R;
  var c = (Math.sin(-.833 * R) - Math.sin(lat) * Math.sin(tilt)) / (Math.cos(lat) * Math.cos(tilt));
  if (!(Math.abs(c) <= 1)) return null;
  var at = new Date((day + .0053 * Math.sin(g) - .0069 * Math.sin(2 * l) + Math.acos(c) / R / 360 + 10957.5) * 864e5);
  return at.getHours() + at.getMinutes() / 60;
}
function dimStart() {
  var after = /^sunset(\d?)$/.exec(prefs.dimFrom);
  if (!after) return +prefs.dimFrom;
  var set = sunset();
  return set === null ? 21 : (set + +after[1]) % 24;        // 9 PM where there is no sunset to go by
}
// From the first minute of Saturday until it is time to wake on Monday.
function weekend() {
  var now = new Date(), day = now.getDay();
  return prefs.weekend !== 'same' && (day === 6 || day === 0 || day === 1 && now.getHours() < +prefs.wakeAt);
}
function sleepLook() { return weekend() ? prefs.weekend : prefs.sleepShow; }
function nightStage() {
  var now = new Date(), h = now.getHours() + now.getMinutes() / 60;
  if (panel || asleep || performance.now() - lastTouch < +prefs.nightAfter * 1000) return '';
  if (weekend()) return 'sleep';
  if (prefs.nightSleep && within(+prefs.sleepFrom, +prefs.wakeAt, h)) return 'sleep';
  return prefs.nightDim && within(dimStart(), +prefs.wakeAt, h) ? 'dim' : '';
}
function dim() {
  var stage = nightStage(), on = stage === 'sleep';
  root.style.setProperty('--shade', 1 - prefs.dimTo / 100);
  root.classList.toggle('dim', stage === 'dim');
  root.classList.toggle('asleep', on);
  root.classList.toggle('sleep-info', prefs.sleepInfo);
  if (on !== sleeping) {
    sleeping = on;
    clearTimeout(nightTimer);
    $('dark').className = '';
    if (on) nightTimer = setTimeout(nextDark, 8000);        // once the wallpaper has faded away
    else $('dark').width = $('dark').height = 0;            // gives its memory back
  }
  tellHelper(!on ? '' : sleepLook() === 'off' ? 'off' : prefs.sleepBacklight === 'keep' ? '' : 'b' + prefs.sleepBacklight);
}
// The Always On helper reads this, and lowers the backlight or switches the screen off.
function tellHelper(flag) {
  if (!GH || !loaded || flag === nightFlag) return;
  nightFlag = flag;
  GH.storage.set('night', flag, function (err) { if (err) nightFlag = null; });
}
// A black version of one photo after another, in random order, each a little off from its usual place,
// so that nothing (a logo above all) stays on the same pixels.
function nextDark() {
  clearTimeout(nightTimer);
  if (!sleeping || !PHOTOS.length) return;
  $('dark').className = '';
  nightTimer = setTimeout(nextDark, Math.max(30, +prefs.sleepEvery) * 1000);
  if (sleepLook() === 'off') return;
  if (!nightBag.length) {
    nightBag = PHOTOS.map(function (p, i) { return i; });
    for (var i = nightBag.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = nightBag[i]; nightBag[i] = nightBag[j]; nightBag[j] = t; }
  }
  var im = new Image();
  im.onload = function () { setTimeout(function () { if (sleeping) drawDark(im); }, 3000); };       // after the last one has gone
  im.src = 'photos/' + PHOTOS[nightBag.pop()].f;
}
function drawDark(im) {
  var c = $('dark'), g = c.getContext('2d'), k = 1.2;
  c.width = 1920; c.height = 1080;
  g.filter = darkLook(im);
  g.translate(-(k - 1) * 1920 * Math.random(), -(k - 1) * 1080 * Math.random());
  cover(g, im, 1920 * k, 1080 * k);
  c.className = 'on';
}
// Two thirds of the picture goes fully black and the rest is kept low. A graphic on white is turned
// into its negative first.
function darkLook(im) {
  var c = element('canvas'), g = c.getContext('2d'), lum = [], peak = prefs.sleepLevel / 100;
  c.width = 96; c.height = 54;
  try {
    cover(g, im, 96, 54);
    var d = g.getImageData(0, 0, 96, 54).data;
    for (var p = 0; p < d.length; p += 4) lum.push((.2126 * d[p] + .7152 * d[p + 1] + .0722 * d[p + 2]) / 255);
  } catch (e) { return 'brightness(' + peak / 2 + ')'; }
  lum.sort(function (a, b) { return a - b; });
  var at = function (q) { return lum[Math.floor(q * (lum.length - 1))]; }, negative = at(.5) > .88;
  var black = negative ? 1 - at(.34) : at(.66), white = negative ? 1 - at(.005) : at(.995);
  black = Math.min(black, .9);
  var gain = 1 / Math.max(.1, white - black), contrast = 1 + 2 * gain * black;
  return (negative ? 'grayscale(1) invert(1) ' : '') + 'brightness(' + gain / contrast + ') contrast(' + contrast + ') brightness(' + peak + ')';
}
function clockLoop() {
  clearTimeout(clockTimer);
  tick();
  if (!asleep) clockTimer = setTimeout(clockLoop, 60000 - Date.now() % 60000 + 20);
}
function applyWidgets() {
  root.classList.toggle('bare', !prefs.saverInfo);
  $('clock').hidden = document.querySelector('.scrim.left').hidden = !prefs.clock;
  drawWeather();
}

/* ---------- Where the weather is for ---------- */
// The city chosen on the TV or typed on Glasshouse's dashboard. With none, the city the TV's time
// zone is named after, so nothing has to look up where you are.
var PLACE = null, locating = '', FAHRENHEIT = ['US', 'BS', 'BZ', 'KY', 'LR', 'PW', 'FM', 'MH', 'PR', 'GU', 'VI', 'AS', 'MP'];
var ZONE = ''; try { ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
function zoneCity() { return /^(Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific)\//.test(ZONE) ? ZONE.split('/').pop().replace(/_/g, ' ') : ''; }
function wantedCity() { return prefs.city.trim() || zoneCity(); }
function placed() { return !!PLACE && !PLACE.none; }
function metric() { return prefs.units === 'c' || (prefs.units === 'auto' && placed() && FAHRENHEIT.indexOf(PLACE.country) < 0); }
function geocode(text, cb) {
  var x = new XMLHttpRequest();
  x.open('GET', 'https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&format=json&name=' + encodeURIComponent(text));
  x.timeout = 10000;
  x.onloadend = function () {
    var d = null;
    try { d = JSON.parse(x.responseText); } catch (e) {}
    if (x.status !== 200 || !d) return cb(true);
    cb(null, (d.results || []).filter(function (r) { return typeof r.latitude === 'number' && typeof r.longitude === 'number'; }));
  };
  x.send();
  return x;
}
function placeFrom(r, q) { return { q: q, name: r.name, lat: r.latitude, lon: r.longitude, country: r.country_code || '' }; }
function setPlace(p) {
  PLACE = p; report = null;
  if (GH && placed()) GH.storage.set('place', p);
  drawRows(); loadWeather();
}
function locate(want) {
  if (locating === want) return;
  locating = want;
  geocode(want, function (err, found) {
    if (locating !== want) return;
    locating = '';
    if (want !== wantedCity()) return loadWeather();
    if (err) return void (wxTimer = setTimeout(loadWeather, 60000));
    var near = !prefs.city.trim() && found.filter(function (r) { return r.timezone === ZONE; })[0];
    if (!found.length && prefs.city.trim()) toast("Couldn't find " + want);
    setPlace(near || found[0] ? placeFrom(near || found[0], want) : { q: want, none: true });
  });
}

/* ---------- Weather (Open-Meteo, no key) ---------- */
var WORDS = {
  0: 'Clear', 1: 'Mostly Clear', 2: 'Partly Cloudy', 3: 'Cloudy', 45: 'Fog', 48: 'Fog',
  51: 'Light Drizzle', 53: 'Drizzle', 55: 'Heavy Drizzle', 56: 'Freezing Drizzle', 57: 'Freezing Drizzle',
  61: 'Light Rain', 63: 'Rain', 65: 'Heavy Rain', 66: 'Freezing Rain', 67: 'Freezing Rain',
  71: 'Light Snow', 73: 'Snow', 75: 'Heavy Snow', 77: 'Snow', 80: 'Light Showers', 81: 'Showers',
  82: 'Heavy Showers', 85: 'Snow Showers', 86: 'Snow Showers', 95: 'Thunderstorms', 96: 'Thunderstorms', 99: 'Thunderstorms'
};
function skyFor(c, day) {
  if (c === 0) return day ? 'sun' : 'moon';
  if (c < 3) return day ? 'partsun' : 'partmoon';
  if (c === 3) return 'cloud';
  if (c < 50) return 'fog';
  if (c >= 95) return 'storm';
  return (c >= 71 && c <= 77) || c >= 85 ? 'snow' : 'rain';
}
var report = null, wxTimer, wxRequest;
function drawWeather() {
  var fresh = report && Date.now() - report.at < 2 * 3600000;      // better no weather than old weather
  $('weather').hidden = document.querySelector('.scrim.right').hidden = !(prefs.weather && fresh);
  if (!fresh) return;
  $('wxIcon').innerHTML = SKY[skyFor(report.code, report.day)];
  $('wxTemp').textContent = degrees(report.c);
  $('wxText').textContent = (WORDS[report.code] || 'Weather') + ' in ' + PLACE.name;
}
function loadWeather() {
  clearTimeout(wxTimer);
  if (asleep || (GH && !loaded) || (!prefs.weather && panel !== 'forecast')) return drawWeather();
  var want = wantedCity();
  if (!PLACE || PLACE.q !== want || PLACE.none) {
    report = null;
    if (wxRequest) { var old = wxRequest; wxRequest = null; old.abort(); }
    drawWeather();
    if (panel === 'forecast') drawForecast();
    if (want && !(PLACE && PLACE.none && PLACE.q === want)) locate(want);
    return;
  }
  if (report && Date.now() - report.at < 600000) {
    wxTimer = setTimeout(loadWeather, 600000);
    return drawWeather();
  }
  if (wxRequest) wxRequest.abort();
  var x = wxRequest = new XMLHttpRequest();
  x.open('GET', 'https://api.open-meteo.com/v1/forecast?latitude=' + PLACE.lat + '&longitude=' + PLACE.lon +
    '&current=temperature_2m,weather_code,is_day,apparent_temperature,relative_humidity_2m,wind_speed_10m' +
    '&hourly=temperature_2m,weather_code,is_day,precipitation_probability' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max' +
    '&timezone=auto&forecast_days=8');
  x.timeout = 10000;
  x.onload = function () {
    try {
      var d = JSON.parse(x.responseText), c = d.current;
      if (typeof c.temperature_2m === 'number') report = { c: c.temperature_2m, code: c.weather_code, day: c.is_day === 1, at: Date.now(), full: d };
    } catch (e) {}
  };
  x.onloadend = function () {
    if (x !== wxRequest) return;
    wxRequest = null;
    drawWeather();
    if (panel === 'forecast') drawForecast();
    if (!asleep) wxTimer = setTimeout(loadWeather, report && Date.now() - report.at < 60000 ? 601000 : 60000);
  };
  x.send();
}

/* ---------- The moving sky ---------- */
// Drawn once per kind of weather. Each layer repeats itself halfway, so sliding it by half never shows a seam.
var skyNow = '', skyJobs = [];
function layer(cls, w, h, seconds, draw) {
  var c = element('canvas', cls);
  c.width = w; c.height = h;
  if (seconds) c.style.animationDuration = seconds + 's';
  var g = c.getContext('2d'), jobs = [].concat(draw), box = element('div', 'layer');
  jobs.forEach(function (job) { skyJobs.push(function () { job(g, w, h); }); });
  skyJobs.push(function () { box.appendChild(c); $('sky').appendChild(box); });
  skyJobs.push(function () { box.classList.add('on'); });
  return c;
}
function falling(count, seconds, dot) {
  layer('fall', 960, 1080, seconds, function (g, w, h) {
    for (var i = 0; i < count; i++) {
      var x = Math.random() * w, y = Math.random() * h / 2, size = Math.random();
      [y - h / 2, y, y + h / 2].forEach(function (at) { dot(g, x, at, size); });
    }
  });
}
function rainfall(count, seconds, length, alpha) {
  falling(count, seconds, function (g, x, y, size) {
    var n = length * (.6 + size * .4);
    g.strokeStyle = 'rgba(205, 226, 255, ' + alpha * (.5 + size / 2) + ')';
    g.lineWidth = .7 + size * .6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - n * .05, y + n); g.stroke();
  });
}
function snowfall(count, seconds, radius) {
  falling(count, seconds, function (g, x, y, size) {
    g.fillStyle = 'rgba(255, 255, 255, ' + (.45 + size * .5) + ')';
    g.beginPath(); g.arc(x, y, radius * (.5 + size), 0, 7); g.fill();
  });
}
function clouds(count, top, height, seconds, rgb, alpha) {
  var c = layer('drift', 960, 270, seconds, Array.apply(null, Array(count)).map(function (_, i) {
    return function (g, w, h) {
      var cx = (i + Math.random() * .7) * w / 2 / count, cy = h * (.35 + Math.random() * .25), wide = 60 + Math.random() * 60;
      for (var k = 0; k < 14; k++) {
        var x = cx + (Math.random() - .5) * wide * 2, y = cy + (Math.random() - .35) * 44, rad = 26 + Math.random() * 36;
        [x - w / 2, x, x + w / 2, x + w].forEach(function (at) {
          var f = g.createRadialGradient(at, y, 0, at, y, rad);
          f.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')'); f.addColorStop(1, 'rgba(' + rgb + ',0)');
          g.fillStyle = f; g.fillRect(at - rad, y - rad, rad * 2, rad * 2);
        });
      }
    };
  }));
  c.style.top = top + 'px'; c.style.height = height + 'px';
}
function stars(count, cls) {
  layer('still ' + cls, 1920, 1080, 0, function (g, w, h) {
    for (var i = 0; i < count; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (.25 + Math.random() * .7) + ')';
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h * .8, .7 + Math.random() * 1.5, 0, 7); g.fill();
    }
  });
}
var SKIES = {
  clearDay: '#1b66bd, #78b9ec', clearNight: '#060b22, #27346a', cloudDay: '#466381, #8ba0b4', cloudNight: '#131a2c, #39435b',
  rainDay: '#36475a, #71828f', rainNight: '#0d1320, #2d384a', snowDay: '#4d6079, #8d9db0', snowNight: '#1a2236, #4a566f',
  fogDay: '#56626e, #8c969f', fogNight: '#20262f, #4c555f', stormDay: '#262c3b, #545c70', stormNight: '#0a0d18, #2a3044'
};
function skyMood(code) { var kind = skyFor(code, true); return { sun: 'clear', partsun: 'clear', cloud: 'cloud' }[kind] || kind; }
function skyColour(code, day) { $('sky').style.background = 'linear-gradient(' + SKIES[skyMood(code) + (day ? 'Day' : 'Night')] + ')'; }
function paintSky(code, day) {
  var key = code + (day ? 'd' : 'n');
  if (key === skyNow) return;
  clearSky();
  skyNow = key;
  setTimeout(function () { if (skyNow === key) inSlices('sky', skyJobs, 40); }, 450);      // once the page has arrived
  var mood = skyMood(code), light = day ? '255,255,255' : '132,146,176';
  skyColour(code, day);
  if (mood === 'clear') {
    if (day) $('sky').appendChild(element('div', 'sun'));
    else { stars(170, ''); stars(60, 'twinkle'); $('sky').appendChild(element('div', 'moon')); }
    if (code === 1) clouds(1, 60, 460, 200, light, .2);
    if (code === 2) { clouds(2, 20, 480, 170, light, .3); clouds(2, 300, 620, 110, light, .24); }
    return;
  }
  var dark = mood === 'rain' || mood === 'storm', tone = dark ? (day ? '150,165,183' : '78,90,114') : day ? '188,201,215' : light;
  clouds(4, -90, 520, 190, tone, .3); clouds(3, 90, 640, 120, tone, .22);
  if (mood === 'fog') { clouds(5, 380, 420, 90, tone, .2); clouds(5, 640, 480, 140, tone, .24); }
  if (dark) {
    var heavy = [55, 65, 67, 82, 95, 96, 99].indexOf(code) >= 0, thin = [51, 56, 61, 80].indexOf(code) >= 0;
    rainfall(thin ? 60 : heavy ? 260 : 150, 1.1, 22, .38);
    rainfall(thin ? 25 : heavy ? 110 : 60, .75, 40, .55);
  }
  if (mood === 'snow') { snowfall(150, 15, 1.3); snowfall(60, 9, 2.4); }
  if (mood === 'storm') $('sky').appendChild(element('div', 'flash'));
}
function clearSky() { skyNow = ''; skyJobs = []; clearTimeout(queues.sky); $('sky').innerHTML = ''; }

/* ---------- Weather page ---------- */
function showDays(on) {
  $('forecast').classList.toggle('days', on);
  $('fxSwitch').textContent = on ? 'Today' : '8-Day Forecast';
}
$('fxWhere').onclick = function () { openPlaces('forecast'); };
$('fxSwitch').onclick = function () { showDays(!$('forecast').classList.contains('days')); };
function degrees(c) { return Math.round(metric() ? c : c * 9 / 5 + 32) + '°'; }
function hourLabel(iso, minutes) {              // '2026-12-22T21:00', already in the place's own time
  var h = +iso.slice(11, 13), m = iso.slice(13, 16);
  if (prefs.h24) return ('0' + h).slice(-2) + m;
  return (h % 12 || 12) + (minutes ? m : '') + (h < 12 ? ' AM' : ' PM');
}
function rain(p) { return p >= 10 ? Math.round(p / 5) * 5 + '%' : ''; }
var fxDrawn = '';
function drawForecast() {
  var ok = report && report.full && Date.now() - report.at < 2 * 3600000;
  $('fxBody').hidden = $('fxSwitch').hidden = !ok; $('fxNone').hidden = !!ok;
  $('fxNone').textContent = placed() || locating ? "Weather isn't available right now." : 'Choose a location to see its weather.';
  if (panel === 'forecast' && !ok && focused === $('fxSwitch')) focus($('fxWhere'));
  var code = ok ? report.code : 0, day = ok ? report.day : false;
  paintSky(code, day);
  if (!ok) return;
  var now = [report.at, metric(), prefs.h24, PLACE.name].join();
  if (now === fxDrawn) return;                 // nothing on it has changed
  fxDrawn = now;
  var d = report.full, c = d.current, H = d.hourly, D = d.daily;
  $('fxPlace').textContent = PLACE.name;
  $('fxTemp').textContent = degrees(c.temperature_2m);
  $('fxText').textContent = WORDS[c.weather_code] || '';
  $('fxRange').textContent = 'High ' + degrees(D.temperature_2m_max[0]) + '   Low ' + degrees(D.temperature_2m_min[0]);
  $('fxFacts').innerHTML = [
    ['Feels Like', degrees(c.apparent_temperature)], ['Humidity', Math.round(c.relative_humidity_2m) + '%'],
    ['Wind', metric() ? Math.round(c.wind_speed_10m) + ' km/h' : Math.round(c.wind_speed_10m / 1.609) + ' mph'],
    report.day ? ['Sunset', hourLabel(D.sunset[0], true)] : ['Sunrise', hourLabel(c.time < D.sunrise[0] ? D.sunrise[0] : D.sunrise[1], true)]
  ].map(function (f) { return '<div class="fact"><small>' + f[0] + '</small>' + f[1] + '</div>'; }).join('');

  var at = 0, hours = '';
  while (at < H.time.length - 1 && H.time[at].slice(0, 13) < c.time.slice(0, 13)) at++;
  for (var i = at; i < at + 10 && i < H.time.length; i++) {
    hours += '<div class="hour"><small>' + (i === at ? 'Now' : hourLabel(H.time[i])) + '</small>' + SKY[skyFor(H.weather_code[i], H.is_day[i] === 1)] +
      '<em>' + rain(H.precipitation_probability[i]) + '</em><b>' + degrees(i === at ? c.temperature_2m : H.temperature_2m[i]) + '</b></div>';
  }
  $('fxHours').innerHTML = hours;

  // Each day's bar sits on one shared scale, from the week's lowest to its highest.
  var lo = Math.min.apply(null, D.temperature_2m_min), hi = Math.max.apply(null, D.temperature_2m_max), span = Math.max(1, hi - lo);
  $('fxDays').innerHTML = D.time.map(function (day, i) {
    var p = day.split('-'), a = D.temperature_2m_min[i], b = D.temperature_2m_max[i];
    var name = i ? new Date(+p[0], p[1] - 1, +p[2]).toLocaleDateString(LOCALE, { weekday: 'long' }) : 'Today';
    return '<div class="day"><b>' + name + '</b>' + SKY[skyFor(D.weather_code[i], true)] + '<em>' + rain(D.precipitation_probability_max[i]) + '</em><span>' + degrees(a) +
      '</span><div class="bar"><i style="left:' + (a - lo) / span * 100 + '%;right:' + (hi - b) / span * 100 + '%"></i></div><b class="high">' + degrees(b) + '</b></div>';
  }).join('');
}

/* ---------- Apps and inputs ---------- */
var apps = [], inputs = [], seen = '', loadTimer;
function appTile(a) {
  var b = element('button', 'app'), tile = element('i', '', a.icon ? '' : a.title.charAt(0));
  if (a.glyph) {
    tile.className = 'glyph glyph-' + a.glyph; tile.innerHTML = ICON[a.glyph];
  } else if (a === WEATHER) {
    tile.className = 'weather-tile'; tile.innerHTML = SKY.partsun;
  } else if (a.icon) {
    var img = element('img');
    img.alt = '';
    img.onload = function () { tint(tile, img); };
    img.onerror = function () { tile.textContent = a.title.charAt(0); };
    img.src = a.icon;
    tile.appendChild(img);
  }
  b.appendChild(tile);
  b.appendChild(element('b', '', a.title));
  b.onclick = function () { if (dropped()) return; if (a === WEATHER) open('forecast'); else if (a === ALL_APPS) open('library'); else launch('app', a.id, a.title); };
  b.onhold = function (pointer) { byPointer = pointer; lift(b); };
  b.onmousedown = function () { hold(b, true); };
  b.onmouseenter = function () { if (moving && byPointer && !aimed) shift(apps.indexOf(b) - apps.indexOf(moving)); };
  b.key = 'app ' + a.id; b.app = a;
  return b;
}
// What is plugged into each HDMI port. Glasshouse knows the devices that speak HDMI-CEC; the TV also
// hears the name many others send with their picture (consoles, computers), and says when a plug moves.
var plugs = {}, plugWatch = null, plugTimer;
function watchPlugs() {
  if (!window.PalmServiceBridge) return;
  plugWatch = new PalmServiceBridge();
  plugWatch.onservicecallback = function (msg) {
    var m; try { m = JSON.parse(msg); } catch (e) { return; }
    if (m.returnValue === false) return void setTimeout(watchPlugs, 60000);
    if (!Array.isArray(m.devices)) return;
    var now = {};
    m.devices.forEach(function (d) {
      var port = /^HDMI_(\d)$/.exec(d.id);
      if (port) now[port[1]] = { name: d.hdmiPlugIn === false ? '' : sourceName(d), empty: d.hdmiPlugIn === false };
    });
    if (JSON.stringify(now) === JSON.stringify(plugs)) return;
    plugs = now;
    if (catalogue) drawCatalogue(catalogue);
    clearTimeout(plugTimer);
    plugTimer = setTimeout(loadCatalogue, 3000);          // a CEC device introduces itself a moment later
  };
  plugWatch.call('luna://com.webos.service.eim/getAllInputStatus', JSON.stringify({ subscribe: true }));
}
function inputPill(d) {
  var b = element('button', d.empty ? 'input empty' : 'input');
  b.innerHTML = d.port ? ICON.hdmi : ICON.screen;
  b.appendChild(document.createTextNode(d.label));
  b.onclick = function () { launch('input', d.id, d.label); };
  b.key = 'input ' + d.id;
  return b;
}
function fill(track, list) {
  track.innerHTML = ''; track.style.transform = '';
  list.forEach(function (b) { track.appendChild(b); });
  return list;
}
var catalogue = null;
function loadCatalogue() {
  clearTimeout(loadTimer);
  if (!GH) return;
  GH.catalogue(function (err, cat) {
    if (err) return void (loadTimer = setTimeout(loadCatalogue, 2000));   // Glasshouse may still be starting
    catalogue = cat; drawCatalogue(cat);
  });
}
function arranged(cat) { return [orderApps(cat.apps, [WEATHER, ALL_APPS], prefs.appOrder, prefs.homeApps), nameInputs(shownInputs(cat.inputs), plugs)]; }
function drawCatalogue(cat) {
  if (moving) return;                                                   // drawn again at the next change
  var list = arranged(cat), a = list[0], i = list[1], now = JSON.stringify(list);
  if (panel === 'library') setTimeout(refreshLibrary);                   // after the row
  if (now === seen) return;
  seen = now;
  var key = focused && focused.key;
  apps = fill($('apps'), a.map(appTile));
  inputs = fill($('inputs'), i.map(inputPill));
  if (panel === 'launcher' && (!focused || key)) {
    focus(apps.concat(inputs).filter(function (b) { return b.key === key; })[0] || apps[0] || $('toPhotos'));
  }
}
// Hold OK (or the pointer) on an app to pick it up, move it with the arrows, OK to put it down. Back puts it back.
var moving = null, held = null, holdTimer, byPointer = false, justLifted = false, orderBefore;
function hold(b, pointer) {
  if (moving) return;
  held = b; clearTimeout(holdTimer);
  holdTimer = setTimeout(function () { held = null; b.onhold(!!pointer); }, 550);
}
function letGo() { var b = held; held = null; clearTimeout(holdTimer); return b; }
function lift(b) {
  if (panel !== 'launcher' || apps.indexOf(b) < 0) return;
  orderBefore = apps.slice(); moving = b; justLifted = byPointer;
  b.classList.add('moving'); $('launcher').classList.add('editing');
  $('bin').setAttribute('aria-label', 'Remove ' + nameOf(b));
  $('bin').style.transition = 'none'; placeBin(); $('bin').offsetWidth; $('bin').style.transition = '';      // starts under this app
  $('launcher').classList.toggle('binning', !b.app.last);
  aim(null); touch();
}
function idOf(b) { return b.key.slice(4); }
function nameOf(b) { return b.app.title; }
function tileOf(id) { return apps.filter(function (b) { return idOf(b) === id; })[0]; }
// Above the row, and only while an app is picked up.
function hint(text) {
  if (text) $('hint').textContent = text;
  $('hint').classList.toggle('shown', !!text);
}
// While an app is picked up, the arrows move it, or are down at the buttons: aim is where they are. Only OK on
// the trash can takes the app off. All Apps has none: it is the way to the rest.
var aimed = null;
function aim(at) {
  if (at === 'bin' && moving.app.last) at = 'plus';
  aimed = at;
  focus(at ? $(at) : moving);
  hint(at === 'bin' ? 'OK to remove' : at === 'plus' ? '' : byPointer ? 'Click to place' : 'Left or Right to move  ·  OK when done');
  placeBin();
}
// The can sits under the app, and the plus on the right makes room if that is where the app is. Worked out from
// where the row is going to be, as it may still be sliding there.
function placeBin() {
  var track = $('apps'), at = /-?[\d.]+/.exec(track.style.transform), x = 88 + moving.offsetLeft - track.firstChild.offsetLeft + moving.offsetWidth / 2 + (at ? +at[0] : 0);
  $('bin').style.setProperty('--x', x + 'px');
  $('plus').style.right = Math.max(88, x + 70 > 1832 - $('plus').offsetWidth && !moving.app.last ? 1920 - x + 70 : 0) + 'px';
}
function editKey(k) {
  if (!aimed) return k === 'left' || k === 'right' ? shift(k === 'right' ? 1 : -1) : k === 'ok' || k === 'back' ? drop(k === 'ok') : k === 'down' ? aim('bin') : undefined;
  if (k === 'ok') $(aimed).click();
  else if (k === 'up' || k === 'back') aim(null);
  else if (k === 'left' || k === 'right') aim(aimed === 'bin' ? 'plus' : 'bin');
}
function shift(d) {
  var from = apps.indexOf(moving), to = Math.max(0, Math.min(apps.length - 1, from + d));
  if (to === from) return;
  glide(function () {
    apps.splice(to, 0, apps.splice(from, 1)[0]);
    $('apps').insertBefore(moving, apps[to + 1] || null);
  });
  justLifted = false;
  if (!byPointer) focus(moving);
  placeBin();
}
// Each tile that changes places glides there from where it was.
function glide(change) {
  var before = apps.slice(), was = before.map(function (b) { return b.offsetLeft; });
  change();
  before.forEach(function (b, i) {
    var by = b.parentNode && was[i] - b.offsetLeft;
    if (by && b.animate) b.animate([{ transform: 'translateX(' + by + 'px)' }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.32, .72, 0, 1)' });
  });
}
function takeOff() {
  if (!moving || moving.app.last) return;
  var b = moving, i = apps.indexOf(b), id = idOf(b);
  drop(true);
  glide(function () { apps.splice(i, 1); $('apps').removeChild(b); });
  putOnHome(id, false);
  if (catalogue) seen = JSON.stringify(arranged(catalogue));
  focus(apps[i] || apps[i - 1]);
}
// Added next to the app called after, or at the end, ahead of All Apps.
function putOnHome(id, on, after) {
  var picked = {}, order = apps.map(idOf).filter(function (x) { return x !== id; }), at = order.indexOf(after) + 1;
  Object.keys(prefs.homeApps).forEach(function (k) { picked[k] = prefs.homeApps[k]; });
  picked[id] = on;
  if (on) {
    if (!at) at = order.length - (order[order.length - 1] === ALL_APPS.id ? 1 : 0);
    order.splice(at, 0, id);
    setPref('appOrder', order);
  }
  setPref('homeApps', picked);
}
// The plus: pick an app from those not on the home row. It lands beside the one that was picked up, ready to be moved.
var picking = null;
function pickApp() { var after = idOf(moving); drop(true); picking = after; open('library'); }
function pickedApp(a) {
  var after = picking;
  putOnHome(a.id, true, after);
  open('launcher', tileOf(after)); drawCatalogue(catalogue);
  byPointer = false; lift(tileOf(a.id));
}

/* ---------- All Apps ---------- */
var lib = [], libRows = [], libSeen = '', swallow = false, armed = null, noteTimer, ACROSS = 6;
function note(text, ms) {
  clearTimeout(noteTimer);
  $('libNote').textContent = text || (picking ? lib.length ? '' : 'Every app is already on the home screen' : '');
  if (ms) noteTimer = setTimeout(note, ms);
}
function buildLibrary() {
  if (!catalogue) return;
  function byName(a, b) { return a.title.localeCompare(b.title); }
  var all = realApps(catalogue.apps).concat(WEATHER), home = arranged(catalogue)[0].filter(function (a) { return !a.last; });
  var rest = all.filter(function (a) { return !onHome(a, prefs.homeApps); }).sort(byName), first = prefs.appSort === 'home';
  var parts = picking ? [['', rest]] : first ? [['On the Home Screen', home], ['Other Apps', rest]] : [['', all.sort(byName)]];
  $('libTitle').textContent = picking ? 'Add Apps' : 'All Apps';
  $('sort').classList.toggle('away', !!picking);
  sorts.forEach(function (b, i) { b.classList.toggle('on', !!i === first); });
  var now = JSON.stringify([!!picking, parts]);
  if (now !== libSeen) {
    libSeen = now; armed = null; lib = []; libRows = []; $('lib').innerHTML = '';
    parts.forEach(function (p) {
      if (!p[1].length) return;
      if (p[0]) $('lib').appendChild(element('h2', '', p[0]));
      p[1].forEach(function (a, i) {
        var b = libraryTile(a);
        if (i % ACROSS) libRows[libRows.length - 1].push(b); else libRows.push([b]);
        lib.push(b); $('lib').appendChild(b);
      });
    });
    note();
  }
}
function libraryTile(a) {
  var b = appTile(a), open = b.onclick;
  b.key = 'lib ' + a.id; b.onmouseenter = null;
  b.appendChild(element('span', 'act'));
  b.onclick = function () {
    letGo();
    if (swallow) swallow = false;               // the pointer letting go after the hold
    else if (picking) pickedApp(a);
    else if (armed === b) confirmArmed();
    else open();
  };
  b.onhold = function (pointer) { if (picking) return pickedApp(a); swallow = pointer; arm(b); };
  return b;
}
// Holding OK only offers the change; OK again makes it, anything else drops it.
function arm(b) {
  var on = onHome(b.app, prefs.homeApps), act = b.lastChild;
  focus(b); armed = b; touch();
  act.className = on ? 'act red' : 'act';
  act.innerHTML = on ? ICON.bin : ICON.plus;
  b.classList.toggle('off', on); b.classList.add('armed');
  note(on ? 'OK to remove from the home screen' : 'OK to add to the home screen');
}
function disarm() { if (!armed) return; armed.classList.remove('armed', 'off'); armed = null; swallow = false; note(); }
function confirmArmed() {
  var a = armed.app, on = !onHome(a, prefs.homeApps);
  disarm(); putOnHome(a.id, on); drawCatalogue(catalogue); refreshLibrary();
  note(on ? 'Added' : 'Removed', 2500);
}
function refreshLibrary() {
  if (panel !== 'library') return;
  var key = focused && focused.key, was = libSeen;
  buildLibrary();
  if (was !== libSeen && !(focused && document.contains(focused))) focus(lib.filter(function (b) { return b.key === key; })[0] || lib[0]);
}
var sorts = [].slice.call($('sort').children);
sorts.forEach(function (b, i) {
  b.onclick = function () { setPref('appSort', i ? 'home' : 'name'); buildLibrary(); };
});
function drop(keep) {
  if (!moving) return;
  moving.classList.remove('moving'); $('launcher').classList.remove('editing', 'binning'); aimed = null; hint('');
  if (!keep) { apps = orderBefore; apps.forEach(function (b) { $('apps').appendChild(b); }); }
  var b = moving; moving = null; focus(b);
  if (keep && apps.some(function (x, i) { return x !== orderBefore[i]; })) setPref('appOrder', apps.map(idOf));
  if (catalogue) { seen = JSON.stringify(arranged(catalogue)); }
}
// A click while an app is picked up puts it down. The first one is only the pointer letting go after the hold.
function dropped() {
  letGo();
  if (!moving) return false;
  if (justLifted) justLifted = false; else drop(true);
  return true;
}
document.addEventListener('mouseup', function () { letGo(); });
function launch(kind, id, title) {
  if (!GH) return;
  leaving = true;
  GH.open(kind, id, function (err) {
    if (!err) return;
    leaving = false;
    toast("Couldn't open " + title);
  });
}

/* ---------- Photo browser ---------- */
var thumbs = null;
function buildThumbs() {
  if (thumbs) return;
  thumbs = PHOTOS.map(function (p, i) {
    var b = element('button', 'thumb'), im = element('img');
    b.setAttribute('aria-label', 'Photo ' + (i + 1));
    im.src = 'thumbs/' + p.f; im.alt = '';
    b.appendChild(im);
    b.onclick = function () { if (i !== current) show(i); };
    $('photos').appendChild(b);
    return b;
  });
  markCurrent();
}
function markCurrent() {
  (thumbs || []).forEach(function (t, i) { t.classList.toggle('current', i === current); });
  $('count').textContent = PHOTOS.length ? (current + 1) + ' of ' + PHOTOS.length : '';
}

/* ---------- Settings ---------- */
var INTERVALS = [['10', '10 seconds'], ['30', '30 seconds'], ['60', '1 minute'], ['300', '5 minutes'], ['900', '15 minutes'],
  ['1800', '30 minutes'], ['3600', '1 hour'], ['14400', '4 hours'], ['28800', '8 hours'], ['43200', '12 hours'], ['86400', '1 day'], ['604800', '1 week']];
var IDLE = [['5', 'After 5 minutes'], ['10', 'After 10 minutes'], ['20', 'After 20 minutes'], ['30', 'After 30 minutes'], ['60', 'After 1 hour'], ['0', 'Never']];
var HOURS = [];
for (var hour = 0; hour < 24; hour++) HOURS.push([String(hour), (hour % 12 || 12) + (hour < 12 ? ' AM' : ' PM')]);
var CHOICES = { interval: INTERVALS, idleReturn: IDLE, dimFrom: [['sunset', 'Sunset'], ['sunset1', '1 hour after sunset'], ['sunset2', '2 hours after sunset']].concat(HOURS), sleepFrom: HOURS, wakeAt: HOURS, nightAfter: [['60', '1 minute'], ['300', '5 minutes'], ['600', '10 minutes'], ['1800', '30 minutes'], ['3600', '1 hour']],
  offAfter: [['0', 'TV Default'], ['15', '15 minutes'], ['30', '30 minutes'], ['60', '1 hour'], ['120', '2 hours'], ['240', '4 hours']],
  sleepTimer: [['0', 'Off'], ['15', '15 minutes'], ['30', '30 minutes'], ['60', '1 hour'], ['90', '1½ hours'], ['120', '2 hours'], ['180', '3 hours']],
  weekend: [['same', 'Same as Weekdays'], ['off', 'Screen Off'], ['photos', 'Dark Photos']],
  dimTo: [['75', '75%'], ['50', '50%'], ['25', '25%'], ['10', '10%']], sleepShow: [['photos', 'Dark Photos'], ['off', 'Screen Off']], sleepLevel: [['45', 'Brighter'], ['28', 'Dark'], ['14', 'Darkest']],
  sleepEvery: [['60', '1 minute'], ['120', '2 minutes'], ['300', '5 minutes'], ['600', '10 minutes'], ['1800', '30 minutes'], ['3600', '1 hour']],
  sleepBacklight: [['keep', 'Unchanged'], ['50', '50%'], ['25', '25%'], ['10', '10%'], ['0', 'Lowest']],
  units: [['auto', 'Automatic'], ['f', 'Fahrenheit'], ['c', 'Celsius']] };
// Each pane: its groups, and in them [key, label, what to do after a change].
var FORM = { settings: [
  ['Home', [['homeOpensApps', 'Home Button Opens Apps'], ['downOpensInputs', 'Down Button Opens Inputs'],
    ['standby', 'Standby and Sleep', function () { open('standby'); }], ['tv', 'TV Settings', openTvSettings]]],
  ['Photos', [['keep', 'Keep This Photo', keepChanged], ['interval', 'Change Photo Every', restart], ['shuffle', 'Shuffle', reorder],
    ['shift', 'Shift to Prevent Burn-In', drift]]],
  ['Clock and Weather', [['clock', 'Show Clock', applyWidgets], ['h24', '24-Hour Time', tick],
    ['weather', 'Show Weather', loadWeather], ['city', 'Weather Location', function () { openPlaces('settings'); }], ['units', 'Temperature', drawWeather]]]
], standby: [
  ['Sleep Timer', [['sleepTimer', 'Turn Off In', startTimer]]],
  ['When Nobody Is Using the TV', [['alwaysOn', 'Always On', drawRows], ['idleReturn', 'Return to Wallpaper'], ['offAfter', 'Turn Off After'],
    ['saverInfo', 'Show Clock and Weather', applyWidgets], ['nightAfter', 'Dim and Sleep After']]],
  ['Dim', [['nightDim', 'Dim at Night', drawRows], ['dimFrom', 'Dim From'], ['dimTo', 'Dim To']]],
  ['Sleep', [['nightSleep', 'Sleep at Night', drawRows], ['sleepFrom', 'Sleep From'], ['sleepShow', 'While Asleep', drawRows], ['weekend', 'On Weekends', drawRows],
    ['sleepLevel', 'Photo Brightness'], ['sleepEvery', 'Change Photo Every'], ['sleepBacklight', 'Backlight'], ['sleepInfo', 'Show Clock and Weather']]],
  ['Wake', [['wakeAt', 'Wake At'], ['powerOn', 'Start Here at Power-On']]]
] };
var LINKS = ['tv', 'city', 'standby'];
var rows = [];
function row(key) { return rows.filter(function (b) { return b.key === key; })[0]; }
function rowsOf(pane) { return rows.filter(function (b) { return b.pane === pane; }); }
// What tonight will look like, in words, at the top of Standby and Sleep.
function drawPlan() {
  function at(h) {
    var m = Math.round(h * 60) % 1440, hour = Math.floor(m / 60), min = ('0' + m % 60).slice(-2);
    return prefs.h24 ? hour + ':' + min : (hour % 12 || 12) + (min === '00' ? '' : ':' + min) + (hour < 12 ? ' AM' : ' PM');
  }
  var start = dimStart(), dims = prefs.nightDim && start !== +prefs.wakeAt, sleeps = prefs.nightSleep && prefs.sleepFrom !== prefs.wakeAt, parts = [];
  if (dims && !(sleeps && within(+prefs.sleepFrom, +prefs.wakeAt, start))) parts.push('Dims ' + at(start));
  if (sleeps) parts.push((prefs.sleepShow === 'off' ? 'Screen off ' : 'Sleeps ') + at(+prefs.sleepFrom));
  if (parts.length) parts.push('Wakes ' + at(+prefs.wakeAt));
  if (weekend()) parts = [prefs.weekend === 'off' ? 'Screen off all weekend' : 'Asleep all weekend', 'Wakes Monday ' + at(+prefs.wakeAt)];
  var end = new Date(prefs.sleepAt * 1000);
  $('plan').textContent = prefs.sleepTimer !== '0' ? 'Turns off at ' + at(end.getHours() + end.getMinutes() / 60) : parts.length ? parts.join('  ·  ') : 'Stays bright all night';
}
// The helper on the TV switches it off at this time (in seconds), and then clears both.
function startTimer() { setPref('sleepAt', prefs.sleepTimer === '0' ? 0 : Math.round(Date.now() / 1000) + prefs.sleepTimer * 60); }
// Rows that do nothing while another setting is off.
function pointless(key) {
  if (key === 'interval' || key === 'shuffle') return prefs.keep;
  if (key === 'offAfter') return prefs.alwaysOn;
  if (key === 'dimFrom' || key === 'dimTo') return !prefs.nightDim;
  if (key === 'wakeAt' || key === 'nightAfter') return !prefs.nightDim && !prefs.nightSleep && prefs.weekend === 'same';
  if (key === 'sleepFrom' || key === 'sleepShow') return !prefs.nightSleep;
  return /^sleep(?!Timer)/.test(key) && prefs.weekend !== 'photos' && (!prefs.nightSleep || prefs.sleepShow === 'off');
}
function choice(key) {
  for (var i = 0; i < CHOICES[key].length; i++) if (CHOICES[key][i][0] === prefs[key]) return i;
  return key === 'interval' ? 7 : key === 'idleReturn' ? 1 : 0;
}
Object.keys(FORM).forEach(function (pane) { FORM[pane].forEach(function (g) {
  var group = element('div', 'group');
  g[1].forEach(function (r) {
    var key = r[0], link = LINKS.indexOf(key) >= 0, b = element('button', 'row'), end = element('div', CHOICES[key] || link ? 'value' : 'switch');
    b.appendChild(element('span', '', r[1])); b.appendChild(end);
    b.draw = function () {
      b.classList.toggle('idle', !!pointless(key));
      if (key === 'tv' || key === 'standby') { end.innerHTML = ICON.next; return; }
      if (key === 'city') { end.textContent = placed() ? PLACE.name : 'Not Set'; return; }
      if (CHOICES[key]) { end.innerHTML = CHOICES[key][choice(key)][1] + ICON.updown; return; }
      var on = key === 'powerOn' ? powerOn : prefs[key];
      end.classList.toggle('on', on);
      b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', on);
    };
    b.change = function (d) {
      if (key === 'powerOn') return setPowerOn(!powerOn);
      if (CHOICES[key]) setPref(key, CHOICES[key][(choice(key) + d + CHOICES[key].length) % CHOICES[key].length][0]);
      else if (!link) setPref(key, !prefs[key]);
      b.draw();
      if (r[2]) r[2]();
      if (pane === 'standby') drawPlan();
    };
    b.adjustable = !!CHOICES[key]; b.key = key; b.pane = pane;
    b.onclick = function () { b.change(1); };
    b.draw();
    group.appendChild(b); rows.push(b);
  });
  var form = $(pane).querySelector('.form');
  form.appendChild(element('div', 'group-title', g[0])); form.appendChild(group);
}); });
// Whether switching the TV on starts here. The TV's own setting, held by Glasshouse.
var powerOn = false;
function api(method, url, body, cb) {
  var x = new XMLHttpRequest();
  x.open(method, url);
  x.timeout = 10000;
  if (body) x.setRequestHeader('Content-Type', 'application/json');
  x.onloadend = function () {
    var d = null;
    try { d = JSON.parse(x.responseText); } catch (e) {}
    cb(x.status === 200 && d && d.ok !== false ? d : null);
  };
  x.send(body ? JSON.stringify(body) : null);
}
function drawRows() { rows.forEach(function (r) { r.draw(); }); drawPlan(); }
function loadPowerOn() {
  if (GH) api('GET', '/api/home', null, function (d) { if (d) { powerOn = !!d.homeAutoLaunch; drawRows(); } });
}
function setPowerOn(on) {
  powerOn = on; drawRows();
  api('POST', '/api/control', { action: 'homeAutoLaunch', value: on }, function (d) {
    if (d) return;
    powerOn = !on; drawRows();
    toast("Couldn't change that setting");
  });
}
function openTvSettings() {
  // LG's settings app isn't in Glasshouse's list, so the TV is asked directly.
  if (!window.PalmServiceBridge) return toast("Couldn't open TV Settings");
  bridge = new PalmServiceBridge();
  bridge.onservicecallback = function (msg) {
    var ok; try { ok = JSON.parse(msg).returnValue !== false; } catch (e) {}
    if (!ok) toast("Couldn't open TV Settings");
  };
  bridge.call('luna://com.webos.applicationManager/launch', JSON.stringify({ id: 'com.palm.app.settings' }));
}
var bridge;       // kept, or its reply is lost

/* ---------- Choosing the weather's location ---------- */
// Letters on screen rather than the TV's own keyboard, which would cover the results.
var typed = '', keyRows = [], found = [], placesFrom = '', searchTimer, search;
'abcdefghijklmnopqrstuvwxyz'.split('').concat('Space', 'Delete').forEach(function (k, i) {
  var b = element('button', 'key', k.length > 1 ? '' : k.toUpperCase());
  if (k.length > 1) { b.innerHTML = ICON[k.toLowerCase()]; b.setAttribute('aria-label', k); }
  b.onclick = function () { type(k); };
  if (i % 7 === 0) keyRows.push([]);
  keyRows[keyRows.length - 1].push(b);
  $('keys').appendChild(b);
});
function openPlaces(from) { placesFrom = from; typed = ''; open('places', keyRows[0][0]); lookUp(); }
function type(k) {
  if (k === 'Delete') typed = typed.slice(0, -1);
  else if (typed.length < 40) typed += k === 'Space' ? (typed && !/ $/.test(typed) ? ' ' : '') : k;
  lookUp();
}
function lookUp() {
  var text = typed.trim();
  $('query').textContent = typed.replace(/(^| )[a-z]/g, function (c) { return c.toUpperCase(); }) || 'City or town';
  $('query').classList.toggle('empty', !typed);
  clearTimeout(searchTimer);
  if (search) { search.onloadend = null; search.abort(); search = null; }
  if (text.length < 2) return list(zoneCity() ? [['Automatic', zoneCity(), function () { choose('', null); }]] : []);
  searchTimer = setTimeout(function () {
    search = geocode(text, function (err, results) {
      search = null;
      if (err) return list([], "Couldn't search. Is the TV online?");
      list(results.slice(0, 5).map(function (r) {
        var area = r.admin1 && r.admin1 !== r.name ? r.admin1 : '';
        return [r.name, [area, r.country || r.country_code].filter(Boolean).join(', '), function () {
          var q = [r.name, area, r.country_code].filter(Boolean).join(', ').slice(0, 80);
          choose(q, placeFrom(r, q));
        }];
      }), 'No matches');
    });
  }, 350);
}
function list(items, none) {
  var had = found.indexOf(focused);
  $('found').innerHTML = '';
  found = items.map(function (it) {
    var b = element('button', 'row');
    b.appendChild(element('span', '', it[0])); b.appendChild(element('div', 'value', it[1]));
    b.onclick = it[2];
    $('found').appendChild(b);
    return b;
  });
  $('noPlace').textContent = items.length ? '' : none || '';
  if (panel === 'places' && had >= 0) focus(found[Math.min(had, found.length - 1)] || keyRows[0][0]);
}
function choose(city, place) {
  setPref('city', city);
  if (place) setPlace(place); else { PLACE = null; loadWeather(); drawRows(); }
  back();
  toast('Weather for ' + (place ? place.name : zoneCity()));
}

/* ---------- Focus and panels ---------- */
var PANELS = ['launcher', 'library', 'browser', 'settings', 'standby', 'forecast', 'places'];
var panel = '', focused = null, idleTimer, toastTimer;
function focus(el, still) {
  if (armed && el !== armed) disarm();
  if (focused) focused.classList.remove('focus');
  focused = el || null;
  if (!el) return;
  el.classList.add('focus');
  if (!still && rows.indexOf(el) >= 0) {
    var form = el.parentNode.parentNode, room = form.parentNode.clientHeight - 40;
    form.style.transform = 'translateY(' + -Math.max(0, Math.min(form.offsetHeight - room, el.offsetTop + 30 - room / 2)) + 'px)';
  }
  if (el.parentNode.id === 'lib' && !still) {
    var tall = $('lib').offsetHeight, most = Math.max(0, tall - 900);
    $('lib').style.transform = 'translateY(' + -Math.max(0, Math.min(most, el.offsetTop - 330)) + 'px)';
  }
  var track = el.parentNode;
  if (still || !track.classList.contains('track')) return;
  // Keep the focused tile centred, without running past either end.
  var view = track.parentNode.clientWidth - (track.id === 'inputs' ? 108 : 176), last = track.lastChild, total = last.offsetLeft + last.offsetWidth - track.firstChild.offsetLeft;
  var x = el.offsetLeft - track.firstChild.offsetLeft + el.offsetWidth / 2 - view / 2;
  track.style.transform = 'translateX(' + -Math.max(0, Math.min(total - view, x)) + 'px)';
}
// The apps are drawn before they are needed, and the photo browser's thumbnails put in place. No other panel is
// kept drawn: each is another layer for the TV to carry, which made opening Settings rougher (measured on webOS 10).
var warmTimer;
function warmSoon() {                          // once the remote has been still for a moment, never during a movement
  clearTimeout(warmTimer);
  warmTimer = setTimeout(warm, 1300);
}
function warm() {
  $('launcher').classList.toggle('warm', !panel && !asleep && !sleeping);
  if (panel === 'launcher') { buildThumbs(); buildLibrary(); }
}
function open(name, target) {
  if (name === 'browser' && !PHOTOS.length) return toast('No photos yet. Add some with tools/wallpapers.sh', 6000);
  if (panel === 'forecast' && name !== 'forecast') setTimeout(function () { if (panel !== 'forecast') clearSky(); }, 900);
  drop(true); disarm();
  if (name !== 'library') picking = null;
  panel = name;
  if (name) $('toast').classList.remove('shown');
  if (name === 'browser') buildThumbs();
  if (name === 'library') { buildLibrary(); note(); }
  if (FORM[name]) loadPrefs();
  if (name === 'standby') { drawPlan(); loadPowerOn(); }
  if (name === 'forecast') { showDays(false); drawForecast(); loadWeather(); }
  PANELS.forEach(function (p) { $(p).classList.toggle('shown', p === name); });
  root.classList.toggle('open', !!name);
  root.classList.toggle('lifted', name === 'launcher' || name === 'browser');
  warmSoon();
  focus(target || (name === 'launcher' ? apps[0] || $('toPhotos') : name === 'browser' ? thumbs[current] : name === 'library' ? lib[0] || null : FORM[name] ? rowsOf(name)[0] : name === 'forecast' ? ($('fxSwitch').hidden ? $('fxWhere') : $('fxSwitch')) : null));
  touch();
}
// Down from the wallpaper: straight to the inputs.
function openInputs() {
  if (prefs.downOpensInputs && inputs.length) open('launcher', inputs[0]);
  else open('browser');
}
function touch() {
  lastTouch = performance.now(); dim(); warmSoon();
  clearTimeout(idleTimer);
  if (panel && !asleep) idleTimer = setTimeout(function () { open(''); }, panel === 'forecast' ? 180000 : 45000);
}
function back() {
  if (panel === 'library') return armed ? disarm() : open('launcher', tileOf(picking || ALL_APPS.id));
  if (panel === 'browser') open('launcher', $('toPhotos'));
  else if (panel === 'standby') open('settings', row('standby'));
  else if (panel === 'settings') open('launcher', $('toSettings'));
  else if (panel === 'places' && placesFrom === 'forecast') open('forecast', $('fxWhere'));
  else if (panel === 'places') open('settings', row('city'));
  else if (panel === 'forecast') open('launcher', apps.filter(function (b) { return b.key === 'app weather'; })[0]);
  else open('');
}
function toast(text, ms) {
  $('toast').textContent = text;
  $('toast').classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { $('toast').classList.remove('shown'); }, ms || 2600);
}
$('plus').innerHTML = ICON.plus + '<span>Add Apps</span>';
$('plus').onclick = pickApp;
$('bin').innerHTML = ICON.bin;
$('bin').onclick = takeOff;
$('toPhotos').innerHTML = ICON.photos;
$('toSettings').innerHTML = ICON.gear;
$('toPhotos').onclick = function () { open('browser'); };
$('toSettings').onclick = function () { open('settings'); };
$('keep').innerHTML = ICON.pin + '<span>Keep This Photo</span>';
$('keep').onclick = function () { setKeep(!prefs.keep); };

// The rows of the open panel, top to bottom.
function grid() {
  if (panel === 'launcher') return [apps, inputs.concat($('toPhotos'), $('toSettings'))].filter(function (r) { return r.length; });
  if (panel === 'browser') return [[$('keep')], thumbs];
  if (panel === 'library') return picking ? libRows : [sorts].concat(libRows);
  if (panel === 'forecast') return [[$('fxSwitch'), $('fxWhere')].filter(function (b) { return !b.hidden; })];
  if (panel === 'places') return keyRows.concat(found.map(function (b) { return [b]; }));
  return rowsOf(panel).map(function (r) { return [r]; });
}
function vertical(d) {
  if (panel === 'forecast') { if (d > 0) back(); return; }
  var g = grid(), y = 0;
  g.forEach(function (r, i) { if (r.indexOf(focused) >= 0) y = i; });
  if (d > 0 && y === g.length - 1) { if (!FORM[panel] && panel !== 'places' && panel !== 'library') open(''); return; }
  var row = g[y + d];
  if (!row) return;
  if (panel === 'browser' && row === thumbs) return focus(thumbs[current]);
  // Land on whatever is nearest on screen.
  var from = focused.getBoundingClientRect(), x = from.left + from.width / 2, best = row[0], gap = Infinity;
  row.forEach(function (b) {
    var r = b.getBoundingClientRect(), dist = Math.abs(r.left + r.width / 2 - x);
    if (r.left >= 0 && r.right <= 1920 && dist < gap) { gap = dist; best = b; }
  });
  focus(best);
}
function horizontal(d) {
  if (focused && focused.adjustable) return focused.change(d);
  grid().forEach(function (r) {
    var i = r.indexOf(focused);
    if (i >= 0 && r[i + d]) { focus(r[i + d]); d = 0; }
  });
}

var KEYS = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 461: 'back', 27: 'back',
  415: 'play', 19: 'pause', 413: 'pause', 10252: 'toggle' };
document.addEventListener('keyup', function (e) {
  if (KEYS[e.keyCode] !== 'ok') return;
  var b = letGo();
  if (b && b === focused) b.click();
});
document.addEventListener('keydown', function (e) {
  // A keyboard plugged into the TV can type the city.
  if (panel === 'places' && (/^[a-z ]$/i.test(e.key) || e.keyCode === 8)) {
    e.preventDefault(); touch();
    return type(e.keyCode === 8 ? 'Delete' : e.key === ' ' ? 'Space' : e.key.toLowerCase());
  }
  var k = KEYS[e.keyCode];
  if (!k) return;
  e.preventDefault();
  if (e.repeat && (!panel || k === 'ok' || k === 'back')) return;
  touch();
  if (k !== 'ok') letGo();
  if (moving) return editKey(k);
  if (armed) { if (k === 'ok') return confirmArmed(); disarm(); if (k === 'back') return; }
  if (k === 'ok' && focused && focused.onhold) return hold(focused);      // opens when OK is let go
  if (k === 'back') return back();
  if (k === 'play' || k === 'pause') return setKeep(k === 'pause');
  if (k === 'toggle') return setKeep(!prefs.keep);
  if (!panel) return k === 'left' ? step(-1) : k === 'right' ? step(1) : k === 'down' ? openInputs() : open('launcher');
  if (k === 'ok') { if (focused) focused.click(); }
  else if (k === 'up' || k === 'down') vertical(k === 'down' ? 1 : -1);
  else horizontal(k === 'right' ? 1 : -1);
});
// Magic Remote pointer and wheel
document.addEventListener('mouseover', function (e) {
  var b = e.target.closest('button');
  if (b && panel) { focus(b, true); touch(); }
});
document.addEventListener('mousemove', touch);
document.addEventListener('click', function (e) {
  if (e.isTrusted && !e.target.closest('.panel')) open(panel ? '' : 'launcher');
});
if (GH && GH.onWheel) GH.onWheel(function (d) { if (FORM[panel]) vertical(d); else if (panel === 'launcher' || panel === 'browser') horizontal(d); touch(); });

/* ---------- Sleeping behind apps, and the Home button ---------- */
var asleep = false, leaving = false, lastBeat = Date.now(), screenOff = false, wokeAt = 0;
// The TV was just switched on, seen as a gap in the heartbeats or the screen coming back.
function noticeWake(off) {
  if (Date.now() - lastBeat > 60000 || (screenOff && !off)) wokeAt = Date.now();
  lastBeat = Date.now(); screenOff = off;
  return Date.now() - wokeAt < 6000;
}
function sleep(on) {
  if (on === asleep) return;
  asleep = on;
  if (on) {
    [slideTimer, clockTimer, wxTimer, idleTimer].forEach(clearTimeout); dim();
    if (wxRequest) wxRequest.abort();
  } else {
    leaving = false; arrivedAt = Date.now();
    loadPrefs(); clockLoop(); schedule(); loadWeather(); loadCatalogue(); touch();
  }
}
function covered() { return document.hidden || !!(GH && GH.isCovered()); }
document.addEventListener('visibilitychange', function () { sleep(covered()); });
// Home opens the apps, and closes them again. The TV can report one press several times, so a report
// close behind another is the same press; coming back from an app settles for longer.
var lastHome = 0, arrivedAt = 0;
document.addEventListener('webOSRelaunch', function (e) {
  if (e.detail && e.detail.preload) return;               // loaded ahead of time, not opened
  var now = Date.now(), again = now - lastHome < 400, justWoke = noticeWake(false);
  sleep(false); leaving = false;
  if (e.detail && e.detail.standby) return open('');        // sent by the Always On helper when an app was left idle
  lastHome = now;
  if (justWoke || !prefs.homeOpensApps) open('');
  else if (panel !== 'launcher') { if (!again) open('launcher'); }
  else if (!again && now - arrivedAt > 1500) open('');
});
if (GH) {
  GH.onCovered(function () { sleep(covered()); });
  GH.onChanged(loadCatalogue);
  GH.storage.onChange(loadPrefs);
  if (GH.onBeat) GH.onBeat(function (v) {
    if (!noticeWake(v.screenOff)) return;
    if (panel) open(''); else touch();                    // switching on starts on the wallpaper, awake
  });
}

/* ---------- Start ---------- */
reorder(); drawKeep(); applyWidgets();
setTimeout(begin, 2500);          // if the saved settings are slow to arrive
clockLoop(); loadWeather(); loadPrefs(); loadCatalogue(); watchPlugs();
