/* DODGE OR DIE — pooled balls, collision and particle effects. */
(function (DOD) {
  'use strict';

  var R = DOD.BALL_RADIUS;
  var A = DOD.ARENA;

  // ---------------------------------------------------------------------------
  // Particles (pooled sprites)
  // ---------------------------------------------------------------------------
  function Particles(scene, max) {
    this.list = [];
    this.free = [];
    this.scale = 1;
    for (var i = 0; i < max; i++) {
      var m = new THREE.SpriteMaterial({ map: DOD.Tex.blob(), transparent: true, depthWrite: false });
      var s = new THREE.Sprite(m);
      s.visible = false;
      scene.add(s);
      var p = { sprite: s, mat: m, vel: new THREE.Vector3(), life: 0, maxLife: 1, size: 1, grow: 0, gravity: 0, drag: 0, alive: false, floor: false };
      this.list.push(p); this.free.push(p);
    }
  }
  Particles.prototype.spawn = function (o) {
    var p = this.free.pop();
    if (!p) return null;
    p.alive = true;
    p.sprite.visible = true;
    p.sprite.position.copy(o.pos);
    p.vel.copy(o.vel || new THREE.Vector3());
    p.life = p.maxLife = o.life || 0.6;
    p.size = o.size || 0.4; p.grow = o.grow || 0;
    p.gravity = o.gravity || 0; p.drag = o.drag || 0; p.floor = !!o.floor;
    p.mat.color.set(o.color || '#ffffff');
    p.mat.blending = o.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.baseOpacity = o.opacity !== undefined ? o.opacity : 1;
    p.mat.opacity = p.baseOpacity;
    p.sprite.scale.setScalar(p.size);
    return p;
  };
  /** Spawns n particles (scaled by graphics quality) with a generator fn(i) -> opts. */
  Particles.prototype.burst = function (n, gen) {
    var count = Math.max(1, Math.round(n * this.scale));
    for (var i = 0; i < count; i++) this.spawn(gen(i));
  };
  Particles.prototype.update = function (dt) {
    for (var i = 0; i < this.list.length; i++) {
      var p = this.list[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; p.sprite.visible = false; this.free.push(p); continue; }
      p.vel.y -= p.gravity * dt;
      if (p.drag) p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.sprite.position.addScaledVector(p.vel, dt);
      if (p.floor && p.sprite.position.y < 0.05) { p.sprite.position.y = 0.05; p.vel.y *= -0.4; p.vel.x *= 0.7; p.vel.z *= 0.7; }
      var k = p.life / p.maxLife;
      p.mat.opacity = p.baseOpacity * Math.min(1, k * 2);
      p.sprite.scale.setScalar(p.size * (1 + p.grow * (1 - k)));
    }
  };
  Particles.prototype.clear = function () {
    for (var i = 0; i < this.list.length; i++) {
      var p = this.list[i];
      if (p.alive) { p.alive = false; p.sprite.visible = false; this.free.push(p); }
    }
  };
  DOD.Particles = Particles;

  // ---------------------------------------------------------------------------
  // Balls
  // ---------------------------------------------------------------------------
  var tmpV = new THREE.Vector3();
  var UP = new THREE.Vector3(0, 1, 0);
  var FWD = new THREE.Vector3(0, 0, 1);

  function BallSystem(scene, particles, max) {
    this.scene = scene;
    this.particles = particles;
    this.balls = [];
    this.trails = true;
    var sphereGeo = new THREE.SphereGeometry(R, 28, 18);
    var mat = new THREE.MeshStandardMaterial({ map: DOD.Tex.ball(), roughness: 0.42, metalness: 0.0, emissive: '#3a0000', emissiveIntensity: 0.25 });
    var shadowMat = new THREE.MeshBasicMaterial({ map: DOD.Tex.blob(), color: '#000000', transparent: true, opacity: 0.4, depthWrite: false });
    var shadowGeo = new THREE.PlaneGeometry(1, 1);
    var trailGeo = new THREE.CylinderGeometry(R * 0.9, 0.02, 1, 14, 1, true);
    trailGeo.translate(0, -0.5, 0);   // tip at -1, base at origin
    trailGeo.rotateX(Math.PI / 2);    // extends along -Z (behind a ball moving +Z)
    for (var i = 0; i < max; i++) {
      var group = new THREE.Group(); group.visible = false; scene.add(group);
      var sphere = new THREE.Mesh(sphereGeo, mat); sphere.castShadow = true; group.add(sphere);
      var trailMat = new THREE.MeshBasicMaterial({ color: '#ff5a3c', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
      var trail = new THREE.Mesh(trailGeo, trailMat); trail.scale.set(1, 1, 3); group.add(trail);
      var shadow = new THREE.Mesh(shadowGeo, shadowMat); shadow.rotation.x = -Math.PI / 2; shadow.visible = false; scene.add(shadow);
      this.balls.push({
        group: group, sphere: sphere, trail: trail, shadow: shadow,
        pos: new THREE.Vector3(), vel: new THREE.Vector3(), spinAxis: new THREE.Vector3(1, 0, 0),
        spin: 0, active: false, whooshed: false, age: 0,
      });
    }
  }

  BallSystem.prototype.activeCount = function () {
    var n = 0;
    for (var i = 0; i < this.balls.length; i++) if (this.balls[i].active) n++;
    return n;
  };

  /** Launch a ball from `from` toward `target` at `speed` units/s. */
  BallSystem.prototype.launch = function (from, target, speed) {
    var b = null;
    for (var i = 0; i < this.balls.length; i++) if (!this.balls[i].active) { b = this.balls[i]; break; }
    if (!b) return null;
    b.active = true; b.whooshed = false; b.age = 0;
    b.pos.copy(from);
    b.vel.subVectors(target, from).normalize().multiplyScalar(speed);
    b.spinAxis.crossVectors(UP, b.vel).normalize();
    if (b.spinAxis.lengthSq() < 0.01) b.spinAxis.set(1, 0, 0);
    b.spin = speed / R;
    b.group.position.copy(b.pos);
    b.group.visible = true;
    b.shadow.visible = true;
    b.trail.visible = this.trails;
    b.trail.quaternion.setFromUnitVectors(FWD, tmpV.copy(b.vel).normalize());
    b.trail.scale.set(1, 1, Math.min(2.6, speed * 0.075));
    return b;
  };

  BallSystem.prototype.kill = function (b, pop) {
    b.active = false; b.group.visible = false; b.shadow.visible = false;
    if (pop) {
      var pos = b.pos.clone();
      this.particles.burst(10, function () {
        return { pos: pos, vel: new THREE.Vector3(DOD.rand(-5, 5), DOD.rand(-1, 6), DOD.rand(-5, 5)), color: DOD.rand(0, 1) > 0.5 ? '#ff5a4f' : '#ffe14d', size: 0.28, life: 0.5, gravity: 14, drag: 1, floor: true };
      });
      this.particles.spawn({ pos: pos, color: '#ffffff', size: 1.2, grow: 1.5, life: 0.22, additive: true, opacity: 0.8 });
    }
  };

  BallSystem.prototype.clear = function (pop) {
    for (var i = 0; i < this.balls.length; i++) if (this.balls[i].active) this.kill(this.balls[i], pop);
  };

  BallSystem.prototype.setTrails = function (on) {
    this.trails = on;
    for (var i = 0; i < this.balls.length; i++) this.balls[i].trail.visible = on && this.balls[i].active;
  };

  /**
   * Sphere vs. AABB test. box = {minX,maxX,minY,maxY,minZ,maxZ}
   */
  function hitsBox(p, box) {
    var cx = p.x < box.minX ? box.minX : p.x > box.maxX ? box.maxX : p.x;
    var cy = p.y < box.minY ? box.minY : p.y > box.maxY ? box.maxY : p.y;
    var cz = p.z < box.minZ ? box.minZ : p.z > box.maxZ ? box.maxZ : p.z;
    var dx = p.x - cx, dy = p.y - cy, dz = p.z - cz;
    return dx * dx + dy * dy + dz * dz < R * R;
  }
  DOD.sphereHitsBox = hitsBox;

  /**
   * Advances every ball. Movement is sub-stepped (max 0.12 units per step) and
   * tested against the player's hitbox each step, so even the fastest ball can
   * never tunnel through the player at low frame rates.
   * Returns the ball that hit the player, or null.
   */
  BallSystem.prototype.update = function (dt, box, playerX) {
    var hit = null;
    for (var i = 0; i < this.balls.length; i++) {
      var b = this.balls[i];
      if (!b.active) continue;
      b.age += dt;
      var dist = b.vel.length() * dt;
      var steps = Math.max(1, Math.ceil(dist / 0.12));
      var sdt = dt / steps;
      for (var s = 0; s < steps; s++) {
        b.pos.addScaledVector(b.vel, sdt);
        if (box && !hit && hitsBox(b.pos, box)) { hit = b; this.hitFrac = (s + 1) / steps; break; }
      }
      b.group.position.copy(b.pos);
      b.sphere.rotateOnWorldAxis(b.spinAxis, b.spin * dt);
      // blob shadow on the floor
      var h = Math.max(0, b.pos.y);
      b.shadow.position.set(b.pos.x, 0.02, b.pos.z);
      var ss = R * 2.4 * (1 + h * 0.12);
      b.shadow.scale.set(ss, ss, 1);
      b.shadow.material.opacity = 0.4;
      // whoosh as it passes the player
      if (!b.whooshed && b.pos.z > A.playerZ - 2 && !hit) {
        b.whooshed = true;
        DOD.Audio.whoosh(DOD.clamp((b.pos.x - playerX) / 8, -1, 1));
      }
      if (b.pos.z > A.despawnZ || b.pos.y < -2 || Math.abs(b.pos.x) > A.roomHalfWidth + 2) this.kill(b, false);
    }
    return hit;
  };

  DOD.BallSystem = BallSystem;
})(window.DOD);
