'use strict';
// What the launcher and the drawer over other apps (../drawer) have in common: which apps and inputs to show, and how.
// Already part of this launcher, so not worth a tile.
var SKIP = ['com.aerial.home', 'com.aerial.drawer', 'com.gathin.tvhome', 'com.tvweb.home', 'com.webos.app.home',
  'com.webos.app.notificationcenter', 'com.webos.app.voice'];
// Streaming first; everything else follows in the order set on Glasshouse's dashboard.
var FIRST = ['netflix', 'youtube.leanback.v4', 'com.disney.disneyplus-prod', 'amazon', 'com.wbd.stream', 'hulu',
  'com.peacock.tv', 'com.apple.appletv', 'youtube.leanback.ytv.v1'];
// Tiles ahead of the streaming apps' tail: AirPlay, then this launcher's own weather.
var AIRPLAY = 'airplay', WEATHER = { id: 'weather', title: 'Weather' };
// The card that opens every app on the TV. Last in the row until somebody moves it, and it can't be taken off.
var ALL_APPS = { id: 'all-apps', title: 'All Apps', glyph: 'grid', last: true };
// LG calls its store "Apps", with a grid for an icon. It gets a name and an icon of its own, and starts out in All Apps only.
var STORE = 'com.webos.app.discovery';

function svg(body) { return '<svg viewBox="0 0 32 32" fill="currentColor">' + body + '</svg>'; }
var ICON = {
  screen: svg('<path fill-rule="evenodd" d="M5 6h22a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zm.500 3.500v11h21v-11z"/><rect x="10" y="25.500" width="12" height="2.500" rx="1.200"/>'),
  grid: svg('<rect x="4" y="4" width="10.500" height="10.500" rx="3"/><rect x="17.500" y="4" width="10.500" height="10.500" rx="3"/><rect x="4" y="17.500" width="10.500" height="10.500" rx="3"/><rect x="17.500" y="17.500" width="10.500" height="10.500" rx="3"/>'),
  plus: svg('<path d="M16 6v20M6 16h20" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round"/>'),
  bin: svg('<path d="M5 9h22M12.500 9V6.500a1.500 1.500 0 0 1 1.500-1.500h4a1.500 1.500 0 0 1 1.500 1.500V9M8 9l1.200 16a2 2 0 0 0 2 1.900h9.600a2 2 0 0 0 2-1.900L24 9M13.300 14l.4 8M18.700 14l-.4 8" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>'),
  store: svg('<path d="M7.500 11h17l1.300 14.300a2 2 0 0 1-2 2.200H8.200a2 2 0 0 1-2-2.200zM11.500 11V9a4.500 4.500 0 0 1 9 0v2M16 15v7.500M12.700 19.500l3.300 3.300 3.300-3.300" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>'),
  hdmi: svg('<path d="M4 9h24a2 2 0 0 1 2 2v6.500a2 2 0 0 1-.7 1.500l-4.600 4a2 2 0 0 1-1.300.5H8.600a2 2 0 0 1-1.300-.5l-4.600-4a2 2 0 0 1-.7-1.500V11a2 2 0 0 1 2-2zm4.500 4.500v3h15v-3z" fill-rule="evenodd"/>')
};
function element(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
// Store icons are logos on a solid colour: carry that colour across the wide tile.
function tint(tile, img, size) {
  try {
    var c = document.createElement('canvas'), g = c.getContext('2d'), w = img.naturalWidth, h = img.naturalHeight;
    c.width = w; c.height = h;
    g.drawImage(img, 0, 0);
    var p = g.getImageData(3, h >> 1, 1, 1).data;
    if (p[3] < 250) return;
    tile.style.background = 'rgb(' + p[0] + ',' + p[1] + ',' + p[2] + ')';
    img.style.width = img.style.height = size || '146px';
  } catch (e) {}
}
function sourceName(d) {
  function clean(v) { return typeof v === 'string' ? v.replace(/[^\x20-\x7e]+/g, ' ').replace(/\s+/g, ' ').trim() : ''; }
  var name = clean(d.spdProductDescription), maker = clean(d.spdVendorName), type = clean(d.spdSourceDeviceInfo), m;
  if (/^(unknown|none|null|n\/a|hdmi.*)$/i.test(name)) name = '';
  if (/^(unknown|none|null|n\/a)$/i.test(maker)) maker = '';
  var computer = /^PC/i.test(type);
  if ((m = /^(?:PS|PlayStation) ?([345])\b(.*)$/i.exec(name))) return 'PlayStation ' + m[1] + m[2];
  if (/^mac ?book/i.test(name)) return name.replace(/^mac ?book/i, 'MacBook');
  if (/^apple/i.test(maker) && computer && !/mac/i.test(name)) return 'Mac';
  if (computer && (!name || /gfx|graphics|radeon|geforce/i.test(name))) return 'PC';      // the graphics chip's name
  if (name) return name;
  return maker || { 'GAME': 'Game Console', 'BLU-RAY DISC': 'Blu-ray Player' }[type.toUpperCase()] || '';
}
// A name from CEC, or one the owner gave, comes first. The port is added only to tell twins apart.
function nameInputs(list, plugs) {
  var named = list.map(function (d) {
    var p = d.port && plugs[d.port], plain = /^HDMI ?\d$/i.test(d.title);
    return { id: d.id, port: d.port, title: plain && p && p.name || d.title, empty: !!d.port && (p ? p.empty : !!d.unused) };
  });
  named.forEach(function (d) {
    d.label = d.port && named.some(function (o) { return o !== d && o.title === d.title; }) ? d.title + ' (HDMI ' + d.port + ')' : d.title;
  });
  return named;
}
// saved: the ids in the order somebody gave them on the TV, if they did. An app that is new since then goes
// where it would have been without it.
// picked: { id: true or false } for the apps somebody put on the home row, or took off it, in All Apps.
function onHome(x, picked) { return !!x.last || (picked && x.id in picked ? !!picked[x.id] : !x.hidden && x.id !== STORE); }
function realApps(list) {
  return list.filter(function (x) { return SKIP.indexOf(x.id) < 0 && !/^com\.webos\.app\.(hdmi\d|livetv)/.test(x.id); })
    .map(function (x) { return x.id === STORE ? { id: x.id, title: 'LG App Store', glyph: 'store', hidden: x.hidden, folder: x.folder, opens: x.opens } : x; });
}
function orderApps(list, extra, saved, picked) {
  function here(x) { return onHome(x, picked); }
  var a = realApps(list).filter(here);
  extra = [].concat(extra || []).filter(here);
  var last = extra.filter(function (x) { return x.last; });
  extra = extra.filter(function (x) { return !x.last; });
  var streaming = FIRST.map(function (id) { return a.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean);
  var airplay = a.filter(function (x) { return x.id === AIRPLAY; });
  a = airplay.concat(extra, streaming, a.filter(function (x) { return streaming.indexOf(x) < 0 && x.id !== AIRPLAY; }));
  a = a.filter(function (x) { return !x.folder; }).concat(a.filter(function (x) { return x.folder; }), last);
  if (!Array.isArray(saved) || !saved.length) return a;
  var out = saved.map(function (id) { return a.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean);
  a.forEach(function (x, i) { if (out.indexOf(x) < 0) out.splice(x.last ? out.length : i ? out.indexOf(a[i - 1]) + 1 : 0, 0, x); });
  return out;
}
function shownInputs(list) { return list.filter(function (x) { return !x.hidden && !x.tuner && x.id !== AIRPLAY; }); }
