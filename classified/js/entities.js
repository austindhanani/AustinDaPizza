'use strict';
// A participant in the round: the human or a bot. Bots additionally get a Brain.
CL.Character = class Character {
  constructor(o) {
    this.id = o.id;
    this.name = o.name;
    this.isHuman = !!o.isHuman;
    this.color = o.color;
    this.skinTone = o.skinTone;
    this.personality = o.personality || 'brave';
    this.speedStat = o.speed || CL.DATA.BASE_SPEED;
    this.skins = o.skins || { murderer: 'default', sheriff: 'default' };
    this.role = null;
    this.alive = true;
    this.x = 0; this.y = 0; this.f = 0;
    this.climbing = null;
    this.facing = 1;
    this.aim = 0;
    this.walkPhase = 0;
    this.moving = false;
    this.input = { move: 0, climb: 0 };
    this.heals = 0;
    this.brain = null;
    this.deathSpot = null;
    this.stats = { kills: 0, healsUsed: 0, revived: 0, deaths: 0, aliveTime: 0, causes: [] };
    this.resetCombat();
  }

  // Fresh role loadout. Used at round start and on revival (heals are kept separately).
  resetCombat() {
    const r = this.role;
    this.weapon = r === 'murderer' ? 'knife' : r === 'sheriff' ? 'sheriffGun' : r === 'doctor' ? 'medicGun' : 'none';
    this.disguised = r === 'murderer';
    this.mag = CL.DATA.GUN.mag;
    this.reloadUntil = 0;
    this.reloadStart = 0;
    this.nextFire = 0;
    this.nextKnife = 0;
    this.showWeaponUntil = 0;
    this.flashWeapon = null;
    this.bombs = CL.DATA.BOMB.charges;
    this.nextBomb = 0;
    this.attackT = -99;
    this.swingT = -99;
    this.climbing = null;
    this.stillT = 0;
    this.anchorX = this.x; this.anchorY = this.y;
    this.reviveT = -99;
  }

  get speedPx() { return this.speedStat * CL.DATA.SPEED_TO_PX; }

  // What other players can observe in this character's hands.
  visibleWeapon(t) {
    if (!this.alive) return null;
    if (this.role === 'sheriff') return 'sheriffGun';
    if (this.role === 'doctor') return 'medicGun';
    if (this.role === 'murderer') {
      if (!this.disguised) return this.weapon;
      if (t < this.showWeaponUntil) return this.flashWeapon || this.weapon;
    }
    return null;
  }

  skinFor() {
    if (this.role === 'murderer') return this.skins.murderer;
    if (this.role === 'sheriff') return this.skins.sheriff;
    if (this.role === 'doctor') return this.skins.doctor || 'default';
    return 'default';
  }
};
