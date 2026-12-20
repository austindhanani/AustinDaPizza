/* DODGE OR DIE — player movement, hitbox, animation and the break-apart death. */
(function (DOD) {
  'use strict';

  var P = DOD.PLAYER;
  var A = DOD.ARENA;
  var PIECES = ['head', 'torso', 'armL', 'armR', 'legL', 'legR'];

  function Player(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.container = new THREE.Group();
    this.container.name = 'player';
    scene.add(this.container);
    // soft contact shadow so the player always reads on the floor, even on Low
    var sm = new THREE.MeshBasicMaterial({ map: DOD.Tex.blob(), color: '#000', transparent: true, opacity: 0.35, depthWrite: false });
    this.blobShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), sm);
    this.blobShadow.rotation.x = -Math.PI / 2;
    scene.add(this.blobShadow);

    this.avatar = null;
    this.quality = DOD.GRAPHICS.high;
    this.box = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };
    this.debris = [];
    this.trailTimer = 0;
    this.dustTimer = 0;
    this.reset();
  }

  Player.prototype.setAvatar = function (id) {
    if (this.avatar && this.avatar.def.id === id) return;
    if (this.avatar) {
      this.restorePieces();
      this.container.remove(this.avatar.root);
      this.avatar.dispose();
    }
    this.avatar = DOD.buildAvatar(id);
    this.avatar.setQuality(this.quality.detail);
    this.container.add(this.avatar.root);
    // remember each piece's rest transform for re-assembly after death
    var av = this.avatar;
    this.rest = PIECES.map(function (k) {
      var o = av.parts[k];
      return { obj: o, parent: o.parent, pos: o.position.clone(), quat: o.quaternion.clone() };
    });
  };

  Player.prototype.setQuality = function (q) {
    this.quality = q;
    if (this.avatar) this.avatar.setQuality(q.detail);
  };

  Player.prototype.reset = function () {
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
    this.grounded = true;
    this.jumpBuffer = 0;
    this.airJumps = 0;
    this.turn = 0;
    this.dead = false;
    this.restorePieces();
    this.container.position.set(0, 0, A.playerZ);
    this.container.rotation.set(0, Math.PI, 0);
    this.container.visible = true;
    this.blobShadow.visible = true;
    this.updateBox();
  };

  Player.prototype.restorePieces = function () {
    if (!this.rest) return;
    this.debris.length = 0;
    this.rest.forEach(function (r) {
      r.parent.add(r.obj);
      r.obj.position.copy(r.pos);
      r.obj.quaternion.copy(r.quat);
    });
  };

  Player.prototype.updateBox = function () {
    var b = this.box;
    b.minX = this.x - P.hitHalfWidth; b.maxX = this.x + P.hitHalfWidth;
    b.minY = this.y + 0.05;          b.maxY = this.y + P.hitHeight;
    b.minZ = A.playerZ - P.hitHalfDepth; b.maxZ = A.playerZ + P.hitHalfDepth;
    return b;
  };

  /**
   * input: { left, right, jumpPressed, jumpHeld }
   * controllable=false keeps the avatar animating in place (menus, countdown).
   */
  Player.prototype.update = function (dt, t, input, controllable) {
    if (this.dead) { this.updateDebris(dt); return; }

    var dir = 0;
    if (controllable) {
      if (input.left) dir -= 1;
      if (input.right) dir += 1;
      if (input.jumpPressed) this.jumpBuffer = 0.12;
    }
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    // Horizontal: accelerate toward target speed, snappy reversal
    var target = dir * P.maxSpeed;
    var rate;
    if (dir === 0) rate = P.decel;
    else if (this.vx !== 0 && Math.sign(this.vx) !== dir) rate = P.accel + P.decel; // snappy reversal
    else rate = P.accel;
    var dv = target - this.vx;
    var step = rate * dt;
    this.vx += Math.abs(dv) <= step ? dv : Math.sign(dv) * step;
    this.x += this.vx * dt;
    if (this.x < -A.halfWidth) { this.x = -A.halfWidth; this.vx = Math.max(0, this.vx); }
    if (this.x > A.halfWidth) { this.x = A.halfWidth; this.vx = Math.min(0, this.vx); }

    // Vertical
    if (this.grounded && controllable && (this.jumpBuffer > 0 || input.jumpHeld)) {
      this.vy = P.jumpVelocity; this.grounded = false; this.jumpBuffer = 0;
      this.airJumps = this.avatar.def.airJumps || 0;
      DOD.Audio.jump();
    } else if (!this.grounded && controllable && input.jumpPressed && this.airJumps > 0) {
      // God perk: a fresh press of W in mid-air jumps again
      this.airJumps--;
      this.vy = P.jumpVelocity * 0.92; this.jumpBuffer = 0;
      DOD.Audio.doubleJump();
      var jx = this.x, jy = this.y;
      this.particles.burst(16, function (i) {
        var a = (i / 16) * Math.PI * 2;
        return { pos: new THREE.Vector3(jx, jy + 0.2, A.playerZ), vel: new THREE.Vector3(Math.cos(a) * 4, -1 + Math.sin(a) * 1.2, Math.sin(a) * 4), color: i % 2 ? '#ffd24a' : '#ffffff', size: 0.4, life: 0.45, drag: 3, additive: true };
      });
    }
    if (!this.grounded) {
      this.vy -= (this.vy > 0 ? P.gravity : P.fallGravity) * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0; this.vy = 0; this.grounded = true;
        DOD.Audio.land();
        var px = this.x;
        this.particles.burst(6, function (i) {
          return { pos: new THREE.Vector3(px + DOD.rand(-0.5, 0.5), 0.1, A.playerZ + DOD.rand(-0.3, 0.3)), vel: new THREE.Vector3(DOD.rand(-2.5, 2.5), DOD.rand(0.3, 1.2), DOD.rand(-1, 1)), color: '#c9ced8', size: 0.45, grow: 1.2, life: 0.45, drag: 3, opacity: 0.6 };
        });
      }
    }

    // Visuals
    var speedN = this.vx / P.maxSpeed;
    this.turn += (speedN * 1.05 - this.turn) * Math.min(1, dt * 12);
    this.container.position.set(this.x, this.y, A.playerZ);
    this.container.rotation.set(0, Math.PI - this.turn, -speedN * 0.06);
    this.avatar.animate({ t: t, dt: dt, speed: speedN, grounded: this.grounded, vy: this.vy, menu: !controllable });
    this.blobShadow.position.set(this.x, 0.015, A.playerZ);
    var s = 1 / (1 + this.y * 0.35);
    this.blobShadow.scale.set(s, s, 1);
    this.blobShadow.material.opacity = 0.35 * s;

    // Cosmetic trails (neon / god) & running dust
    if (controllable && Math.abs(this.vx) > 2) {
      this.trailTimer -= dt;
      if (this.avatar.extras.trailColor && this.quality.detail >= 1 && this.trailTimer <= 0) {
        this.trailTimer = 0.025;
        var c = this.avatar.extras.trailColor;
        this.particles.spawn({ pos: new THREE.Vector3(this.x - Math.sign(this.vx) * 0.3, this.y + DOD.rand(0.4, 2.2), A.playerZ), vel: new THREE.Vector3(0, DOD.rand(0, 0.5), 0), color: c, size: 0.55, life: 0.35, additive: true, opacity: 0.7 });
      }
      this.dustTimer -= dt;
      if (this.grounded && this.dustTimer <= 0) {
        this.dustTimer = 0.12;
        this.particles.spawn({ pos: new THREE.Vector3(this.x, 0.12, A.playerZ + 0.2), vel: new THREE.Vector3(-this.vx * 0.15, 0.6, 0), color: '#d5d9e2', size: 0.35, grow: 1, life: 0.35, drag: 2, opacity: 0.45 });
      }
    }
    this.updateBox();
  };

  /** One hit = death. Breaks the avatar apart in the direction of the ball. */
  Player.prototype.die = function (ballVel, ballPos) {
    if (this.dead) return;
    this.dead = true;
    this.blobShadow.visible = false;
    var impulse = ballVel.clone().normalize().multiplyScalar(9);
    var scene = this.scene;
    var debris = this.debris;
    debris.length = 0;
    this.rest.forEach(function (r, i) {
      scene.attach(r.obj);
      var v = new THREE.Vector3(DOD.rand(-4, 4), DOD.rand(4, 9), DOD.rand(-2, 2)).add(impulse);
      debris.push({
        obj: r.obj, vel: v,
        ang: new THREE.Vector3(DOD.rand(-9, 9), DOD.rand(-9, 9), DOD.rand(-9, 9)),
        rest: false,
      });
    });
    // impact burst
    var p = ballPos.clone();
    this.particles.burst(24, function () {
      return { pos: p, vel: new THREE.Vector3(DOD.rand(-7, 7), DOD.rand(0, 8), DOD.rand(-7, 7)), color: DOD.rand(0, 1) > 0.5 ? '#ffffff' : '#ffd166', size: 0.3, life: 0.6, gravity: 16, drag: 1.5, additive: true, floor: true };
    });
    this.particles.spawn({ pos: p, color: '#ffffff', size: 2.5, grow: 2, life: 0.3, additive: true, opacity: 0.9 });
  };

  var tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  Player.prototype.updateDebris = function (dt) {
    for (var i = 0; i < this.debris.length; i++) {
      var d = this.debris[i];
      if (d.rest) continue;
      d.vel.y -= 26 * dt;
      d.obj.position.addScaledVector(d.vel, dt);
      tmpE.set(d.ang.x * dt, d.ang.y * dt, d.ang.z * dt);
      tmpQ.setFromEuler(tmpE);
      d.obj.quaternion.multiply(tmpQ);
      var floorY = 0.25;
      if (d.obj.position.y < floorY) {
        d.obj.position.y = floorY;
        d.vel.y = -d.vel.y * 0.35;
        d.vel.x *= 0.6; d.vel.z *= 0.6;
        d.ang.multiplyScalar(0.6);
        if (Math.abs(d.vel.y) < 0.8) { d.vel.y = 0; if (d.vel.lengthSq() < 0.05) d.rest = true; }
      }
      var lim = A.roomHalfWidth - 0.4;
      if (Math.abs(d.obj.position.x) > lim) { d.obj.position.x = Math.sign(d.obj.position.x) * lim; d.vel.x *= -0.5; }
    }
  };

  DOD.Player = Player;
})(window.DOD);
