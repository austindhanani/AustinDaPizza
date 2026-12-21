/* DODGE OR DIE — 3D avatar preview (shop / locker) and shop thumbnails. */
(function (DOD) {
  'use strict';

  var Preview = {
    slot: null,
    avatar: null,
    avatarId: null,
    yaw: 0.4,
    spinVel: 0,
    dragging: false,
    t: 0,
  };

  Preview.init = function () {
    var canvas = document.createElement('canvas');
    canvas.className = 'preview-canvas';
    this.canvas = canvas;
    var r = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.LinearToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setClearColor(0x000000, 0);
    this.renderer = r;

    var scene = new THREE.Scene();
    this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    this.camera.position.set(0, 2.0, 8.2);
    this.camera.lookAt(0, 1.35, 0);

    scene.add(new THREE.HemisphereLight('#ffffff', '#6b5a7a', 0.55));
    var key = new THREE.DirectionalLight('#fff2dc', 0.75);
    key.position.set(3, 6, 5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    var sc = key.shadow.camera; sc.left = -3; sc.right = 3; sc.top = 4; sc.bottom = -1;
    scene.add(key);
    var rim = new THREE.DirectionalLight('#9fc4ff', 0.45); rim.position.set(-4, 3, -4); scene.add(rim);

    // turntable
    var plat = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, 0.25, 48), new THREE.MeshStandardMaterial({ color: '#2b3245', roughness: 0.4, metalness: 0.3 }));
    plat.position.y = -0.125; plat.receiveShadow = true; scene.add(plat);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.04, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffc300' }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.01; scene.add(ring);
    this.ringMat = ring.material;

    this.holder = new THREE.Group(); scene.add(this.holder);

    // drag to rotate
    var self = this, lastX = 0;
    canvas.addEventListener('pointerdown', function (e) { self.dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', function (e) {
      if (!self.dragging) return;
      var dx = e.clientX - lastX; lastX = e.clientX;
      self.yaw += dx * 0.012; self.spinVel = dx * 0.6;
    });
    var end = function () { self.dragging = false; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  };

  Preview.attach = function (slotEl) {
    this.slot = slotEl;
    if (slotEl && this.canvas.parentNode !== slotEl) slotEl.appendChild(this.canvas);
    this.resize();
  };

  Preview.detach = function () { this.slot = null; };

  Preview.show = function (id) {
    if (this.avatarId === id) return;
    if (this.avatar) { this.holder.remove(this.avatar.root); this.avatar.dispose(); }
    this.avatar = DOD.buildAvatar(id);
    this.avatar.setQuality(3);
    this.avatarId = id;
    this.holder.add(this.avatar.root);
    this.pop = 1;
  };

  Preview.resize = function () {
    if (!this.slot) return;
    var w = this.slot.clientWidth || 300, h = this.slot.clientHeight || 360;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, (DOD.Game.quality && DOD.Game.quality.pixelRatio) || 1.5));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  Preview.applyQuality = function (q) {
    this.renderer.shadowMap.enabled = q.shadows;
    this.scene.traverse(function (o) { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { m.needsUpdate = true; }); });
    this.resize();
  };

  Preview.render = function (dt) {
    if (!this.slot || !this.avatar) return;
    this.t += dt;
    if (!this.dragging) { this.spinVel *= Math.pow(0.05, dt); this.yaw += dt * 0.6 + this.spinVel * dt * 0.02; }
    this.pop = Math.max(0, (this.pop || 0) - dt * 4);
    var s = 1 + Math.sin(this.pop * Math.PI) * 0.08;
    this.holder.rotation.y = this.yaw;
    this.holder.scale.setScalar(s);
    this.avatar.animate({ t: this.t, dt: dt, speed: 0, grounded: true, vy: 0, menu: true });
    this.renderer.render(this.scene, this.camera);
  };

  /** Renders a small portrait of every avatar for the shop cards. */
  Preview.thumbnails = function (size) {
    if (this.thumbs) return this.thumbs;
    var out = {};
    var r = this.renderer;
    var prevSlot = this.slot;
    r.setPixelRatio(1);
    r.setSize(size, size, false);
    var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    cam.position.set(0.7, 2.0, 5.3); cam.lookAt(0, 1.3, 0);
    var self = this;
    DOD.AVATARS.forEach(function (def) {
      var av = DOD.buildAvatar(def.id);
      av.setQuality(3);
      av.root.rotation.y = 0.35;
      av.animate({ t: 0.6, dt: 0.016, speed: 0, grounded: true, vy: 0, menu: false });
      self.holder.add(av.root);
      var prevYaw = self.holder.rotation.y; self.holder.rotation.y = 0; self.holder.scale.setScalar(1);
      if (self.avatar) self.avatar.root.visible = false;
      r.render(self.scene, cam);
      out[def.id] = self.canvas.toDataURL('image/png');
      self.holder.remove(av.root); av.dispose();
      if (self.avatar) self.avatar.root.visible = true;
      self.holder.rotation.y = prevYaw;
    });
    this.thumbs = out;
    this.slot = prevSlot;
    this.resize();
    return out;
  };

  DOD.Preview = Preview;
})(window.DOD);
