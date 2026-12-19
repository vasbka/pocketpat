/**
 * The pet's little brain: decides what the pet is doing from moment to moment
 * (idle habits, walking around the room, reacting to the player) and turns that
 * into one animation frame for the puppet. Pure TypeScript, no React.
 * Positions are metres on the room's floor plan (see src/room/space.ts).
 */
import type { PetSpots } from '../game/home';
import type { Traits } from '../game/types';
import { clampToFloor, FloorNav, ROOM, screenDir, screenStep } from '../room/space';
import type { PoseName } from './rig';

/** Walking speed, metres per second. */
const SPEED = 0.85;

export type Effect = 'zz' | 'hearts' | 'bubbles' | 'ball' | 'food' | 'sweat' | null;

export interface Frame {
  pose: PoseName;
  /** Floor position, metres. */
  u: number;
  v: number;
  facing: 1 | -1;
  /** Offsets and squash, in the pose's source pixels. */
  ox: number;
  oy: number;
  sx: number;
  sy: number;
  shadow: number;
  head: number;
  earL: number;
  earR: number;
  tail: number;
  legBN: number;
  legBF: number;
  legFN: number;
  legFF: number;
  /** 0 = eyes open, 1 = closed. */
  blink: number;
  happy: boolean;
  effect: Effect;
  /** Ball position on the floor when the effect is 'ball'. */
  ball: [number, number];
}

type Kind = 'stand' | 'walk' | 'sit' | 'yawn' | 'lookout' | 'eat' | 'sleep' | 'petted' | 'playbow' | 'leap' | 'bath' | 'shake' | 'refuse' | 'cower' | 'potty';

interface Activity {
  kind: Kind;
  dur: number;
  to?: [number, number];
  /** Bubble text to say when the activity starts. */
  say?: string;
}

export type Command = 'feed' | 'pet' | 'sleep' | 'wake' | 'play' | 'bathe' | 'refuse' | 'hide' | 'approach';

