/* DODGE OR DIE — bootstrap. */
(function (DOD) {
  'use strict';

  function fail(msg) {
    var d = document.createElement('div');
    d.className = 'noscript';
    d.style.background = '#1a2030';
    d.style.zIndex = 99;
    d.style.padding = '24px';
    d.style.textAlign = 'center';
    d.textContent = msg;
    document.body.appendChild(d);
  }

  function boot() {
    if (!window.THREE) { fail('Could not load the 3D engine (vendor/three.min.js).'); return; }
    try {
      var test = document.createElement('canvas');
      if (!(test.getContext('webgl2') || test.getContext('webgl'))) throw new Error('no webgl');
    } catch (e) { fail('DODGE OR DIE needs WebGL. Please enable hardware acceleration or try another browser.'); return; }

    DOD.Save.init();
    var s = DOD.Save.data.settings;
    DOD.Audio.setVolume(s.volume);
    DOD.Audio.setMuted(s.muted);

    DOD.Preview.init();
    DOD.Game.init();
    DOD.UI.init();

    // Browsers only allow audio after a user gesture
    var unlock = function () { DOD.Audio.unlock(); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    // Belt-and-braces save on exit
    window.addEventListener('pagehide', function () { DOD.Save.write(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.DOD);
