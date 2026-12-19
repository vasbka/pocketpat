/**
 * Room items drawn in code in true perspective (a litter box, a potty pad),
 * for things the painted furniture set doesn't have yet.
 */
import type { ReactNode } from 'react';
import Svg, { Ellipse, G, Polygon } from 'react-native-svg';
import { project } from '../../room/space';
import { px, type RoomView } from './view';

type Pt = [number, number];
const OUTLINE = '#9C8274';

/** Builds the drawing and its box (in room-picture pixels) for a vector item at (u, v). */
export function vectorItem(kind: 'litter_box' | 'potty_pad', u: number, v: number, view: RoomView) {
  const P = (du: number, dv: number, y = 0): Pt => px(view, project(u + du, v + dv, y));
  const shapes: { pts: Pt[]; fill: string; stroke?: boolean; opacity?: number }[] = [];
  const ellipses: { c: Pt; rx: number; ry: number; fill: string }[] = [];

  if (kind === 'litter_box') {
    const a = 0.31; // half length along u
    const b = 0.24; // half depth along v
    const h = 0.16;
    const i = 0.045; // rim thickness
    // shadow
    shapes.push({ pts: [P(-a - 0.03, -b - 0.03), P(a + 0.05, -b - 0.03), P(a + 0.05, b + 0.05), P(-a - 0.03, b + 0.05)], fill: '#5A3B2B', opacity: 0.16 });
    // inside back walls (seen over the front rim)
    shapes.push({ pts: [P(-a + i, -b + i, h), P(a - i, -b + i, h), P(a - i, -b + i, 0.03), P(-a + i, -b + i, 0.03)], fill: '#A9C4A0' });
    shapes.push({ pts: [P(-a + i, -b + i, h), P(-a + i, b - i, h), P(-a + i, b - i, 0.03), P(-a + i, -b + i, 0.03)], fill: '#9DBB94' });
    // sand
    shapes.push({ pts: [P(-a + i, -b + i, 0.08), P(a - i, -b + i, 0.08), P(a - i, b - i, 0.08), P(-a + i, b - i, 0.08)], fill: '#F1E0C2' });
    // outer front faces
    shapes.push({ pts: [P(a, -b, 0), P(a, b, 0), P(a, b, h), P(a, -b, h)], fill: '#B7D0AE', stroke: true });
    shapes.push({ pts: [P(-a, b, 0), P(a, b, 0), P(a, b, h), P(-a, b, h)], fill: '#A6C29C', stroke: true });
    // rim (top ring)
    shapes.push({ pts: [P(-a, -b, h), P(a, -b, h), P(a - i, -b + i, h), P(-a + i, -b + i, h)], fill: '#CFE2C7', stroke: true });
    shapes.push({ pts: [P(a, -b, h), P(a, b, h), P(a - i, b - i, h), P(a - i, -b + i, h)], fill: '#CFE2C7', stroke: true });
    shapes.push({ pts: [P(-a, b, h), P(a, b, h), P(a - i, b - i, h), P(-a + i, b - i, h)], fill: '#DCEBD5', stroke: true });
    shapes.push({ pts: [P(-a, -b, h), P(-a, b, h), P(-a + i, b - i, h), P(-a + i, -b + i, h)], fill: '#CFE2C7', stroke: true });
    // a few pebbles of litter
    for (const [du, dv] of [
      [-0.12, -0.05],
      [0.05, 0.08],
      [0.14, -0.1],
      [-0.02, 0.12],
    ]) {
      const c = P(du, dv, 0.08);
      const r = Math.abs(P(du + 0.015, dv)[0] - P(du - 0.015, dv)[0]);
      ellipses.push({ c, rx: r, ry: r * 0.6, fill: '#E2CBA4' });
    }
  } else {
    const a = 0.34;
    const b = 0.34;
    const r = 0.06;
    const ring = (inset: number, y = 0.005): Pt[] => {
      const out: Pt[] = [];
      const corners: [number, number, number][] = [
        [a - r - inset, b - r - inset, 0],
        [-a + r + inset, b - r - inset, 0.5],
        [-a + r + inset, -b + r + inset, 1],
        [a - r - inset, -b + r + inset, 1.5],
      ];
      for (const [cu, cv, q] of corners)
        for (let k = 0; k <= 4; k++) {
          const t = (q + k / 8) * Math.PI;
          out.push(P(cu + Math.cos(t) * r, cv + Math.sin(t) * r, y));
        }
      return out;
    };
    shapes.push({ pts: ring(-0.02, 0), fill: '#5A3B2B', opacity: 0.12 });
    shapes.push({ pts: ring(0), fill: '#E6F1FA', stroke: true });
    shapes.push({ pts: ring(0.06), fill: '#CFE3F3' });
    // paw print in the middle
    const paw = (du: number, dv: number, rr: number) => {
      const c = P(du, dv, 0.006);
      const rx = Math.abs(P(du, dv + rr)[0] - P(du, dv - rr)[0]) / 2 + Math.abs(P(du + rr, dv)[0] - P(du - rr, dv)[0]) / 2;
      ellipses.push({ c, rx: rx * 0.75, ry: rx * 0.45, fill: '#9EC3E0' });
    };
    paw(0.03, 0.03, 0.07);
    paw(-0.07, -0.05, 0.025);
    paw(-0.03, -0.09, 0.025);
    paw(0.03, -0.1, 0.025);
    paw(0.08, -0.07, 0.025);
  }

  const all = shapes.flatMap((s) => s.pts);
  const x0 = Math.min(...all.map((p) => p[0])) - 2;
  const y0 = Math.min(...all.map((p) => p[1])) - 2;
  const x1 = Math.max(...all.map((p) => p[0])) + 2;
  const y1 = Math.max(...all.map((p) => p[1])) + 2;
  const s = (p: Pt) => `${(p[0] - x0).toFixed(1)},${(p[1] - y0).toFixed(1)}`;

  const element: ReactNode = (
    <Svg width={x1 - x0} height={y1 - y0}>
      <G>
        {shapes.map((sh, k) => (
          <Polygon
            key={k}
            points={sh.pts.map(s).join(' ')}
            fill={sh.fill}
            opacity={sh.opacity ?? 1}
            stroke={sh.stroke ? OUTLINE : 'none'}
            strokeWidth={1.2}
            strokeLinejoin="round"
          />
        ))}
        {ellipses.map((e, k) => (
          <Ellipse key={`e${k}`} cx={e.c[0] - x0} cy={e.c[1] - y0} rx={e.rx} ry={e.ry} fill={e.fill} />
        ))}
      </G>
    </Svg>
  );
  return { box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, element };
}
