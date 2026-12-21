/* DODGE OR DIE — procedural canvas textures and shared geometry helpers. */
(function (DOD) {
  'use strict';

  var cache = {};

  function canvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function toTexture(c, repeatX, repeatY) {
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    if (repeatX || repeatY) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeatX || 1, repeatY || 1);
    }
    return t;
  }

  var Tex = {};

  /** Light cartoon floor tiles. */
  Tex.floor = function () {
    if (cache.floor) return cache.floor;
    var c = canvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#d9dee8'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#cdd3df'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128);
    g.strokeStyle = 'rgba(80,90,110,0.35)'; g.lineWidth = 3;
    for (var i = 0; i <= 2; i++) {
      g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i * 128); g.lineTo(256, i * 128); g.stroke();
    }
    // subtle speckle
    for (var k = 0; k < 900; k++) {
      g.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.04) + ')';
      g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    cache.floor = toTexture(c, 12, 22);
    return cache.floor;
  };

  /** Painted side walls with a stripe. */
  Tex.sideWall = function () {
    if (cache.side) return cache.side;
    var c = canvas(512, 256), g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#9fb3d1'); grad.addColorStop(1, '#7f95b8');
    g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
    // panel seams
    g.strokeStyle = 'rgba(40,55,80,0.25)'; g.lineWidth = 3;
    for (var x = 0; x <= 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    // stripe
    g.fillStyle = '#ffb703'; g.fillRect(0, 190, 512, 16);
    g.fillStyle = '#fb8500'; g.fillRect(0, 206, 512, 6);
    // baseboard
    g.fillStyle = '#4a5878'; g.fillRect(0, 230, 512, 26);
    cache.side = toTexture(c, 6, 1);
    return cache.side;
  };

  /** Brushed metal plate with rivets and seams for the shooting wall. */
  Tex.metal = function () {
    if (cache.metal) return cache.metal;
    var c = canvas(512, 512), g = c.getContext('2d');
    g.fillStyle = '#7d8796'; g.fillRect(0, 0, 512, 512);
    // brushed streaks
    for (var i = 0; i < 1400; i++) {
      var y = Math.random() * 512;
      g.strokeStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '0,0,0') + ',' + (Math.random() * 0.06) + ')';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(Math.random() * 512, y); g.lineTo(Math.random() * 512, y + (Math.random() - 0.5) * 2); g.stroke();
    }
    // plate seams
    g.strokeStyle = 'rgba(30,35,45,0.75)'; g.lineWidth = 4;
    g.strokeRect(2, 2, 508, 508);
    g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke();
    g.beginPath(); g.moveTo(0, 256); g.lineTo(512, 256); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2;
    g.strokeRect(6, 6, 500, 500);
    // rivets
    function rivet(x, y) {
      var rg = g.createRadialGradient(x - 2, y - 2, 1, x, y, 7);
      rg.addColorStop(0, '#e6ebf2'); rg.addColorStop(0.5, '#8f99a8'); rg.addColorStop(1, '#3a414d');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, 6.5, 0, Math.PI * 2); g.fill();
    }
    for (var p = 20; p < 512; p += 61) {
      rivet(p, 18); rivet(p, 494); rivet(18, p); rivet(494, p);
      rivet(p, 240); rivet(p, 272); rivet(240, p); rivet(272, p);
    }
    cache.metal = toTexture(c, 4, 2);
    return cache.metal;
  };

  /** Yellow/black hazard stripes. */
  Tex.hazard = function () {
    if (cache.hazard) return cache.hazard;
    var c = canvas(256, 64), g = c.getContext('2d');
    g.fillStyle = '#ffc300'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#1b1b1f';
    for (var x = -64; x < 256 + 64; x += 64) {
      g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 32, 64); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.closePath(); g.fill();
    }
    cache.hazard = toTexture(c, 10, 1);
    return cache.hazard;
  };

  /** Classic grooved rubber dodgeball. */
  Tex.ball = function () {
    if (cache.ball) return cache.ball;
    var c = canvas(256, 128), g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#ff5a4f'); grad.addColorStop(0.5, '#ef2b2b'); grad.addColorStop(1, '#c81e2b');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#ffe14d'; g.lineWidth = 9;
    g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); g.stroke();
    g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.stroke();
    g.beginPath(); g.moveTo(192, 0); g.lineTo(192, 128); g.stroke();
    // pebble texture
    for (var i = 0; i < 1200; i++) {
      g.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.08) + ')';
      g.fillRect(Math.random() * 256, Math.random() * 128, 1.5, 1.5);
    }
    cache.ball = toTexture(c);
    return cache.ball;
  };

  /** Soft round blob used for drop shadows, glows and particles. */
  Tex.blob = function () {
    if (cache.blob) return cache.blob;
    var c = canvas(64, 64), g = c.getContext('2d');
    var rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.45, 'rgba(255,255,255,0.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    cache.blob = new THREE.CanvasTexture(c);
    return cache.blob;
  };

  /** Ceiling light panels. */
  Tex.ceiling = function () {
    if (cache.ceiling) return cache.ceiling;
    var c = canvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#5d6b85'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3;
    g.strokeRect(0, 0, 256, 256);
    cache.ceiling = toTexture(c, 6, 10);
    return cache.ceiling;
  };

  /**
   * Face texture for avatar heads. `skin` is the head colour, `style` picks the face.
   */
  Tex.face = function (skin, style) {
    var key = 'face_' + skin + '_' + style;
    if (cache[key]) return cache[key];
    var c = canvas(256, 256), g = c.getContext('2d');
    g.fillStyle = skin; g.fillRect(0, 0, 256, 256);

    function eye(x, y, rx, ry, col) {
      g.fillStyle = col || '#1d1d27';
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.beginPath(); g.arc(x - rx * 0.3, y - ry * 0.35, rx * 0.35, 0, Math.PI * 2); g.fill();
    }
    function smile(w, y, thick) {
      g.strokeStyle = '#1d1d27'; g.lineWidth = thick || 9; g.lineCap = 'round';
      g.beginPath(); g.arc(128, y - w * 0.55, w, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
    }

    switch (style) {
      case 'cool': // shades + smirk (neon)
        g.fillStyle = '#111';
        g.beginPath(); g.roundRect ? g.roundRect(50, 88, 156, 44, 14) : g.rect(50, 88, 156, 44); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(64, 96, 40, 8); g.fillRect(150, 96, 40, 8);
        g.strokeStyle = '#1d1d27'; g.lineWidth = 9; g.lineCap = 'round';
        g.beginPath(); g.moveTo(98, 182); g.quadraticCurveTo(140, 200, 168, 172); g.stroke();
        break;
      case 'goldEyes': // glowing gold eyes (God) — paired with an emissive face material
        [[90, 112], [166, 112]].forEach(function (e) {
          var rg = g.createRadialGradient(e[0], e[1], 4, e[0], e[1], 40);
          rg.addColorStop(0, 'rgba(255,200,60,0.85)'); rg.addColorStop(1, 'rgba(255,170,0,0)');
          g.fillStyle = rg; g.fillRect(e[0] - 40, e[1] - 40, 80, 80);
          g.fillStyle = '#ffd24a';
          g.beginPath(); g.ellipse(e[0], e[1], 24, 13, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#fff6cf';
          g.beginPath(); g.ellipse(e[0], e[1], 12, 6, 0, 0, Math.PI * 2); g.fill();
        });
        g.strokeStyle = '#3a2a00'; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(104, 180); g.quadraticCurveTo(128, 190, 152, 180); g.stroke();
        break;
      case 'ninja':
        g.fillStyle = '#16161c'; g.fillRect(0, 0, 256, 256);
        g.fillStyle = '#e9b88f'; g.fillRect(28, 82, 200, 62);
        // angry brows + eyes
        g.fillStyle = '#16161c';
        g.beginPath(); g.moveTo(52, 92); g.lineTo(120, 104); g.lineTo(118, 112); g.lineTo(52, 102); g.fill();
        g.beginPath(); g.moveTo(204, 92); g.lineTo(136, 104); g.lineTo(138, 112); g.lineTo(204, 102); g.fill();
        eye(88, 122, 13, 12); eye(168, 122, 13, 12);
        break;
      case 'chef':
        eye(90, 100, 14, 20); eye(166, 100, 14, 20);
        // mustache
        g.fillStyle = '#3b2416';
        g.beginPath();
        g.moveTo(128, 150);
        g.bezierCurveTo(100, 132, 60, 150, 48, 176);
        g.bezierCurveTo(70, 166, 96, 172, 128, 164);
        g.bezierCurveTo(160, 172, 186, 166, 208, 176);
        g.bezierCurveTo(196, 150, 156, 132, 128, 150);
        g.fill();
        g.strokeStyle = '#1d1d27'; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath(); g.arc(128, 168, 26, Math.PI * 0.25, Math.PI * 0.75); g.stroke();
        break;
      case 'king':
        eye(92, 104, 13, 18); eye(164, 104, 13, 18);
        g.strokeStyle = '#1d1d27'; g.lineWidth = 8;
        g.beginPath(); g.moveTo(70, 74); g.lineTo(112, 80); g.stroke();
        g.beginPath(); g.moveTo(186, 74); g.lineTo(144, 80); g.stroke();
        smile(34, 178, 8);
        break;
      case 'god':
        // serene closed eyes + glow
        var rg = g.createRadialGradient(128, 128, 10, 128, 128, 140);
        rg.addColorStop(0, 'rgba(255,255,255,0.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = '#5b3a00'; g.lineWidth = 8; g.lineCap = 'round';
        g.beginPath(); g.arc(90, 100, 18, Math.PI * 0.1, Math.PI * 0.9); g.stroke();
        g.beginPath(); g.arc(166, 100, 18, Math.PI * 0.1, Math.PI * 0.9); g.stroke();
        g.beginPath(); g.arc(128, 150, 30, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
        break;
      case 'astronaut':
        eye(94, 108, 15, 21); eye(162, 108, 15, 21);
        g.fillStyle = '#1d1d27';
        g.beginPath(); g.ellipse(128, 176, 20, 16, 0, 0, Math.PI * 2); g.fill(); // "wow" mouth
        break;
      case 'grin':
        eye(90, 102, 14, 20); eye(166, 102, 14, 20);
        g.fillStyle = '#1d1d27';
        g.beginPath(); g.moveTo(70, 150); g.quadraticCurveTo(128, 230, 186, 150); g.closePath(); g.fill();
        g.fillStyle = '#fff'; g.fillRect(84, 150, 88, 12);
        break;
      default: // classic smile
        eye(92, 104, 13, 18); eye(164, 104, 13, 18);
        smile(48, 186, 9);
    }
    cache[key] = toTexture(c);
    return cache[key];
  };

  DOD.Tex = Tex;

  // ---------------------------------------------------------------------------
  // Geometry helpers
  // ---------------------------------------------------------------------------
  var geoCache = {};

  /** Box with rounded edges (keeps BoxGeometry groups/UVs so multi-material works). */
  DOD.roundedBox = function (w, h, d, r, seg) {
    seg = seg || 4;
    var key = [w, h, d, r, seg].join('_');
    if (geoCache[key]) return geoCache[key];
    var geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
    var pos = geo.attributes.position, nor = geo.attributes.normal;
    var hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    var v = new THREE.Vector3(), inner = new THREE.Vector3(), n = new THREE.Vector3();
    for (var i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      inner.set(DOD.clamp(v.x, -hx, hx), DOD.clamp(v.y, -hy, hy), DOD.clamp(v.z, -hz, hz));
      n.subVectors(v, inner);
      if (n.lengthSq() < 1e-9) n.fromBufferAttribute(nor, i);
      n.normalize();
      v.copy(inner).addScaledVector(n, r);
      pos.setXYZ(i, v.x, v.y, v.z);
      nor.setXYZ(i, n.x, n.y, n.z);
    }
    pos.needsUpdate = true; nor.needsUpdate = true;
    geo.computeBoundingSphere();
    geo.userData.shared = true;
    geoCache[key] = geo;
    return geo;
  };
})(window.DOD);
