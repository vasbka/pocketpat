/**
 * The pet's little brain: decides what the pet is doing from moment to moment
 * (idle habits, walking around the room, reacting to the player) and turns that
 * into one animation frame for the puppet. Pure TypeScript, no React.
 */
import type { Traits } from '../game/types';
import type { PoseName } from './rig';

/** Room coordinates: the room is 400 x 520 units, y grows towards the player. */
export const ROOM_W = 400;
export const ROOM_H = 520;
export const FLOOR_BACK = 318;
export const FLOOR_FRONT = 505;

export const PLACES = {
  rug: [200, 420],
  bed: [96, 352],
  bowl: [268, 468],
  window: [112, 332],
  toys: [300, 372],
  plant: [52, 482],
  front: [200, 498],
} as const satisfies Record<string, readonly [number, number]>;
export type Place = keyof typeof PLACES;

/** How big the pet looks at a given depth: smaller at the back of the room. */
export function depthScale(y: number): number {
  const k = (y - FLOOR_BACK) / (FLOOR_FRONT - FLOOR_BACK);
  return 0.62 + Math.max(0, Math.min(1, k)) * 0.38;
}

export type Effect = 'zz' | 'hearts' | 'bubbles' | 'ball' | 'food' | 'sweat' | null;

export interface Frame {
  pose: PoseName;
  x: number;
  y: number;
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
  /** Ball position in room units when the effect is 'ball'. */
  ball: [number, number];
}

type Kind = 'stand' | 'walk' | 'sit' | 'yawn' | 'lookout' | 'eat' | 'sleep' | 'petted' | 'playbow' | 'leap' | 'bath' | 'shake' | 'refuse' | 'cower';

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
  x: number = PLACES.rug[0];
  y: number = PLACES.rug[1];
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

  constructor(traits: Traits, opts: { asleep?: boolean; rand?: () => number } = {}) {
    this.traits = traits;
    this.rand = opts.rand ?? Math.random;
    if (opts.asleep) {
      [this.x, this.y] = PLACES.bed;
      this.act = { kind: 'sleep', dur: Infinity };
    }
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

  private walkTo(place: Place | [number, number], then: Activity[]): Activity[] {
    const to = typeof place === 'string' ? ([...PLACES[place]] as [number, number]) : place;
    const d = Math.hypot(to[0] - this.x, to[1] - this.y);
    return d < 6 ? then : [{ kind: 'walk', dur: Infinity, to }, ...then];
  }

  command(cmd: Command) {
    if (this.act.kind === 'sleep' && cmd !== 'wake' && cmd !== 'refuse') return;
    switch (cmd) {
      case 'feed':
        this.start(this.walkTo('bowl', [{ kind: 'eat', dur: 4.5 }, { kind: 'stand', dur: 2, say: 'Yum!' }]));
        break;
      case 'sleep':
        this.start(this.walkTo('bed', [{ kind: 'yawn', dur: 1.8 }, { kind: 'sleep', dur: Infinity }]));
        break;
      case 'wake':
        this.start([{ kind: 'shake', dur: 0.7 }, { kind: 'stand', dur: 2.5 }]);
        break;
      case 'play':
        this.ballFrom = [this.x + this.facing * 60, this.y];
        this.start([{ kind: 'playbow', dur: 1.6 }, { kind: 'leap', dur: 0.9 }, { kind: 'playbow', dur: 1.1 }, { kind: 'leap', dur: 0.9 }, { kind: 'stand', dur: 2 }]);
        break;
      case 'bathe':
        this.start([{ kind: 'bath', dur: 3.2 }, { kind: 'shake', dur: 0.9 }, { kind: 'stand', dur: 2, say: 'Squeaky clean!' }]);
        break;
      case 'refuse':
        if (this.act.kind !== 'sleep') this.start([{ kind: 'refuse', dur: 1 }, { kind: 'stand', dur: 2 }]);
        break;
      case 'hide':
        this.start(this.walkTo('plant', [{ kind: 'cower', dur: 5 }]));
        break;
      case 'pet':
      case 'approach':
        this.start(this.walkTo('front', [{ kind: 'sit', dur: 6 }]));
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
      [1 + 2 * w(t.curious) + w(t.independent), () => this.walkTo('window', [{ kind: 'lookout', dur: 4 + this.rand() * 3 }])],
      [1.5 + 2 * w(t.playful) + w(t.curious) - w(t.lazy), () => this.walkTo(this.randomFloor(), [{ kind: 'stand', dur: 2 + this.rand() * 2 }])],
      [0.3 + 2 * w(t.playful), () => [{ kind: 'playbow', dur: 1.4 }, { kind: 'stand', dur: 1.5 }]],
      [0.4 + 2 * w(t.affectionate), () => this.walkTo('front', [{ kind: 'sit', dur: 5, say: 'Hi! 👋' }])],
      [0.5 + w(t.playful), () => this.walkTo('toys', [{ kind: 'stand', dur: 2.5 }])],
    ];
    const total = options.reduce((a, [wt]) => a + Math.max(0, wt), 0);
    let r = this.rand() * total;
    for (const [wt, make] of options) {
      r -= Math.max(0, wt);
      if (r <= 0) return make();
    }
    return [{ kind: 'stand', dur: 3 }];
  }

  private randomFloor(): [number, number] {
    const y = FLOOR_BACK + 30 + this.rand() * (FLOOR_FRONT - FLOOR_BACK - 50);
    const x = 110 + this.rand() * 200;
    return [x, y];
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
      x: this.x,
      y: this.y,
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
        const dx = to[0] - this.x;
        const dy = to[1] - this.y;
        const dist = Math.hypot(dx, dy);
        const speed = 75 * depthScale(this.y);
        if (Math.abs(dx) > 3) this.facing = dx > 0 ? 1 : -1;
        if (dist <= speed * dt) {
          this.x = to[0];
          this.y = to[1];
          this.advance();
        } else {
          this.x += (dx / dist) * speed * dt;
          this.y += (dy / dist) * speed * dt;
        }
        const ph = c * 10;
        Object.assign(f, {
          pose: 'side',
          x: this.x,
          y: this.y,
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
        f.oy = 80; // sink into the bed cushion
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
        f.ball = [this.ballFrom[0] + S(t * 3) * 6, this.ballFrom[1] + 4];
        break;
      }
      case 'leap': {
        f.pose = 'jump';
        const k = clamp01(t / a.dur);
        f.oy = -S(k * Math.PI) * 220;
        f.shadow = 1 - S(k * Math.PI) * 0.5;
        // Move towards the ball, staying on the floor.
        const tx = Math.max(90, Math.min(330, this.ballFrom[0]));
        this.x += (tx - this.x) * Math.min(1, dt * 3);
        if (Math.abs(tx - this.x) > 3) this.facing = tx > this.x ? 1 : -1;
        f.x = this.x;
        f.facing = this.facing;
        f.effect = 'ball';
        f.ball = this.ballFrom;
        if (t + dt >= a.dur) {
          // Bat the ball away for the next round.
          const dir = this.x > 220 ? -1 : this.x < 150 ? 1 : this.rand() < 0.5 ? -1 : 1;
          this.ballFrom = [Math.max(90, Math.min(330, this.x + dir * (70 + this.rand() * 50))), this.y];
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
