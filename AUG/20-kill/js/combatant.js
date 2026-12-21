// A combatant (human player or bot): state, physics body and third-person model.
import * as THREE from '../lib/three.module.min.js';
import { WEAPONS, applyUpgrades } from './data.js';
import { buildAvatar, buildWeapon, applySkin } from './models.js';

export const RADIUS = 0.42;
export const HEIGHT = 1.85;
export const CROUCH_HEIGHT = 1.3;

export class Combatant {
  constructor({ id, name, isPlayer, avatar, maxHp, upgrades = null, skins = null, accessory = null }) {
    this.id = id;
    this.name = name;
    this.isPlayer = isPlayer;
    this.avatar = avatar;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.upgrades = upgrades; // weaponIndex -> levels (player only)
    this.skins = skins;       // weaponIndex -> skinId (player only)
    this.kills = 0;
    this.deaths = 0;
    this.damage = 0;
    this.weaponIndex = 0;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = true;
    this.crouching = false;
    this.alive = true;
    this.respawnAt = 0;
    this.protectUntil = 0;
    this.lastAttacker = null;
    this.lastHurtAt = -10;
    this.deathTime = 0;
    this.killedBy = null;
    this.walkPhase = 0;
    this.wstate = {};
    this.statCache = new Map();
    this.resetWeaponState();

    this.model = buildAvatar(avatar, accessory);
    this.parts = this.model.userData.parts;
    this.cape = this.parts.torso.getObjectByName('cape');
    this.weaponModel = null;
    this.swingT = 0;
    this.recoilT = 0;
    this.equipT = 0;
    if (!isPlayer) this.equipModel();
  }

  weapon() {
    let s = this.statCache.get(this.weaponIndex);
    if (!s) {
      const base = WEAPONS[this.weaponIndex];
      s = this.upgrades ? applyUpgrades(base, this.upgrades[this.weaponIndex]) : { ...base };
      if (this.fireMul) { s.interval *= this.fireMul; if (s.burstGap) s.burstGap *= this.fireMul; }
      this.statCache.set(this.weaponIndex, s);
    }
    return s;
  }

  resetWeaponState() {
    const w = this.weapon();
    this.wstate = { ammo: w.mag || Infinity, reloading: false, reloadEnd: 0, reloadStart: 0, nextFire: 0, burstLeft: 0, burstNext: 0, charge: 0, charging: false, pendingMelee: 0, lastFire: -10, side: 0 };
  }

  equipModel() {
    if (this.weaponModel) this.parts.weaponMount.remove(this.weaponModel);
    this.weaponModel = buildWeapon(this.weaponIndex);
    this.weaponModel.rotation.x = -Math.PI / 2;
    this.weaponModel.scale.setScalar(0.95);
    this.parts.weaponMount.add(this.weaponModel);
    this.wOrb = this.weaponModel.getObjectByName('orb');
    this.wDisc = this.weaponModel.getObjectByName('disc');
    if (this.skins) applySkin(this.weaponModel, this.skins[this.weaponIndex] || 'default');
    this.weaponModel.traverse(o => { if (o.isMesh) o.castShadow = this.shadows !== false; });
    this.equipT = 0.35;
  }

  height() { return this.crouching ? CROUCH_HEIGHT : HEIGHT; }
  eyeHeight() { return this.crouching ? 1.08 : 1.62; }
  eye(out) { return out.set(this.pos.x, this.pos.y + this.eyeHeight(), this.pos.z); }
  chest(out) { return out.set(this.pos.x, this.pos.y + (this.crouching ? 0.8 : 1.15), this.pos.z); }
  aimDir(out) {
    const cp = Math.cos(this.pitch);
    return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }
  protectedNow(t) { return t < this.protectUntil; }

  // Animate the third-person model
  updateModel(dt, t) {
    const m = this.model;
    const p = this.parts;
    m.position.copy(this.pos);
    if (!this.alive) {
      // topple over and sink
      const k = Math.min(1, (t - this.deathTime) / 0.45);
      p.body.rotation.x = k * Math.PI / 2 * 0.95;
      p.body.position.y = -k * 0.2;
      const s = t - this.deathTime > 1.2 ? Math.max(0, 1 - (t - this.deathTime - 1.2) * 3) : 1;
      m.scale.setScalar(Math.max(0.001, s));
      m.visible = s > 0.01;
      return;
    }
    m.visible = !this.firstPerson;
    m.scale.setScalar(1);
    p.body.rotation.x = 0;
    p.body.position.y = this.crouching ? -0.35 : 0;
    m.rotation.y = this.yaw;
    const speed = Math.hypot(this.vel.x, this.vel.z);
    this.walkPhase += dt * speed * 1.6;
    const swing = Math.min(1, speed / 6) * 0.7;
    const s = Math.sin(this.walkPhase);
    p.legL.rotation.x = s * swing;
    p.legR.rotation.x = -s * swing;
    if (!this.onGround) { p.legL.rotation.x = -0.5; p.legR.rotation.x = 0.3; }
    p.armL.rotation.x = -s * swing * 0.6 + (this.weapon().type !== 'melee' ? 1.1 : 0);
    p.armL.rotation.z = this.weapon().type !== 'melee' ? -0.5 : 0;
    // Right arm aims along pitch; melee swing / recoil / equip animations
    let armX = Math.PI / 2 + this.pitch;
    let armZ = 0;
    if (this.swingT > 0) {
      this.swingT = Math.max(0, this.swingT - dt);
      const k = 1 - this.swingT / 0.35;
      armX += Math.sin(k * Math.PI) * 1.2;
      armZ = Math.sin(k * Math.PI) * 0.8;
    }
    if (this.recoilT > 0) { this.recoilT = Math.max(0, this.recoilT - dt); armX += this.recoilT * 2; }
    if (this.equipT > 0) { this.equipT = Math.max(0, this.equipT - dt); armX -= this.equipT * 3; }
    if (this.wstate.reloading) armX -= 0.5 + Math.sin(t * 10) * 0.1;
    p.armR.rotation.x = armX;
    p.armR.rotation.z = armZ;
    p.head.rotation.x = -this.pitch * 0.5;
    // capes flutter
    const cape = this.cape;
    if (cape) cape.rotation.x = -0.1 - Math.min(0.6, speed * 0.08) + Math.sin(t * 6) * 0.04;
    if (this.wOrb) this.wOrb.rotation.y += dt * 3;
    if (this.wDisc) this.wDisc.rotation.y += dt * 8;
  }
}
