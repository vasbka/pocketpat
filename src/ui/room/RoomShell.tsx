/**
 * The room itself, drawn in true perspective from the room's 3D layout: floor,
 * walls with the chosen colour and wallpaper, skirting boards, the window with
 * its view and the patch of sunlight it throws on the floor. Furniture and the
 * pet are drawn on top by LivingRoom.
 */
import { memo, type ReactNode } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';
import { WINDOW_SHAPE } from '../../game/home';
import { project, projectWall, ROOM, type Wall } from '../../room/space';
import { FLOORS, mix, WALL_COLORS, type RoomStyle } from '../../room/styles';
import { px, type RoomView } from './view';

const T = 0.14; // wall and floor thickness, metres
const OUTLINE = '#B89A8A';

type Pt = [number, number];
const pts = (a: Pt[]) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

interface Props {
  view: RoomView;
  style: RoomStyle;
  windowAt: number;
  night: boolean;
}

export const RoomShell = memo(function RoomShell({ view, style, windowAt, night }: Props) {
  const F = (u: number, v: number, y = 0): Pt => px(view, project(u, v, y));
  const Wp = (wall: Wall, s: number, h: number, out = 0): Pt => px(view, projectWall(wall, s, h, out));
  const { A, B, H } = ROOM;
  const wallC = WALL_COLORS[style.wall];
  const floor = FLOORS[style.floor];
  const nightTint = (c: string) => (night ? mix(c, '#3A4170', 0.28) : c);

  // Light comes in through the window on the left wall, so the right wall is the bright one.
  const leftWall = nightTint(mix(wallC.base, '#9C8070', 0.1));
  const rightWall = nightTint(mix(wallC.base, '#FFFFFF', 0.12));
  const trim = nightTint(wallC.trim);

  const floorPoly = [F(0, 0), F(A, 0), F(A, B), F(0, B)];
  const leftPoly = [Wp('left', 0, 0), Wp('left', A, 0), Wp('left', A, H), Wp('left', 0, H)];
  const rightPoly = [Wp('right', 0, 0), Wp('right', B, 0), Wp('right', B, H), Wp('right', 0, H)];

  // ---- floor
  const floorArt: ReactNode[] = [];
  const fa = nightTint(floor.a);
  const fb = nightTint(floor.b);
  const fl = nightTint(floor.line);
  if (floor.kind === 'planks') {
    const w = 0.19;
    const n = Math.ceil(B / w);
    for (let j = 0; j < n; j++) {
      const v0 = j * w;
      const v1 = Math.min(B, v0 + w);
      floorArt.push(<Polygon key={`p${j}`} points={pts([F(0, v0), F(A, v0), F(A, v1), F(0, v1)])} fill={j % 3 === 1 ? fb : j % 3 === 2 ? mix(fa, fb, 0.5) : fa} />);
      floorArt.push(<Line key={`l${j}`} x1={F(0, v0)[0]} y1={F(0, v0)[1]} x2={F(A, v0)[0]} y2={F(A, v0)[1]} stroke={fl} strokeWidth={0.8} strokeOpacity={0.6} />);
      // staggered plank ends
      for (let u = ((j * 0.73) % 1.4) + 0.3; u < A; u += 1.4 + ((j * 0.37) % 0.5)) {
        const a = F(u, v0);
        const b = F(u, v1);
        floorArt.push(<Line key={`s${j}-${u.toFixed(2)}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={fl} strokeWidth={0.8} strokeOpacity={0.55} />);
      }
    }
  } else if (floor.kind === 'tiles') {
    const w = 0.45;
    for (let i = 0; i * w < A; i++)
      for (let j = 0; j * w < B; j++) {
        const u0 = i * w;
        const v0 = j * w;
        const u1 = Math.min(A, u0 + w);
        const v1 = Math.min(B, v0 + w);
        floorArt.push(<Polygon key={`t${i}-${j}`} points={pts([F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)])} fill={(i + j) % 2 ? fb : fa} stroke={fl} strokeWidth={0.5} strokeOpacity={0.5} />);
      }
  } else {
    floorArt.push(<Polygon key="c" points={pts(floorPoly)} fill={fa} />);
    const w = 0.3;
    for (let v = w; v < B; v += w) floorArt.push(<Line key={`cv${v.toFixed(2)}`} x1={F(0, v)[0]} y1={F(0, v)[1]} x2={F(A, v)[0]} y2={F(A, v)[1]} stroke={fb} strokeWidth={2} strokeOpacity={0.6} />);
    for (let u = w; u < A; u += w) floorArt.push(<Line key={`cu${u.toFixed(2)}`} x1={F(u, 0)[0]} y1={F(u, 0)[1]} x2={F(u, B)[0]} y2={F(u, B)[1]} stroke={fb} strokeWidth={2} strokeOpacity={0.4} />);
  }

  // ---- wallpaper
  const pattern = (wall: Wall, base: string): ReactNode[] => {
    const len = wall === 'left' ? A : B;
    const out: ReactNode[] = [];
    const lowTop = style.pattern === 'panels' ? 1.0 : 0.12;
    const accents = [mix(base, '#E8A48C', 0.35), mix(base, '#9DBF9A', 0.35), mix(base, '#FFFFFF', 0.55)];
    if (style.pattern === 'dots' || style.pattern === 'paws') {
      let row = 0;
      for (let h = lowTop + 0.28; h < H - 0.1; h += 0.36, row++) {
        for (let s = (row % 2) * 0.2 + 0.18; s < len - 0.05; s += 0.4) {
          const c = Wp(wall, s, h);
          const k = view.S / projectWall(wall, s, h).z;
          const rx = Math.abs(Wp(wall, s + 0.05, h)[0] - Wp(wall, s - 0.05, h)[0]) / 2;
          const col = accents[(row + Math.round(s * 2.5)) % 3];
          if (style.pattern === 'dots') {
            out.push(<Ellipse key={`${wall}d${row}-${s.toFixed(2)}`} cx={c[0]} cy={c[1]} rx={rx} ry={0.05 * k} fill={col} />);
          } else {
            const toe = (ds: number, dh: number, r: number, key: string) => {
              const p = Wp(wall, s + ds, h + dh);
              return <Ellipse key={key} cx={p[0]} cy={p[1]} rx={rx * r} ry={0.05 * k * r} fill={col} />;
            };
            out.push(
              <G key={`${wall}p${row}-${s.toFixed(2)}`}>
                {toe(0, -0.012, 0.75, 'a')}
                {toe(-0.05, 0.045, 0.32, 'b')}
                {toe(-0.017, 0.07, 0.32, 'c')}
                {toe(0.017, 0.07, 0.32, 'd')}
                {toe(0.05, 0.045, 0.32, 'e')}
              </G>,
            );
          }
        }
      }
    } else if (style.pattern === 'stripes') {
      for (let s = 0, i = 0; s < len; s += 0.22, i++) {
        if (i % 2) continue;
        out.push(<Polygon key={`${wall}st${i}`} points={pts([Wp(wall, s, lowTop), Wp(wall, Math.min(len, s + 0.22), lowTop), Wp(wall, Math.min(len, s + 0.22), H), Wp(wall, s, H)])} fill={mix(base, '#FFFFFF', 0.35)} />);
      }
    }
    if (style.pattern === 'panels') {
      out.push(<Polygon key={`${wall}wain`} points={pts([Wp(wall, 0, 0), Wp(wall, len, 0), Wp(wall, len, 1.0), Wp(wall, 0, 1.0)])} fill={mix(trim, base, 0.25)} />);
      for (let s = 0.12; s + 0.6 < len; s += 0.74) {
        out.push(<Polygon key={`${wall}pn${s.toFixed(2)}`} points={pts([Wp(wall, s, 0.25), Wp(wall, s + 0.6, 0.25), Wp(wall, s + 0.6, 0.85), Wp(wall, s, 0.85)])} fill="none" stroke={mix(base, '#8A6A5A', 0.3)} strokeWidth={1} strokeOpacity={0.6} />);
      }
      const r0 = Wp(wall, 0, 1.0, 0.03);
      const r1 = Wp(wall, len, 1.0, 0.03);
      out.push(<Line key={`${wall}rail`} x1={r0[0]} y1={r0[1]} x2={r1[0]} y2={r1[1]} stroke={mix(trim, '#8A6A5A', 0.25)} strokeWidth={3} />);
    }
    return out;
  };

  const skirting = (wall: Wall) => {
    const len = wall === 'left' ? A : B;
    return (
      <Polygon
        key={`${wall}skirt`}
        points={pts([Wp(wall, 0, 0, 0.02), Wp(wall, len, 0, 0.02), Wp(wall, len, 0.12, 0.02), Wp(wall, 0, 0.12, 0.02)])}
        fill={trim}
        stroke={OUTLINE}
        strokeWidth={0.8}
        strokeOpacity={0.6}
      />
    );
  };

  // ---- shadows where floor meets wall (soft contact shading)
  const ao = (key: string, a: Pt, b: Pt, c: Pt, d: Pt, from: Pt, to: Pt, opacity: number) => (
    <G key={key}>
      <Defs>
        <LinearGradient id={key} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#5A3B2B" stopOpacity={opacity} />
          <Stop offset="1" stopColor="#5A3B2B" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Polygon points={pts([a, b, c, d])} fill={`url(#${key})`} />
    </G>
  );

  // ---- window
  const win = WINDOW_SHAPE[style.window];
  const s0 = windowAt - win.w / 2;
  const s1 = windowAt + win.w / 2;
  /** Outline of the window opening in wall coordinates (s, h). */
  const outline = (inset = 0): [number, number][] => {
    const a0 = s0 + inset;
    const a1 = s1 - inset;
    const lo = win.sill + inset;
    const hi = win.top - inset;
    if (style.window === 'round') {
      const cs = windowAt;
      const ch = (win.sill + win.top) / 2;
      const r = (win.top - win.sill) / 2 - inset;
      return Array.from({ length: 40 }, (_, i) => [cs + Math.cos((i / 40) * Math.PI * 2) * r, ch + Math.sin((i / 40) * Math.PI * 2) * r]);
    }
    if (style.window === 'arched') {
      const r = (a1 - a0) / 2;
      const spring = hi - r;
      const arc: [number, number][] = Array.from({ length: 21 }, (_, i) => [windowAt + Math.cos((i / 20) * Math.PI) * r, spring + Math.sin((i / 20) * Math.PI) * r]);
      return [[a0, lo], [a1, lo], ...arc, [a0, lo]];
    }
    return [
      [a0, lo],
      [a1, lo],
      [a1, hi],
      [a0, hi],
    ];
  };
  const onWall = (o: [number, number][], out: number) => o.map(([s, h]) => Wp('left', s, h, out));
  const glass = onWall(outline(0.06), -0.1);
  const glassBox = {
    x0: Math.min(...glass.map((p) => p[0])),
    x1: Math.max(...glass.map((p) => p[0])),
    y0: Math.min(...glass.map((p) => p[1])),
    y1: Math.max(...glass.map((p) => p[1])),
  };
  const gw = glassBox.x1 - glassBox.x0;
  const gh = glassBox.y1 - glassBox.y0;

  // Sunlight on the floor: the window's glass, cast along the light's direction.
  const L = { u: 0.3, v: 1, y: 0.82 };
  const sun = outline(0.06).map(([s, h]) => {
    const t = h / L.y;
    return F(Math.min(A, s + L.u * t), Math.min(B - 0.05, L.v * t));
  });

  const curtainColor = style.wall === 'peach' || style.wall === 'rose' ? '#F3B7A8' : style.wall === 'sage' ? '#E9B6A0' : '#F2B9A6';
  const curtain = (side: -1 | 1) => {
    const top = win.top + 0.12;
    const bottom = style.window === 'tall' ? 0.03 : win.sill - 0.18;
    const inner = side < 0 ? s0 + 0.14 : s1 - 0.14;
    const outer = side < 0 ? s0 - 0.32 : s1 + 0.32;
    const tie = bottom + (top - bottom) * 0.42;
    const path: Pt[] = [];
    path.push(Wp('left', outer, top, 0.09), Wp('left', inner, top, 0.09));
    // inner edge sweeps out to the tie-back, then hangs down
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const h = top - (top - tie) * t;
      const s = inner + (outer + (inner - outer) * 0.45 - inner) * Math.sin((t * Math.PI) / 2);
      path.push(Wp('left', s, h, 0.09));
    }
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      const h = tie - (tie - bottom) * t;
      const s = outer + (inner - outer) * (0.45 + 0.1 * t);
      path.push(Wp('left', s, h, 0.09));
    }
    // soft scalloped hem back to the wall side
    path.push(Wp('left', outer + (inner - outer) * 0.25, bottom - 0.03, 0.09), Wp('left', outer, bottom, 0.09));
    const folds = [0.3, 0.55, 0.8].map((k) => {
      const a = Wp('left', outer + (inner - outer) * 0.45 * k, top - 0.05, 0.09);
      const b = Wp('left', outer + (inner - outer) * 0.5 * k, bottom + 0.05, 0.09);
      return <Line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={mix(curtainColor, '#8A5A4A', 0.3)} strokeWidth={1.2} strokeOpacity={0.5} />;
    });
    return (
      <G key={`cur${side}`}>
        <Polygon points={pts(path)} fill={nightTint(curtainColor)} stroke={OUTLINE} strokeWidth={1.2} strokeLinejoin="round" />
        {folds}
      </G>
    );
  };

  const shutters = (side: -1 | 1) => {
    const sw = win.w / 2;
    const a = side < 0 ? s0 - sw - 0.04 : s1 + 0.04;
    const b = a + sw;
    const col = nightTint(style.wall === 'sage' ? '#C9D9EA' : '#B9D1B3');
    const slats: ReactNode[] = [];
    for (let h = win.sill + 0.12; h < win.top - 0.08; h += 0.09) {
      const p = Wp('left', a + 0.05, h, 0.04);
      const q = Wp('left', b - 0.05, h, 0.04);
      slats.push(<Line key={h.toFixed(2)} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={mix(col, '#4F6A4A', 0.35)} strokeWidth={1} strokeOpacity={0.6} />);
    }
    return (
      <G key={`sh${side}`}>
        <Polygon points={pts([Wp('left', a, win.sill, 0.04), Wp('left', b, win.sill, 0.04), Wp('left', b, win.top, 0.04), Wp('left', a, win.top, 0.04)])} fill={col} stroke={OUTLINE} strokeWidth={1.2} />
        {slats}
      </G>
    );
  };

  const mullions = (): ReactNode[] => {
    const out: ReactNode[] = [];
    const line = (a: Pt, b: Pt, key: string) => <Line key={key} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={trim} strokeWidth={Math.max(2, view.S * 0.0035)} strokeLinecap="round" />;
    const mid = (win.sill + win.top) / 2;
    if (style.window === 'round') {
      out.push(line(Wp('left', windowAt, win.sill + 0.06, -0.09), Wp('left', windowAt, win.top - 0.06, -0.09), 'v'));
      out.push(line(Wp('left', s0 + 0.06, mid, -0.09), Wp('left', s1 - 0.06, mid, -0.09), 'h'));
    } else if (style.window === 'arched') {
      const spring = win.top - win.w / 2;
      out.push(line(Wp('left', windowAt, win.sill + 0.06, -0.09), Wp('left', windowAt, win.top - 0.06, -0.09), 'v'));
      out.push(line(Wp('left', s0 + 0.06, spring, -0.09), Wp('left', s1 - 0.06, spring, -0.09), 'h'));
    } else if (style.window === 'tall') {
      out.push(line(Wp('left', windowAt, win.sill + 0.06, -0.09), Wp('left', windowAt, win.top - 0.06, -0.09), 'v'));
      for (const h of [0.75, 1.45]) out.push(line(Wp('left', s0 + 0.06, h, -0.09), Wp('left', s1 - 0.06, h, -0.09), `h${h}`));
    } else {
      out.push(line(Wp('left', windowAt, win.sill + 0.06, -0.09), Wp('left', windowAt, win.top - 0.06, -0.09), 'v'));
      out.push(line(Wp('left', s0 + 0.06, mid + 0.12, -0.09), Wp('left', s1 - 0.06, mid + 0.12, -0.09), 'h'));
    }
    return out;
  };

  const sill =
    style.window === 'round' || style.window === 'tall' ? null : (
      <G>
        <Polygon points={pts([Wp('left', s0 - 0.1, win.sill, 0), Wp('left', s1 + 0.1, win.sill, 0), Wp('left', s1 + 0.1, win.sill, 0.12), Wp('left', s0 - 0.1, win.sill, 0.12)])} fill={trim} stroke={OUTLINE} strokeWidth={1} />
        <Polygon points={pts([Wp('left', s0 - 0.1, win.sill, 0.12), Wp('left', s1 + 0.1, win.sill, 0.12), Wp('left', s1 + 0.1, win.sill - 0.05, 0.12), Wp('left', s0 - 0.1, win.sill - 0.05, 0.12)])} fill={mix(trim, '#8A6A5A', 0.15)} stroke={OUTLINE} strokeWidth={1} />
      </G>
    );

  const sky = night ? ['#2D3563', '#5B5F92'] : ['#9FD3F2', '#E3F3FB'];
  const hill1 = night ? '#4C5E6E' : '#A9D39A';
  const hill2 = night ? '#3E4F5E' : '#8CC184';

  const rod =
    style.window === 'classic' || style.window === 'tall' ? (
      <Line
        x1={Wp('left', s0 - 0.4, win.top + 0.14, 0.1)[0]}
        y1={Wp('left', s0 - 0.4, win.top + 0.14, 0.1)[1]}
        x2={Wp('left', s1 + 0.4, win.top + 0.14, 0.1)[0]}
        y2={Wp('left', s1 + 0.4, win.top + 0.14, 0.1)[1]}
        stroke="#B98A64"
        strokeWidth={Math.max(2, view.S * 0.004)}
        strokeLinecap="round"
      />
    ) : null;

  const cornerTop = Wp('left', 0, H);
  const cornerBot = Wp('left', 0, 0);

  return (
    <Svg width={view.W} height={view.H} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={night ? '#4A4468' : '#FFF4E8'} />
          <Stop offset="1" stopColor={night ? '#2F2B48' : '#F6DCC8'} />
        </LinearGradient>
        <LinearGradient id="sky" x1="0" y1={glassBox.y0} x2="0" y2={glassBox.y1} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={sky[0]} />
          <Stop offset="1" stopColor={sky[1]} />
        </LinearGradient>
        <ClipPath id="glass">
          <Polygon points={pts(glass)} />
        </ClipPath>
        <ClipPath id="leftWall">
          <Polygon points={pts(leftPoly)} />
        </ClipPath>
        <ClipPath id="rightWall">
          <Polygon points={pts(rightPoly)} />
        </ClipPath>
        <ClipPath id="floor">
          <Polygon points={pts(floorPoly)} />
        </ClipPath>
      </Defs>
      <Rect x={0} y={0} width={view.W} height={view.H} fill="url(#bg)" />

      {/* floor slab edges at the front, like a dollhouse cut open */}
      <Polygon points={pts([F(A, -T), F(A, B), F(A, B, -0.22), F(A, -T, -0.22)])} fill={mix(floor.line, '#5A3B2B', 0.25)} />
      <Polygon points={pts([F(-T, B), F(A, B), F(A, B, -0.22), F(-T, B, -0.22)])} fill={mix(floor.line, '#5A3B2B', 0.4)} />

      {/* floor */}
      <G clipPath="url(#floor)">
        <Polygon points={pts(floorPoly)} fill={fa} />
        {floorArt}
        {!night && <Polygon points={pts(sun)} fill="#FFF6D8" opacity={0.42} />}
        {ao('aoL', F(0, 0), F(A, 0), F(A, 0.5), F(0, 0.5), F(A / 2, 0), F(A / 2 + 0.05, 0.5), 0.22)}
        {ao('aoR', F(0, 0), F(0, B), F(0.5, B), F(0.5, 0), F(0, B / 2), F(0.5, B / 2 + 0.05), 0.18)}
      </G>
      <Polygon points={pts(floorPoly)} fill="none" stroke={OUTLINE} strokeWidth={1} strokeOpacity={0.5} />

      {/* walls */}
      <Polygon points={pts(leftPoly)} fill={leftWall} />
      <G clipPath="url(#leftWall)">{pattern('left', leftWall)}</G>
      <Polygon points={pts(rightPoly)} fill={rightWall} />
      <G clipPath="url(#rightWall)">{pattern('right', rightWall)}</G>
      {ao('aoC', Wp('left', 0, 0), Wp('left', 0.45, 0), Wp('left', 0.45, H), Wp('left', 0, H), cornerBot, Wp('left', 0.45, 0), 0.12)}
      <Line x1={cornerTop[0]} y1={cornerTop[1]} x2={cornerBot[0]} y2={cornerBot[1]} stroke={OUTLINE} strokeWidth={1} strokeOpacity={0.5} />
      {skirting('left')}
      {skirting('right')}

      {/* wall tops and cut ends */}
      <Polygon points={pts([F(0, 0, H), F(A, 0, H), F(A, -T, H), F(-T, -T, H)])} fill={mix(trim, '#C9B2A2', 0.3)} stroke={OUTLINE} strokeWidth={1} />
      <Polygon points={pts([F(0, 0, H), F(0, B, H), F(-T, B, H), F(-T, -T, H)])} fill={mix(trim, '#C9B2A2', 0.3)} stroke={OUTLINE} strokeWidth={1} />
      <Polygon points={pts([F(A, 0, 0), F(A, -T, 0), F(A, -T, H), F(A, 0, H)])} fill={mix(leftWall, '#7A5A4A', 0.2)} stroke={OUTLINE} strokeWidth={1} />
      <Polygon points={pts([F(0, B, 0), F(-T, B, 0), F(-T, B, H), F(0, B, H)])} fill={mix(rightWall, '#7A5A4A', 0.25)} stroke={OUTLINE} strokeWidth={1} />
      <Polygon points={pts(leftPoly)} fill="none" stroke={OUTLINE} strokeWidth={1} strokeOpacity={0.6} />
      <Polygon points={pts(rightPoly)} fill="none" stroke={OUTLINE} strokeWidth={1} strokeOpacity={0.6} />

      {/* window: the opening shows the wall's depth, then the view through the glass */}
      {style.window === 'shutters' && shutters(-1)}
      {style.window === 'shutters' && shutters(1)}
      <Polygon points={pts(onWall(outline(0), 0))} fill={mix(trim, '#B8A090', 0.25)} stroke={OUTLINE} strokeWidth={1.2} />
      <Polygon points={pts(glass)} fill="url(#sky)" />
      <G clipPath="url(#glass)">
        {night ? (
          <>
            <Circle cx={glassBox.x0 + gw * 0.72} cy={glassBox.y0 + gh * 0.25} r={gw * 0.08} fill="#FFF3C4" />
            {[0.2, 0.45, 0.6, 0.3].map((k, i) => (
              <Circle key={i} cx={glassBox.x0 + gw * k} cy={glassBox.y0 + gh * (0.15 + i * 0.09)} r={1.4} fill="#FFFFFF" />
            ))}
          </>
        ) : (
          <>
            <Circle cx={glassBox.x0 + gw * 0.7} cy={glassBox.y0 + gh * 0.24} r={gw * 0.09} fill="#FFF1B8" />
            <Ellipse cx={glassBox.x0 + gw * 0.3} cy={glassBox.y0 + gh * 0.3} rx={gw * 0.18} ry={gh * 0.05} fill="#FFFFFF" opacity={0.9} />
          </>
        )}
        <Ellipse cx={glassBox.x0 + gw * 0.25} cy={glassBox.y1 + gh * 0.05} rx={gw * 0.6} ry={gh * 0.32} fill={hill1} />
        <Ellipse cx={glassBox.x0 + gw * 0.9} cy={glassBox.y1 + gh * 0.1} rx={gw * 0.55} ry={gh * 0.3} fill={hill2} />
        <Polygon points={pts(glass)} fill="#FFFFFF" opacity={0.12} />
      </G>
      <Polygon points={pts(glass)} fill="none" stroke={trim} strokeWidth={Math.max(3, view.S * 0.006)} strokeLinejoin="round" />
      <Polygon points={pts(glass)} fill="none" stroke={OUTLINE} strokeWidth={1} />
      {mullions()}
      {sill}
      {rod}
      {(style.window === 'classic' || style.window === 'tall') && curtain(-1)}
      {(style.window === 'classic' || style.window === 'tall') && curtain(1)}
    </Svg>
  );
});
