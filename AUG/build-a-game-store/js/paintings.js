// Paintings that can hang in the wall poster frames. Each one is drawn on a
// canvas; GameVerse paintings use the rendered product thumbnails.
(function () {
  'use strict';

  const P = BGS.Paintings = {};
  const W = 192, H = 256;
  const PI = Math.PI;

  function rnd(seed) {
    let s = seed;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }
  function sky(g, top, bottom) {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, top); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function sun(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); }
  function tri(g, x1, y1, x2, y2, x3, y3, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.fill(); }
  function stars(g, n, seed) { const r = rnd(seed); for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.4 + r() * 0.6) + ')'; g.fillRect(r() * W, r() * H * 0.7, 1.6, 1.6); } }

  const SCENES = [
    { id: 'supercar', name: 'Supercar', draw: function (g) {
      sky(g, '#ff7e3a', '#5a1e6e'); sun(g, 96, 120, 46, '#ffd75e');
      g.fillStyle = '#26203a'; g.fillRect(0, 170, W, 86);
      g.fillStyle = '#ffd75e'; for (let x = 0; x < W; x += 30) g.fillRect(x, 222, 16, 4);
      // body
      g.fillStyle = '#e8202e';
      g.beginPath(); g.moveTo(14, 190); g.lineTo(30, 172); g.lineTo(70, 164); g.lineTo(100, 148); g.lineTo(140, 150); g.lineTo(176, 170); g.lineTo(182, 190); g.closePath(); g.fill();
      g.fillStyle = '#2a3550'; g.beginPath(); g.moveTo(78, 164); g.lineTo(102, 152); g.lineTo(136, 154); g.lineTo(150, 165); g.closePath(); g.fill();
      g.fillStyle = '#9a1018'; g.fillRect(20, 184, 160, 6);
      [52, 148].forEach(function (x) { sun(g, x, 192, 15, '#111'); sun(g, x, 192, 7, '#c9ced6'); });
      g.fillStyle = '#fff6b0'; g.fillRect(170, 174, 10, 5);
    } },
    { id: 'city', name: 'City at Night', draw: function (g) {
      sky(g, '#0b1030', '#3b2a6e'); stars(g, 40, 3); sun(g, 150, 50, 16, '#f2f2ff');
      const r = rnd(7);
      for (let x = 0; x < W; x += 22) {
        const h = 70 + r() * 120;
        g.fillStyle = r() > 0.5 ? '#141a33' : '#1c2444'; g.fillRect(x, H - h, 20, h);
        g.fillStyle = '#ffd75e';
        for (let y = H - h + 8; y < H - 6; y += 10) for (let wx = x + 3; wx < x + 18; wx += 6) if (r() > 0.45) g.fillRect(wx, y, 3, 4);
      }
    } },
    { id: 'forest', name: 'Pine Forest', draw: function (g) {
      sky(g, '#bfe6ff', '#eaf6ff');
      const rows = [['#7fae8a', 120, 0.7], ['#4f8a5e', 160, 0.85], ['#2f6b42', 205, 1]];
      rows.forEach(function (row, k) {
        for (let x = -10 + k * 9; x < W + 20; x += 26) {
          const s = row[2], base = row[1];
          tri(g, x, base - 70 * s, x - 20 * s, base, x + 20 * s, base, row[0]);
          tri(g, x, base - 95 * s, x - 15 * s, base - 40 * s, x + 15 * s, base - 40 * s, row[0]);
        }
        g.fillStyle = row[0]; g.fillRect(0, row[1], W, H);
      });
    } },
    { id: 'mountains', name: 'Snowy Mountains', draw: function (g) {
      sky(g, '#6fb6ff', '#dff1ff'); sun(g, 150, 46, 18, '#fff7d0');
      tri(g, -20, 180, 70, 60, 160, 180, '#6b7a99'); tri(g, 70, 60, 50, 88, 92, 92, '#ffffff');
      tri(g, 60, 190, 150, 80, 240, 190, '#55648a'); tri(g, 150, 80, 130, 108, 170, 110, '#ffffff');
      g.fillStyle = '#4c8fd6'; g.fillRect(0, 186, W, 30);
      g.fillStyle = '#3f7d3f'; g.fillRect(0, 214, W, 42);
    } },
    { id: 'beach', name: 'Beach Sunset', draw: function (g) {
      sky(g, '#ff9a5a', '#ffd3a0'); sun(g, 96, 150, 34, '#fff1a8');
      g.fillStyle = '#2f7fc4'; g.fillRect(0, 160, W, 50);
      g.fillStyle = 'rgba(255,241,168,0.5)'; for (let y = 166; y < 205; y += 7) g.fillRect(80 - (y - 160) / 3, y, 32 + (y - 160) / 1.5, 2);
      g.fillStyle = '#f2d39b'; g.fillRect(0, 205, W, 51);
      g.strokeStyle = '#5a3d28'; g.lineWidth = 6; g.beginPath(); g.moveTo(30, 230); g.quadraticCurveTo(40, 160, 58, 120); g.stroke();
      g.fillStyle = '#2e7d4f'; [[-40, 10], [-10, -20], [25, -12], [40, 15], [0, 25]].forEach(function (o) { g.beginPath(); g.ellipse(58 + o[0] / 2, 120 + o[1] / 3, 26, 7, Math.atan2(o[1], o[0]), 0, PI * 2); g.fill(); });
    } },
    { id: 'ocean', name: 'Ocean Waves', draw: function (g) {
      sky(g, '#9fd7ff', '#e6f6ff');
      ['#1f6fb8', '#2a86d1', '#3a9be0', '#5ab4ee'].forEach(function (c, k) {
        g.fillStyle = c; g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= W; x += 8) g.lineTo(x, 110 + k * 36 + Math.sin(x / 18 + k) * 10);
        g.lineTo(W, H); g.fill();
      });
    } },
    { id: 'galaxy', name: 'Galaxy', draw: function (g) {
      g.fillStyle = '#05041a'; g.fillRect(0, 0, W, H);
      const gr = g.createRadialGradient(96, 128, 4, 96, 128, 110);
      gr.addColorStop(0, 'rgba(255,220,255,0.95)'); gr.addColorStop(0.3, 'rgba(160,80,255,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      stars(g, 140, 11);
    } },
    { id: 'desert', name: 'Desert Dunes', draw: function (g) {
      sky(g, '#ffb35a', '#ffe0a8'); sun(g, 140, 70, 26, '#fff4c8');
      g.fillStyle = '#e8a251'; g.beginPath(); g.moveTo(0, 180); g.quadraticCurveTo(80, 120, 192, 170); g.lineTo(192, 256); g.lineTo(0, 256); g.fill();
      g.fillStyle = '#d4883a'; g.beginPath(); g.moveTo(0, 220); g.quadraticCurveTo(110, 170, 192, 215); g.lineTo(192, 256); g.lineTo(0, 256); g.fill();
      g.fillStyle = '#3f7d3f'; g.fillRect(40, 150, 7, 34); g.fillRect(32, 160, 7, 4); g.fillRect(32, 152, 4, 12);
    } },
    { id: 'aurora', name: 'Northern Lights', draw: function (g) {
      sky(g, '#020818', '#0b2b3a'); stars(g, 70, 5);
      ['rgba(61,255,154,0.45)', 'rgba(53,231,255,0.35)', 'rgba(177,140,255,0.3)'].forEach(function (c, k) {
        g.strokeStyle = c; g.lineWidth = 22; g.beginPath();
        for (let x = 0; x <= W; x += 8) g.lineTo(x, 70 + k * 22 + Math.sin(x / 26 + k * 2) * 20);
        g.stroke();
      });
      g.fillStyle = '#0a1a14'; g.beginPath(); g.moveTo(0, 256); g.lineTo(0, 200); g.lineTo(60, 170); g.lineTo(120, 205); g.lineTo(192, 180); g.lineTo(192, 256); g.fill();
    } },
    { id: 'sakura', name: 'Cherry Blossom', draw: function (g) {
      sky(g, '#ffe7f0', '#fff8fb');
      g.strokeStyle = '#5a3d28'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 60); g.quadraticCurveTo(90, 80, 170, 40); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(80, 70); g.quadraticCurveTo(100, 120, 140, 150); g.stroke();
      const r = rnd(9);
      for (let i = 0; i < 70; i++) { g.fillStyle = r() > 0.5 ? '#ff9fc3' : '#ffc6dc'; g.beginPath(); g.arc(20 + r() * 170, 30 + r() * 140, 4 + r() * 5, 0, PI * 2); g.fill(); }
      sun(g, 96, 210, 24, '#ff4d6a');
    } },
    { id: 'synthwave', name: 'Synthwave', draw: function (g) {
      sky(g, '#1a0838', '#ff3fd0');
      const gr = g.createLinearGradient(0, 60, 0, 150); gr.addColorStop(0, '#ffe14d'); gr.addColorStop(1, '#ff3f7a');
      g.fillStyle = gr; g.beginPath(); g.arc(96, 140, 56, PI, 0); g.fill();
      g.fillStyle = '#1a0838'; for (let y = 100; y < 140; y += 9) g.fillRect(30, y, 132, 3);
      g.fillStyle = '#12052a'; g.fillRect(0, 140, W, 116);
      g.strokeStyle = '#35e7ff'; g.lineWidth = 1.5;
      for (let y = 145; y < H; y += (y - 130) / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      for (let x = -200; x <= 400; x += 32) { g.beginPath(); g.moveTo(96, 140); g.lineTo(x, H); g.stroke(); }
    } },
    { id: 'abstract', name: 'Abstract Art', draw: function (g) {
      g.fillStyle = '#f6f1e7'; g.fillRect(0, 0, W, H);
      sun(g, 60, 70, 40, '#e8434f'); g.fillStyle = '#2f6fe0'; g.fillRect(100, 40, 70, 110);
      tri(g, 20, 230, 110, 120, 170, 230, '#ffcc33');
      g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 170); g.lineTo(192, 150); g.stroke();
    } },
    { id: 'volcano', name: 'Volcano', draw: function (g) {
      sky(g, '#2a0e0e', '#7a2e1e');
      tri(g, -10, 256, 96, 90, 202, 256, '#3a2a2a');
      g.fillStyle = '#ff5a1e'; g.beginPath(); g.moveTo(84, 96); g.lineTo(108, 96); g.lineTo(120, 200); g.lineTo(96, 150); g.lineTo(76, 210); g.fill();
      g.fillStyle = 'rgba(120,110,110,0.7)'; [[96, 70, 26], [80, 44, 22], [110, 30, 20]].forEach(function (c) { sun(g, c[0], c[1], c[2], 'rgba(120,110,110,0.7)'); });
    } },
    { id: 'underwater', name: 'Coral Reef', draw: function (g) {
      sky(g, '#2fa8d8', '#0b3a6e');
      const r = rnd(4);
      for (let i = 0; i < 12; i++) sun(g, r() * W, r() * 200, 2 + r() * 3, 'rgba(255,255,255,0.5)');
      ['#ff7b6b', '#ffcc33', '#b18cff'].forEach(function (c, k) {
        const x = 40 + k * 50, y = 90 + k * 30;
        g.fillStyle = c; g.beginPath(); g.ellipse(x, y, 18, 10, 0, 0, PI * 2); g.fill();
        tri(g, x - 16, y, x - 30, y - 10, x - 30, y + 10, c);
      });
      g.fillStyle = '#e8d3a0'; g.fillRect(0, 225, W, 31);
      ['#ff4d6a', '#ff9f43', '#e84393'].forEach(function (c, k) { g.fillStyle = c; g.fillRect(30 + k * 55, 180, 10, 50); g.fillRect(22 + k * 55, 195, 26, 8); });
    } },
    { id: 'rocket', name: 'Rocket Launch', draw: function (g) {
      sky(g, '#0b0f2e', '#2b3a7a'); stars(g, 60, 8);
      g.fillStyle = '#f2f3f5'; g.fillRect(84, 70, 24, 90);
      tri(g, 84, 70, 108, 70, 96, 40, '#e8434f');
      tri(g, 84, 160, 84, 130, 66, 165, '#e8434f'); tri(g, 108, 160, 108, 130, 126, 165, '#e8434f');
      sun(g, 96, 105, 7, '#35e7ff');
      tri(g, 86, 162, 106, 162, 96, 220, '#ffcc33'); tri(g, 90, 162, 102, 162, 96, 195, '#ff5a1e');
    } },
    { id: 'pixelhero', name: 'Pixel Hero', draw: function (g) {
      sky(g, '#6fc3ff', '#bfe6ff');
      g.fillStyle = '#5fd35f'; g.fillRect(0, 200, W, 56); g.fillStyle = '#8a5a2b'; g.fillRect(0, 214, W, 42);
      const px = 8, map = ['..rrrr..', '.rrrrrr.', '.sskss..', 'sskkssss', '..ssss..', '.bbrbb..', 'bbbrrbbb', '..r..r..'];
      map.forEach(function (row, y) {
        for (let x = 0; x < row.length; x++) {
          const c = { r: '#e8434f', s: '#ffcc99', k: '#3a2a1e', b: '#2f6fe0' }[row[x]];
          if (c) { g.fillStyle = c; g.fillRect(64 + x * px, 136 + y * px, px, px); }
        }
      });
      g.fillStyle = '#ffcc33'; g.fillRect(140, 100, 14, 14);
      g.fillStyle = '#fff'; [[30, 50], [120, 36]].forEach(function (c) { g.fillRect(c[0], c[1], 40, 12); g.fillRect(c[0] + 8, c[1] - 8, 24, 8); });
    } }
  ];

  const blackDraw = function (g) {
    g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#26262c'; g.lineWidth = 4; g.strokeRect(10, 10, W - 20, H - 20);
  };

  // GameVerse paintings: the product's render on a gradient with its name.
  const images = {};
  function productDraw(def) {
    return function (g) {
      const gr = g.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, '#2b2160'); gr.addColorStop(1, '#0d0f22');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(W / 2, 112, 74, 0, PI * 2); g.fill();
      const img = images[def.id];
      if (img && img.complete && img.naturalWidth) g.drawImage(img, 6, 22, 180, 180);
      g.fillStyle = '#ffcc33'; g.font = 'bold 15px Arial'; g.textAlign = 'center';
      g.fillText('GAMEVERSE', W / 2, 26);
      g.fillStyle = '#ffffff'; g.font = 'bold 20px Arial';
      g.fillText(def.name.replace('GameVerse ', ''), W / 2, 228);
      g.fillStyle = '#8fd3ff'; g.font = '14px Arial'; g.fillText(String(def.year), W / 2, 247);
    };
  }

  P.list = [{ id: 'black', name: 'Black (default)', draw: blackDraw }]
    .concat(SCENES)
    .concat(BGS.PRODUCTS.map(function (def) { return { id: 'gv:' + def.id, name: def.name, draw: productDraw(def) }; }));
  P.byId = {};
  P.list.forEach(function (p) { P.byId[p.id] = p; });

  // Wait for product thumbnails to decode so their paintings can be drawn.
  P.init = function () {
    const waits = BGS.PRODUCTS.map(function (def) {
      const src = BGS.Models.thumbnails['p:' + def.id];
      if (!src) return Promise.resolve();
      const img = new Image();
      images[def.id] = img;
      return new Promise(function (res) { img.onload = img.onerror = res; img.src = src; });
    });
    return Promise.all(waits);
  };

  function canvasFor(id) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    (P.byId[id] || P.byId.black).draw(c.getContext('2d'));
    return c;
  }

  const textures = {};
  P.texture = function (id) {
    if (!P.byId[id]) id = 'black';
    if (!textures[id]) {
      const t = new THREE.CanvasTexture(canvasFor(id));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      textures[id] = t;
    }
    return textures[id];
  };

  const previews = {};
  P.preview = function (id) {
    if (!previews[id]) previews[id] = canvasFor(id).toDataURL('image/png');
    return previews[id];
  };
})();