const S = Math.sin;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class PetBrain {
  u = ROOM.A * 0.55;
  v = ROOM.B * 0.55;
  facing: 1 | -1 = 1;
  traits: Traits;
  energy = 100;
  private act: Activity = { kind: 'stand', dur: 3 };
  private t = 0;
  private queue: Activity[] = [];
  private stroking = false;
  private strokeIdle = 0;
  private clock = 0;
  private blinkAt = 2;
  private earAt = 3;
  private ear = 0;
  private earSide = false;
  private lookAt = 4;
  private look = 0;
  private lookTo = 0;
  private ballFrom: [number, number] = [0, 0];
  private rand: () => number;
  /** Something the pet wants to say; read and cleared by the view. */
  speech: string | null = null;
  /** Where things are in the room, and how to walk around the furniture. */
  spots: PetSpots = { window: [2, 0.55], hide: [0.45, 0.45] };
  nav: FloorNav = new FloorNav([]);
  /** A spot near the player: the front of what the camera shows. Set by the view. */
  front: [number, number] = [ROOM.A * 0.7, ROOM.B * 0.7];

  constructor(traits: Traits, opts: { asleep?: boolean; rand?: () => number; spots?: PetSpots; nav?: FloorNav } = {}) {
    this.traits = traits;
    this.rand = opts.rand ?? Math.random;
    if (opts.spots) this.spots = opts.spots;
    if (opts.nav) this.nav = opts.nav;
    [this.u, this.v] = this.nav.nearestFree(this.u, this.v);
    if (opts.asleep) {
      [this.u, this.v] = this.bedSpot();
      this.act = { kind: 'sleep', dur: Infinity };
    }
  }

  /** The bed, or a quiet corner of the floor if there is no bed yet. */
  private bedSpot(): [number, number] {
    return this.spots.bed ?? this.nav.nearestFree(...this.spots.hide);
  }

  /** New furniture layout: re-route a walk in progress. */
  setRoom(spots: PetSpots, nav: FloorNav) {
    this.spots = spots;
    this.nav = nav;
    if (this.act.kind === 'walk') this.advanceToEnd();
    else if (!this.nav.isFree(this.u, this.v) && this.act.kind !== 'sleep' && this.act.kind !== 'potty') {
      [this.u, this.v] = this.nav.nearestFree(this.u, this.v);
    }
  }

  /** Drops the rest of a walk and goes straight to what came after it. */
  private advanceToEnd() {
    const rest = this.queue.filter((a) => a.kind !== 'walk');
    this.start(rest.length ? rest : [{ kind: 'stand', dur: 1.5 }]);
  }

  get activity(): Kind {
    return this.act.kind;
  }

  get asleep(): boolean {
    return this.act.kind === 'sleep' || (this.act.kind === 'walk' && this.queue[0]?.kind === 'sleep');
  }

  private start(list: Activity[]) {
    const [first, ...rest] = list;
    this.act = first;
    this.queue = rest;
    this.t = 0;
    if (first.say) this.speech = first.say;
  }

  private walkTo(to: [number, number], then: Activity[]): Activity[] {
    const d = Math.hypot(to[0] - this.u, to[1] - this.v);
    if (d < 0.05) return then;
    const legs: Activity[] = this.nav.path([this.u, this.v], to).map((p) => ({ kind: 'walk', dur: Infinity, to: p }));
    return [...legs, ...then];
  }

  command(cmd: Command) {
    if (this.act.kind === 'sleep' && cmd !== 'wake' && cmd !== 'refuse') return;
    switch (cmd) {
      case 'feed':
        if (this.spots.bowl) this.start(this.walkTo(this.spots.bowl, [{ kind: 'eat', dur: 4.5 }, { kind: 'stand', dur: 2, say: 'Yum!' }]));
        else this.start([{ kind: 'refuse', dur: 1, say: 'Where is my bowl?' }, { kind: 'stand', dur: 2 }]);
        break;
      case 'sleep':
        this.start(this.walkTo(this.bedSpot(), [{ kind: 'yawn', dur: 1.8 }, { kind: 'sleep', dur: Infinity }]));
        break;
      case 'wake':
        this.start([{ kind: 'shake', dur: 0.7 }, { kind: 'stand', dur: 2.5 }]);
        break;
      case 'play':
        this.ballFrom = this.ballSpot(this.facing, 0.5);
        this.start([{ kind: 'playbow', dur: 1.6 }, { kind: 'leap', dur: 0.9 }, { kind: 'playbow', dur: 1.1 }, { kind: 'leap', dur: 0.9 }, { kind: 'stand', dur: 2 }]);
        break;
      case 'bathe':
        this.start([{ kind: 'bath', dur: 3.2 }, { kind: 'shake', dur: 0.9 }, { kind: 'stand', dur: 2, say: 'Squeaky clean!' }]);
        break;
      case 'refuse':
        if (this.act.kind !== 'sleep') this.start([{ kind: 'refuse', dur: 1 }, { kind: 'stand', dur: 2 }]);
        break;
      case 'hide':
        this.start(this.walkTo(this.nav.nearestFree(...this.spots.hide), [{ kind: 'cower', dur: 5 }]));
        break;
      case 'pet':
      case 'approach':
        this.start(this.walkTo(this.nav.nearestFree(...this.front), [{ kind: 'sit', dur: 6 }]));
        break;
    }
  }

  /** The player's finger is stroking the pet (or just stopped). */
  setStroking(on: boolean) {
    if (on && this.act.kind !== 'sleep' && this.act.kind !== 'petted') {
      this.start([{ kind: 'petted', dur: Infinity }]);
    }
    this.stroking = on;
    if (on) this.strokeIdle = 0;
  }

  /** Picks the next idle habit, weighted by personality and energy. */
  private nextIdle(): Activity[] {
    const t = this.traits;
    const w = (v: number) => v / 100;
    const tired = this.energy < 35;
    const options: [number, () => Activity[]][] = [
      [3, () => [{ kind: 'stand', dur: 3 + this.rand() * 4 }]],
      [1.5 + 2 * w(t.lazy) + 1.5 * w(t.affectionate), () => [{ kind: 'sit', dur: 4 + this.rand() * 5 }]],
      [0.6 + 2 * w(t.lazy) + (tired ? 3 : 0), () => [{ kind: 'yawn', dur: 2 }, { kind: 'stand', dur: 2 }]],
      [1 + 2 * w(t.curious) + w(t.independent), () => this.walkTo(this.nav.nearestFree(...this.spots.window), [{ kind: 'lookout', dur: 4 + this.rand() * 3 }])],
      [2 + 2 * w(t.playful) + w(t.curious) - w(t.lazy), () => this.walkTo(this.nav.randomFree(this.rand), [{ kind: 'stand', dur: 2 + this.rand() * 2 }])],
      [0.3 + 2 * w(t.playful), () => [{ kind: 'playbow', dur: 1.4 }, { kind: 'stand', dur: 1.5 }]],
      [0.4 + 2 * w(t.affectionate), () => this.walkTo(this.nav.nearestFree(...this.front), [{ kind: 'sit', dur: 5, say: 'Hi! 👋' }])],
    ];
    const toys = this.spots.toys;
    if (toys) options.push([0.5 + w(t.playful), () => this.walkTo(this.nav.nearestFree(...toys), [{ kind: 'stand', dur: 2.5 }])]);
    const toilet = this.spots.toilet;
    if (toilet) options.push([0.5, () => this.walkTo(toilet, [{ kind: 'potty', dur: 3.2, say: '*sniff sniff*' }, { kind: 'stand', dur: 1.5, say: 'All done!' }])]);
    const total = options.reduce((a, [wt]) => a + Math.max(0, wt), 0);
    let r = this.rand() * total;
    for (const [wt, make] of options) {
      r -= Math.max(0, wt);
      if (r <= 0) return make();
    }
    return [{ kind: 'stand', dur: 3 }];
  }

  /** A free spot for the ball, `m` metres to the screen-left or -right of the pet. */
  private ballSpot(dir: number, m: number): [number, number] {
    const st = screenStep(dir, m);
    return this.nav.nearestFree(...clampToFloor(this.u + st.du, this.v + st.dv));
  }

  private life() {
    const c = this.clock;
    if (c > this.earAt) {
      this.ear = 1;
      this.earAt = c + 2.5 + this.rand() * 4;
      this.earSide = this.rand() < 0.5;
    }
    if (c > this.lookAt) {
      this.lookTo = (this.rand() - 0.5) * 0.28;
      this.lookAt = c + 2 + this.rand() * 3;
    }
    let blink = 0;
    const d = c - this.blinkAt;
    if (d > 0.18) this.blinkAt = c + 2 + this.rand() * 3.5;
    else if (d > 0) blink = S((d / 0.18) * Math.PI);
    const tw = S(this.ear * Math.PI * 3) * 0.35 * this.ear;
    return {
      blink,
      head: this.look + S(c * 1.1) * 0.025,
      earL: this.earSide ? tw : S(c * 1.3) * 0.03,
      earR: this.earSide ? S(c * 1.2) * 0.03 : -tw,
      tail: S(c * (3 + 3 * (this.traits.playful / 100))) * 0.12,
    };
  }

  update(dt: number): Frame {
    dt = Math.min(dt, 0.1);
    this.clock += dt;
    this.t += dt;
    this.ear = Math.max(0, this.ear - dt * 3.6);
    this.look += (this.lookTo - this.look) * Math.min(1, dt * 3);
    const c = this.clock;
    const t = this.t;
    const life = this.life();
    const f: Frame = {
      pose: 'q34',
      u: this.u,
      v: this.v,
      facing: this.facing,
      ox: 0,
      oy: 0,
      sx: 1,
      sy: 1 + S(c * 2.2) * 0.012,
      shadow: 1,
      head: life.head,
      earL: life.earL,
      earR: life.earR,
      tail: life.tail,
      legBN: 0,
      legBF: 0,
      legFN: 0,
      legFF: 0,
      blink: life.blink,
      happy: false,
      effect: null,
      ball: [0, 0],
    };
    const a = this.act;

    switch (a.kind) {
      case 'walk': {
        const to = a.to!;
        const du = to[0] - this.u;
        const dv = to[1] - this.v;
        const dist = Math.hypot(du, dv);
        if (dist > 0.04) this.facing = screenDir(du, dv);
        if (dist <= SPEED * dt) {
          this.u = to[0];
          this.v = to[1];
          this.advance();
        } else {
          this.u += (du / dist) * SPEED * dt;
          this.v += (dv / dist) * SPEED * dt;
        }
        const ph = c * 10;
        Object.assign(f, {
          pose: 'side',
          u: this.u,
          v: this.v,
          facing: this.facing,
          tail: S(ph * 2) * 0.15,
          legBN: S(ph) * 0.26,
          legFF: S(ph) * 0.26,
          legBF: -S(ph) * 0.26,
          legFN: -S(ph) * 0.26,
          oy: -Math.abs(S(ph)) * 10,
          sy: 1,
          head: 0,
        });
        return f;
      }
      case 'sit': {
        f.pose = t < 0.18 ? 'q34' : 'front';
        const sq = t < 0.36 ? S(clamp01(t / 0.36) * Math.PI) : 0;
        f.sy = 1 - sq * 0.1;
        f.sx = 1 + sq * 0.06;
        f.tail = S(c * 3) * 0.08;
        break;
      }
      case 'yawn': {
        const k = S(clamp01(t / a.dur) * Math.PI);
        f.head = -0.16 * k;
        f.blink = Math.max(f.blink, clamp01(k * 1.6));
        f.sy = 1 + 0.04 * k;
        f.earL = 0.1 * k;
        f.earR = -0.1 * k;
        if (t < 0.05) this.speech = '*yaaawn*';
        break;
      }
      case 'lookout':
        f.head = -0.12 + S(c * 0.7) * 0.05;
        f.tail = S(c * 2) * 0.06;
        break;
      case 'eat': {
        f.pose = 'eat';
        const ch = Math.abs(S(c * 6));
        f.sy = 1 - ch * 0.03;
        f.oy = ch * 6;
        f.effect = 'food';
        this.facing = 1;
        f.facing = 1;
        break;
      }
      case 'sleep':
        f.pose = 'sleep';
        f.oy = this.spots.bedSoft && this.spots.bed && Math.hypot(this.u - this.spots.bed[0], this.v - this.spots.bed[1]) < 0.2 ? 80 : 0; // sink into the bed cushion
        f.sy = 1 + S(c * 1.4) * 0.025;
        f.sx = 1 - S(c * 1.4) * 0.01;
        f.effect = 'zz';
        break;
      case 'petted': {
        f.pose = 'front';
        f.happy = true;
        f.head = -0.05 + S(c * 2.4) * 0.03 + (this.stroking ? S(c * 9) * 0.015 : 0);
        f.tail = S(c * 18) * 0.32;
        f.earL = 0.08;
        f.earR = -0.08;
        f.effect = 'hearts';
        if (!this.stroking) {
          this.strokeIdle += dt;
          if (this.strokeIdle > 1.6) this.start([{ kind: 'sit', dur: 3 }]);
        }
        break;
      }
      case 'playbow': {
        f.pose = 'play';
        const w = S(t * 14) * 0.03;
        f.sx = 1 + w;
        f.sy = 1 - w;
        f.oy = -Math.abs(S(t * 7)) * 6;
        f.effect = 'ball';
        f.ball = [this.ballFrom[0] + S(t * 3) * 0.03, this.ballFrom[1] + S(t * 3) * 0.03];
        break;
      }
      case 'leap': {
        f.pose = 'jump';
        const k = clamp01(t / a.dur);
        f.oy = -S(k * Math.PI) * 220;
        f.shadow = 1 - S(k * Math.PI) * 0.5;
        // Move towards the ball, staying on the floor.
        const [bu, bv] = this.ballFrom;
        const ku = Math.min(1, dt * 3);
        if (Math.hypot(bu - this.u, bv - this.v) > 0.04) this.facing = screenDir(bu - this.u, bv - this.v);
        this.u += (bu - this.u) * ku;
        this.v += (bv - this.v) * ku;
        f.u = this.u;
        f.v = this.v;
        f.facing = this.facing;
        f.effect = 'ball';
        f.ball = this.ballFrom;
        if (t + dt >= a.dur) {
          // Bat the ball away for the next round, towards open floor.
          const l = this.ballSpot(-1, 0.6 + this.rand() * 0.4);
          const r = this.ballSpot(1, 0.6 + this.rand() * 0.4);
          const room = (p: [number, number]) => Math.hypot(p[0] - this.u, p[1] - this.v);
          this.ballFrom = room(l) > room(r) + 0.2 ? l : room(r) > room(l) + 0.2 ? r : this.rand() < 0.5 ? l : r;
        }
        break;
      }
      case 'bath':
        f.effect = 'bubbles';
        f.blink = Math.max(f.blink, 0.85);
        f.head = S(c * 5) * 0.05;
        f.earL = 0.15;
        f.earR = -0.15;
        break;
      case 'shake': {
        const k = S(t * 40) * (1 - t / a.dur);
        f.sx = 1 + k * 0.05;
        f.head = k * 0.12;
        f.earL = k * 0.4;
        f.earR = -k * 0.4;
        f.tail = k * 0.4;
        f.blink = 0.9;
        break;
      }
      case 'refuse': {
        const k = S(t * 18) * (1 - t / a.dur);
        f.head = k * 0.18;
        f.earL = 0.12;
        f.earR = -0.12;
        f.effect = 'sweat';
        break;
      }
      case 'potty':
        f.pose = 'front';
        f.sy = 0.94;
        f.oy = 6;
        f.tail = S(c * 2) * 0.05;
        f.head = S(c * 0.8) * 0.06;
        break;
      case 'cower':
        f.sy = 0.92;
        f.head = 0.08;
        f.earL = 0.2;
        f.earR = -0.2;
        f.tail = 0;
        break;
      case 'stand':
        break;
    }

    // Ears only ever fold in towards the head. Swinging out would open a gap
    // between the ear and the head layer, since the art behind the ear is cut away.
    // The front pose's ear cut-outs overlap the head outline, so its ears only
    // move with the head.
    const earK = f.pose === 'front' ? 0 : 0.4;
    f.earL = -Math.abs(f.earL) * earK;
    f.earR = Math.abs(f.earR) * earK;

    if (t >= a.dur) this.advance();
    return f;
  }

  private advance() {
    if (this.queue.length) this.start(this.queue);
    else this.start(this.nextIdle());
  }
}
