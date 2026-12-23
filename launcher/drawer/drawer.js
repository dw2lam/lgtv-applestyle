'use strict';
// The Input button's drawer: apps and inputs over whatever is on, which keeps playing behind it.
// It is loaded hidden ahead of time, so that a press only has to show it. tiles.js is the launcher's own.
var GLASSHOUSE = 'http://127.0.0.1:8080', HELPER = 'http://127.0.0.1:8791';
var $ = function (id) { return document.getElementById(id); };
var SHEET = { left: 48, top: 756, width: 1824, height: 284 };
var apps = [], inputs = [], plugs = {}, catalogue = null, seen = '', now = '', focused = null, shown = false, moved = false, idle, retry, order, picked, h24 = false;

/* ---------- What it shows ---------- */
function get(url, done) {
  var x = new XMLHttpRequest();
  x.open('GET', url); x.timeout = 5000;
  x.onload = function () { var d = null; try { d = JSON.parse(x.responseText); } catch (e) {} done(d); };
  x.onerror = x.ontimeout = function () { done(null); };
  x.send();
}
function call(uri, params, done) {
  if (!window.PalmServiceBridge) return null;
  var b = new PalmServiceBridge();
  b.onservicecallback = function (m) { try { m = JSON.parse(m); } catch (e) { return; } done(m, b); };
  b.call('luna://' + uri, JSON.stringify(params));
  return b;
}
function appTile(a) {
  var b = element('button', 'app'), tile = element('i', '', a.icon ? '' : a.title.charAt(0)), img = element('img');
  if (a.glyph) {
    tile.className = 'glyph glyph-' + a.glyph; tile.innerHTML = ICON[a.glyph];
  } else if (a.icon) {
    img.alt = '';
    img.onload = function () {
      tint(tile, img, '94px');
      // Shrunk to the size it is shown at, while there is time: drawing the full-size icons held up the slide.
      var c = element('canvas'), size = 2 * (parseInt(img.style.width, 10) || 72);
      c.width = c.height = size; c.style.width = c.style.height = size / 2 + 'px';
      var g = c.getContext('2d', { willReadFrequently: true }), k = Math.min(size / img.naturalWidth, size / img.naturalHeight);
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, (size - img.naturalWidth * k) / 2, (size - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
      if (img.parentNode) tile.replaceChild(c, img);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = function () { tile.textContent = a.title.charAt(0); };
    // Fetched rather than linked, or the page may not read the icon's colour.
    var x = new XMLHttpRequest();
    x.open('GET', GLASSHOUSE + a.icon); x.responseType = 'blob';
    x.onload = function () { img.src = URL.createObjectURL(x.response); };
    x.onerror = img.onerror;
    x.send();
    tile.appendChild(img);
  }
  b.appendChild(tile);
  b.appendChild(element('b', '', a.title));
  return ready(b, a.id, a.opens);
}
function inputPill(d) {
  var b = element('button', d.empty ? 'input empty' : 'input');
  b.innerHTML = d.port ? ICON.hdmi : ICON.screen;
  b.appendChild(document.createTextNode(d.label));
  return ready(b, d.id, catalogue.inputs.filter(function (x) { return x.id === d.id; })[0].opens);
}
function ready(b, id, opens) {
  b.key = id; b.app = opens.id;
  b.onclick = function () { launch(opens); };
  b.onmouseenter = function () { focus(b); };
  return b;
}
function fill(track, list) {
  track.innerHTML = '';
  list.forEach(function (b) { track.appendChild(b); });
  return list;
}
// The order and the hidden ones set on Glasshouse's dashboard, as its own launcher kit reads them.
function arrange(c) {
  var layout = c.layout || {}, hidden = layout.hidden || {}, rows = layout.hiddenRows || [], order = c.order || {};
  function inOrder(list, ids) {
    return (ids || []).map(function (id) { return list.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean)
      .concat(list.filter(function (x) { return (ids || []).indexOf(x.id) < 0; }));
  }
  function away(row, id) { return rows.indexOf(row) >= 0 || (hidden[row] || []).indexOf(id) >= 0; }
  return {
    apps: inOrder(c.apps, order.app).map(function (a) {
      return { id: a.id, title: a.title, icon: a.icon, hidden: away('app', a.id), folder: (layout.folder || []).indexOf(a.id) >= 0, opens: { id: a.id } };
    }),
    inputs: inOrder(c.devices, order.dev).map(function (d) {
      var opens = d.appId ? { id: d.appId, params: d.params || (d.deviceId ? { requestDevice: d.deviceId } : {}) } :
        { id: 'com.webos.app.' + d.input, params: d.uniqueId > 0 && d.uniqueId < 15 ? { id: 'uniqueId', value: String(d.uniqueId) } : {} };
      return { id: d.id, title: d.name, port: d.port || 0, tuner: !!d.tuner, unused: !!d.unused,
        hidden: away('dev', d.id) || (!!d.unused && !!layout.hideUnused), opens: opens };
    })
  };
}
function load() {
  clearTimeout(retry);
  get(GLASSHOUSE + '/api/home/store', function (s) {      // as arranged in the launcher
    s = s && s.values || {}; order = s.appOrder; picked = s.homeApps; h24 = !!s.h24; tick(); draw();
  });
  get(GLASSHOUSE + '/api/home/catalogue', function (cat) {
    if (!cat || !cat.apps || !cat.devices) return void (retry = setTimeout(load, 5000));      // Glasshouse may still be starting
    catalogue = arrange(cat); draw();
  });
}
function draw() {
  if (!catalogue) return;
  // Folders open inside the launcher, and pages are the launcher's to open.
  var a = orderApps(catalogue.apps, null, order, picked).filter(function (x) { return !x.folder && !/^page:/.test(x.id); });
  var i = nameInputs(shownInputs(catalogue.inputs), plugs), next = JSON.stringify([a, i]), key = focused && focused.key;
  if (next === seen) return;
  seen = next;
  apps = fill($('apps'), a.map(appTile));
  inputs = fill($('inputs'), i.map(inputPill));
  mark();
  if (shown) focus(moved && apps.concat(inputs, $('home')).filter(function (b) { return b.key === key; })[0] || inputs[0] || apps[0] || $('home'));
}
function mark() { inputs.forEach(function (b) { b.classList.toggle('now', b.app === now); }); }
function watchPlugs() {
  call('com.webos.service.eim/getAllInputStatus', { subscribe: true }, function (m) {
    if (m.returnValue === false) return void setTimeout(watchPlugs, 60000);
    if (!Array.isArray(m.devices)) return;
    var next = {};
    m.devices.forEach(function (d) {
      var port = /^HDMI_(\d)$/.exec(d.id);
      if (port) next[port[1]] = { name: d.hdmiPlugIn === false ? '' : sourceName(d), empty: d.hdmiPlugIn === false };
    });
    if (JSON.stringify(next) === JSON.stringify(plugs)) return;
    plugs = next; draw(); setTimeout(load, 3000);
  });
}

/* ---------- Moving about ---------- */
function reveal(b) {
  var track = b.parentNode;
  if (!track || !track.classList.contains('track')) return;
  var view = track.parentNode.clientWidth - 72, at = b.offsetLeft - track.offsetLeft, end = at + b.offsetWidth, x = track.x || 0;
  if (at < x + 60) x = Math.max(0, at - 120);
  if (end > x + view - 60) x = Math.min(track.scrollWidth - view, end - view + 120);
  track.x = Math.max(0, x);
  track.style.transform = track.x ? 'translateX(' + -track.x + 'px)' : '';
}
function focus(b) {
  if (!b || b === focused) return;
  if (focused) focused.classList.remove('focus');
  focused = b; b.classList.add('focus'); reveal(b);
}
function rowOf(b) { return apps.indexOf(b) >= 0 ? apps : inputs.concat($('home')); }
function sideways(step) {
  var row = rowOf(focused), i = row.indexOf(focused) + step;
  if (row[i]) focus(row[i]);
}
function middle(b) { var r = b.getBoundingClientRect(); return r.left + r.width / 2; }
function upDown(to) {
  var row = to < 0 ? apps : inputs.concat($('home'));
  if (!row.length || row.indexOf(focused) >= 0) return;
  var x = middle(focused);
  focus(row.slice().sort(function (a, b) { return Math.abs(middle(a) - x) - Math.abs(middle(b) - x); })[0]);
}
function nextInput() {                              // the Input button again
  var i = inputs.indexOf(focused);
  focus(inputs[(i + 1) % inputs.length] || focused);
}
function tick() {
  var d = new Date(), h = d.getHours();
  $('clock').textContent = (h24 ? h : h % 12 || 12) + ':' + ('0' + d.getMinutes()).slice(-2);
}
setInterval(tick, 5000); tick();
function stay() { clearTimeout(idle); idle = setTimeout(leave, 10000); }

/* ---------- Coming and going ---------- */
// A still picture of the app, blurred, is the glass. A protected film comes back black, which leaves plain dark glass.
function glass(done) {
  var im = new Image(), c = $('behind');
  c.className = '';
  im.onload = function () {
    if (!shown) return;
    // Shrunk to a few dots and enlarged again: a blur that costs this TV nothing, where a real one held up the slide for 0.4 s.
    var steps = [[38, 6], [114, 18]], from = im, k = im.naturalWidth / 1920, x = SHEET.left * k, y = SHEET.top * k, w = SHEET.width * k, h = SHEET.height * k;
    steps.forEach(function (size) {
      var t = element('canvas'); t.width = size[0]; t.height = size[1];
      t.getContext('2d', { willReadFrequently: true }).drawImage(from, x, y, w, h, 0, 0, size[0], size[1]);
      from = t; x = y = 0; w = size[0]; h = size[1];
    });
    c.getContext('2d', { willReadFrequently: true }).drawImage(from, 0, 0, c.width, c.height);
    c.className = 'ready';
    done();
  };
  im.onerror = done;
  im.src = HELPER + '/behind?' + Date.now();
}
function show() {
  if (shown) { moved = true; nextInput(); return stay(); }
  shown = true; moved = false; tick();
  [$('apps'), $('inputs')].forEach(function (t) { t.x = 0; t.style.transform = ''; });
  if (focused) focused.classList.remove('focus');
  focused = null;
  focus(inputs.filter(function (b) { return b.app === now; })[0] || inputs[0] || apps[0] || $('home'));
  // In place but all but invisible, so that everything is drawn before it moves and the slide has only to move it.
  document.body.className = 'drawing';
  var waiting = 2, late = setTimeout(slide, 320);
  function part() { if (waiting && !--waiting) requestAnimationFrame(slide); }
  function slide() {
    clearTimeout(late); waiting = 0;
    if (!shown || document.body.className !== 'drawing') return;
    document.body.className = ''; void $('sheet').offsetWidth; document.body.className = 'on';
  }
  glass(part);
  requestAnimationFrame(function () { requestAnimationFrame(function () { requestAnimationFrame(part); }); });
  stay();
  setTimeout(function () {                          // once it has arrived
    if (!shown) return;
    get(GLASSHOUSE + '/api/home/now', function (d) {
      now = d && d.appId || ''; mark();
      var b = inputs.filter(function (x) { return x.app === now; })[0];
      if (b && focused === inputs[0] && !moved) focus(b);
    });
    load();
  }, 800);
}
function leave() {
  if (!shown) return;
  shown = false; clearTimeout(idle);
  document.body.className = '';
  get(HELPER + '/closed', function () {});          // it loads this page again, hidden, once it is gone
  setTimeout(function () { if (!shown) window.close(); }, 270);
}
function launch(opens) {
  if (!shown) return;
  var start = function () { call('com.webos.applicationManager/launch', opens, function () {}); };
  if (opens.id === AIRPLAY) call('airplay.service/showAirplayPage', {}, function (m) { if (!m.returnValue) start(); });
  else start();
  leave();
}
$('home').innerHTML = svg('<path d="M15 4.400a1.600 1.600 0 0 1 2 0l11 9.300a1.500 1.500 0 0 1-1 2.600h-1.500V26a2 2 0 0 1-2 2H19v-7.500a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1V28H8.500a2 2 0 0 1-2-2v-9.700H5a1.500 1.500 0 0 1-1-2.600z"/>');
$('home').onmouseenter = function () { focus($('home')); };
$('home').onclick = function () {
  call('com.webos.applicationManager/getAppInfo', { id: 'com.tvweb.home' }, function (m) { launch({ id: m.returnValue ? 'com.tvweb.home' : 'com.webos.app.home' }); });
};
document.addEventListener('keydown', function (e) {
  if (!shown) return;
  stay(); moved = true;
  if (e.keyCode === 37) sideways(-1);
  else if (e.keyCode === 39) sideways(1);
  else if (e.keyCode === 38) upDown(-1);
  else if (e.keyCode === 40) upDown(1);
  else if (e.keyCode === 13) { if (!e.repeat && focused) focused.onclick(); }
  else if (e.keyCode === 461 || e.keyCode === 27) leave();
  else return;
  e.preventDefault();
});
document.addEventListener('mousemove', function () { if (shown) stay(); });

function params(e) {
  var p = e && e.detail;
  if (!p || typeof p !== 'object') try { p = JSON.parse((window.PalmSystem || {}).launchParams || '{}'); } catch (x) { p = {}; }
  return p || {};
}
document.addEventListener('webOSRelaunch', function (e) {
  if (params(e).preload) return;
  try { (window.webOSSystem || window.PalmSystem).activate(); } catch (x) {}
  show();
});
load(); watchPlugs();
if (!params().preload) show();
