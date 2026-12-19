/**
 * Turns the room's camera units into screen pixels for one phone screen:
 * how big the room is drawn, and where.
 */
import { project, roomBounds, scaleAt, type Projected } from '../../room/space';

export interface RoomView {
  /** Pixels per camera unit. */
  S: number;
  /** Size of the whole room picture in pixels (it may be wider than the screen). */
  W: number;
  H: number;
  /** Where camera (0, 0) lands in the picture. */
  ox: number;
  oy: number;
}

/** Fits the room's height to the screen; a room wider than the screen is panned sideways. */
export function makeView(boxW: number, boxH: number, padTop = 0, fitAll = false): RoomView {
  const b = roomBounds();
  const bh = b.maxY - b.minY;
  const bw = b.maxX - b.minX;
  // Fit the height, but never let the room be narrower than about 1.5 screens.
  // fitAll shows the whole room at once instead (for previews).
  // In the game, the floor's front tip runs a little below the screen so the floor fills it.
  const S = fitAll ? Math.min((boxH - padTop) / bh, (boxW - 16) / bw) : Math.max((boxH * 1.12 - padTop) / bh, (boxW * 1.5) / bw);
  const W = Math.max(boxW, bw * S + 40);
  const H = boxH;
  // Pin the top of the walls just under the HUD; a tall room runs off the bottom (the floor's front tip).
  const oy = fitAll ? H - b.maxY * S - 6 : padTop - b.minY * S;
  return { S, W, H, ox: W / 2 - ((b.minX + b.maxX) / 2) * S, oy };
}

export const px = (view: RoomView, p: Projected): [number, number] => [view.ox + p.x * view.S, view.oy + p.y * view.S];

export const toPx = (view: RoomView, u: number, v: number, y = 0): [number, number] => px(view, project(u, v, y));

/** Pixels per metre at a floor point. */
export const ppm = (view: RoomView, u: number, v: number) => scaleAt(u, v) * view.S;
