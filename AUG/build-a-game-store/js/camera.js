// Tycoon camera: orbit / pan / zoom around a target with mouse, touch and keys.
// Distinguishes taps from drags so taps can be used for placing and selecting.
(function () {
  'use strict';

  const T = THREE;
  const C = BGS.Cam = {};

  let cam, dom;
  const target = new T.Vector3(), goalTarget = new T.Vector3();
  let theta = 0.6, phi = 0.95, dist = 22;
  let gTheta = theta, gPhi = phi, gDist = dist;
  let bounds = { minX: -5, maxX: 15, minZ: -5, maxZ: 15, y: 0 };
  let minDist = 5, maxDist = 60;
  const PHI_MIN = 0.25, PHI_MAX = 1.38;

  C.settings = { sensitivity: 1, invertZoom: false, swapMouse: false };
  C.autoRotate = 0;
  C.onTap = null;
  C.onHover = null;
  C.onLongPress = null;

  const pointers = new Map();
  let dragMode = null, downInfo = null, pinch = null, longTimer = null;
  const keys = {};

  C.init = function (camera, element) {
    cam = camera; dom = element;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('keydown', function (e) {
      if (isTyping(e)) return;
      keys[e.code] = true;
    });
    window.addEventListener('keyup', function (e) { keys[e.code] = false; });
    window.addEventListener('blur', function () { Object.keys(keys).forEach(function (k) { keys[k] = false; }); });
  };

  function isTyping(e) {
    const t = e.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
  }

  C.setBounds = function (b, maxD) {
    bounds = b;
    maxDist = maxD;
    gDist = Math.min(gDist, maxDist);
    clampTarget();
  };

  C.focus = function (x, y, z, d, th, ph, instant) {
    goalTarget.set(x, y, z);
    if (d !== undefined && d !== null) gDist = Math.max(minDist, Math.min(maxDist, d));
    if (th !== undefined && th !== null) gTheta = th;
    if (ph !== undefined && ph !== null) gPhi = ph;
    clampTarget();
    if (instant) { target.copy(goalTarget); theta = gTheta; phi = gPhi; dist = gDist; apply(); }
  };

  function clampTarget() {
    goalTarget.x = Math.max(bounds.minX, Math.min(bounds.maxX, goalTarget.x));
    goalTarget.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, goalTarget.z));
  }

  function sens() { return C.settings.sensitivity; }

  function rotateBy(dx, dy) {
    gTheta -= dx * 0.006 * sens();
    gPhi = Math.max(PHI_MIN, Math.min(PHI_MAX, gPhi - dy * 0.005 * sens()));
  }

  function panBy(dx, dy) {
    const k = (2 * gDist * Math.tan((cam.fov * Math.PI) / 360)) / window.innerHeight;
    const rx = Math.cos(gTheta), rz = -Math.sin(gTheta);
    const fx = -Math.sin(gTheta), fz = -Math.cos(gTheta);
    goalTarget.x += (-rx * dx + fx * dy * 1.3) * k;
    goalTarget.z += (-rz * dx + fz * dy * 1.3) * k;
    clampTarget();
  }

  function zoomBy(factor) {
    gDist = Math.max(minDist, Math.min(maxDist, gDist * factor));
  }
  C.zoomBy = zoomBy;
  C.rotateStep = function (a) { gTheta += a; };

  function onDown(e) {
    dom.setPointerCapture && dom.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      downInfo = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, button: e.button, type: e.pointerType, id: e.pointerId };
      const swap = C.settings.swapMouse;
      if (e.pointerType === 'mouse') {
        if (e.button === 2 || e.button === 1 || e.shiftKey || e.ctrlKey) dragMode = swap ? 'rotate' : 'pan';
        else dragMode = swap ? 'pan' : 'rotate';
      } else {
        dragMode = swap ? 'pan' : 'rotate';
        clearTimeout(longTimer);
        longTimer = setTimeout(function () {
          if (downInfo && downInfo.moved < 10 && C.onLongPress) {
            C.onLongPress(downInfo.x, downInfo.y);
            downInfo = null; dragMode = null;
          }
        }, 550);
      }
    } else if (pointers.size === 2) {
      clearTimeout(longTimer);
      downInfo = null;
      dragMode = 'pinch';
      pinch = pinchState();
    }
  }

  function pinchState() {
    const p = Array.from(pointers.values());
    return {
      d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y),
      a: Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x),
      mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2
    };
  }

  function onMove(e) {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && e.target === dom && C.onHover) C.onHover(e.clientX, e.clientY);
      return;
    }
    const prev = pointers.get(e.pointerId);
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    prev.x = e.clientX; prev.y = e.clientY;
    if (downInfo) downInfo.moved += Math.abs(dx) + Math.abs(dy);
    if (dragMode === 'pinch' && pointers.size >= 2) {
      const now = pinchState();
      if (pinch.d > 0 && now.d > 0) zoomBy(Math.pow(pinch.d / now.d, C.settings.invertZoom ? -1 : 1));
      panBy(now.mx - pinch.mx, now.my - pinch.my);
      let da = now.a - pinch.a;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      gTheta -= da;
      pinch = now;
      return;
    }
    // Ignore tiny jitter so taps stay taps.
    if (downInfo && downInfo.moved < 6) return;
    if (dragMode === 'rotate') rotateBy(dx, dy);
    else if (dragMode === 'pan') panBy(dx, dy);
    if (e.pointerType === 'mouse' && C.onHover) C.onHover(e.clientX, e.clientY);
  }

  function onUp(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    clearTimeout(longTimer);
    if (downInfo && downInfo.id === e.pointerId) {
      const dt = performance.now() - downInfo.t;
      if (downInfo.moved < 10 && dt < 600 && (downInfo.type !== 'mouse' || downInfo.button === 0) && C.onTap) {
        C.onTap(e.clientX, e.clientY, downInfo.type);
      }
    }
    if (pointers.size === 1) {
      // Continue with one finger after a pinch without a jump.
      dragMode = C.settings.swapMouse ? 'pan' : 'rotate';
      downInfo = null;
    } else if (pointers.size === 0) {
      dragMode = null; downInfo = null; pinch = null;
    }
  }

  function onWheel(e) {
    e.preventDefault();
    let d = e.deltaY;
    if (e.deltaMode === 1) d *= 30;
    if (C.settings.invertZoom) d = -d;
    zoomBy(Math.exp(d * 0.0012 * sens()));
  }

  function apply() {
    const sp = Math.sin(phi);
    cam.position.set(
      target.x + dist * sp * Math.sin(theta),
      target.y + dist * Math.cos(phi),
      target.z + dist * sp * Math.cos(theta)
    );
    cam.lookAt(target);
  }

  C.update = function (dt) {
    // Keyboard controls
    const k = keys;
    const panSpeed = 0.9 * window.innerHeight * dt * sens(); // screen pixels this frame
    let px = 0, py = 0;
    if (k.KeyW || k.ArrowUp) py -= 1;
    if (k.KeyS || k.ArrowDown) py += 1;
    if (k.KeyA || k.ArrowLeft) px -= 1;
    if (k.KeyD || k.ArrowRight) px += 1;
    if (px || py) panBy(-px * panSpeed, -py * panSpeed);
    if (k.KeyQ) gTheta += 1.6 * dt * sens();
    if (k.KeyE) gTheta -= 1.6 * dt * sens();
    if (k.Equal || k.NumpadAdd) zoomBy(Math.exp(-1.5 * dt));
    if (k.Minus || k.NumpadSubtract) zoomBy(Math.exp(1.5 * dt));
    if (C.autoRotate) gTheta += C.autoRotate * dt;

    const a = 1 - Math.exp(-dt * 9);
    target.lerp(goalTarget, a);
    theta += (gTheta - theta) * a;
    phi += (gPhi - phi) * a;
    dist += (gDist - dist) * a;
    apply();
  };

  C.isDragging = function () { return pointers.size > 0 && (!downInfo || downInfo.moved >= 10); };
})();
