/**
 * The illustrated three-quarter room, drawn as vector art so it stays crisp at
 * any size. Room units: 400 x 520. Back wall meets the right wall at x = 300.
 */
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

const OUT = '#8f7262'; // soft warm outline, matches the pet art
const SW = 1.6;

/** Back wall: y' = y - 0.0733x.  Right wall: y' = y + 0.4(x - 300). */
const BACK = 'matrix(1,-0.0733,0,1,0,0)';
const RIGHT = 'matrix(1,0.4,0,1,0,-120)';

/** `extra` is how many units of wall to show above the room's usual top edge. */
export function RoomBackground({ night, dim, extra = 0 }: { night: boolean; dim: boolean; extra?: number }) {
  const top = -Math.ceil(extra) - 2;
  const rows = Math.ceil((232 - top) / 30);
  return (
    <Svg width="100%" height="100%" viewBox={`0 ${top} 400 ${520 - top}`} preserveAspectRatio="xMidYMax slice">
      <Defs>
        <ClipPath id="floorClip">
          <Polygon points="0,322 300,300 400,340 400,520 0,520" />
        </ClipPath>
        <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FBEBDD" />
          <Stop offset="1" stopColor="#F5DCC6" />
        </LinearGradient>
        <LinearGradient id="wallR" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#EFCFB6" />
          <Stop offset="1" stopColor="#F4DAC4" />
        </LinearGradient>
        <LinearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E2B27F" />
          <Stop offset="1" stopColor="#C98E5C" />
        </LinearGradient>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          {night ? <Stop offset="0" stopColor="#1E2A5A" /> : <Stop offset="0" stopColor="#9FD4F2" />}
          {night ? <Stop offset="1" stopColor="#3B4A85" /> : <Stop offset="1" stopColor="#E3F4FB" />}
        </LinearGradient>
        <LinearGradient id="curtain" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#F2A99B" />
          <Stop offset="0.5" stopColor="#F7C2B6" />
          <Stop offset="1" stopColor="#EE9F90" />
        </LinearGradient>
        <RadialGradient id="rug" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#F6C9B5" />
          <Stop offset="0.75" stopColor="#EFB29A" />
          <Stop offset="1" stopColor="#E39C84" />
        </RadialGradient>
        <RadialGradient id="lamp" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#FFE3A3" stopOpacity={night || dim ? 0.75 : 0.35} />
          <Stop offset="1" stopColor="#FFE3A3" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="vignette" cx="0.5" cy="0.45" r="0.75">
          <Stop offset="0.6" stopColor="#5a3b2b" stopOpacity={0} />
          <Stop offset="1" stopColor="#5a3b2b" stopOpacity={0.22} />
        </RadialGradient>
      </Defs>

      {/* Walls */}
      <Polygon points={`0,${top} 300,${top} 300,300 0,322`} fill="url(#wall)" />
      <Polygon points={`300,${top} 400,${top} 400,340 300,300`} fill="url(#wallR)" />

      {/* Back wall details */}
      <G transform={BACK}>
        {/* polka-dot wallpaper */}
        {Array.from({ length: rows }).map((_, r) =>
          Array.from({ length: 10 }).map((__, c) => (
            <Circle key={`${r}-${c}`} cx={15 + c * 30 + (r % 2) * 15} cy={228 - 30 * (rows - r) + 18} r={2.2} fill="#EFC9AE" opacity={0.7} />
          )),
        )}
        {/* wainscoting */}
        <Rect x={0} y={232} width={300} height={90} fill="#F1D2B8" />
        <Rect x={0} y={228} width={300} height={6} fill="#E6BD9E" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Rect key={i} x={10 + i * 58} y={246} width={46} height={62} rx={4} fill="none" stroke="#E2B797" strokeWidth={1.4} />
        ))}
        <Rect x={0} y={312} width={300} height={10} fill="#D9A983" />

        {/* window */}
        <Rect x={36} y={58} width={138} height={150} rx={10} fill="#FFFDF9" stroke={OUT} strokeWidth={SW} />
        <Rect x={46} y={68} width={118} height={130} rx={5} fill="url(#sky)" />
        {night ? (
          <G>
            <Circle cx={136} cy={92} r={12} fill="#FFF4C8" />
            <Circle cx={141} cy={88} r={10} fill="#33427B" />
            {[
              [64, 84],
              [90, 104],
              [120, 128],
              [70, 140],
              [150, 150],
              [104, 80],
            ].map(([x, y], i) => (
              <Circle key={i} cx={x} cy={y} r={1.4} fill="#FFFFFF" opacity={0.9} />
            ))}
          </G>
        ) : (
          <G>
            <Circle cx={138} cy={92} r={13} fill="#FFE59A" opacity={0.95} />
            <Ellipse cx={80} cy={120} rx={22} ry={9} fill="#FFFFFF" opacity={0.9} />
            <Ellipse cx={96} cy={114} rx={14} ry={9} fill="#FFFFFF" opacity={0.9} />
            <Ellipse cx={132} cy={150} rx={18} ry={7} fill="#FFFFFF" opacity={0.8} />
          </G>
        )}
        {/* distant hills and a tree */}
        <Path d="M46 176 Q80 150 112 170 Q140 152 164 166 L164 198 L46 198 Z" fill={night ? '#2C3D5E' : '#A9D39A'} />
        <Path d="M46 186 Q100 170 164 184 L164 198 L46 198 Z" fill={night ? '#253350' : '#8CC383'} />
        <Line x1={105} y1={68} x2={105} y2={198} stroke="#FFFDF9" strokeWidth={5} />
        <Line x1={46} y1={133} x2={164} y2={133} stroke="#FFFDF9" strokeWidth={5} />
        <Rect x={28} y={204} width={154} height={10} rx={4} fill="#FFFDF9" stroke={OUT} strokeWidth={SW} />
        {/* curtains */}
        <Rect x={22} y={44} width={168} height={8} rx={4} fill="#C99B7B" stroke={OUT} strokeWidth={1.2} />
        <Path d="M24 50 Q38 50 52 50 Q46 130 56 218 Q34 222 22 216 Z" fill="url(#curtain)" stroke={OUT} strokeWidth={1.2} />
        <Path d="M188 50 Q174 50 158 50 Q166 130 154 218 Q176 222 190 216 Z" fill="url(#curtain)" stroke={OUT} strokeWidth={1.2} />
        <Path d="M30 60 Q36 140 34 210" stroke="#E89584" strokeWidth={1.2} fill="none" />
        <Path d="M182 60 Q176 140 178 210" stroke="#E89584" strokeWidth={1.2} fill="none" />

        {/* shelf with books and a little plant */}
        <Rect x={200} y={196} width={86} height={7} rx={2} fill="#C99B7B" stroke={OUT} strokeWidth={1.2} />
        <Rect x={206} y={170} width={9} height={26} rx={1.5} fill="#7FB3D5" stroke={OUT} strokeWidth={1} />
        <Rect x={216} y={174} width={8} height={22} rx={1.5} fill="#F2C14E" stroke={OUT} strokeWidth={1} />
        <Rect x={225} y={168} width={10} height={28} rx={1.5} fill="#E57B6B" stroke={OUT} strokeWidth={1} />
        <Path d="M262 196 L258 182 L278 182 L274 196 Z" fill="#E08E62" stroke={OUT} strokeWidth={1} />
        <Path d="M268 182 Q258 168 262 160 Q270 170 268 182 Q276 166 284 166 Q278 178 268 182" fill="#7DBE7A" stroke={OUT} strokeWidth={1} />
      </G>

      {/* Right wall details */}
      <G transform={RIGHT}>
        <Rect x={300} y={292} width={100} height={8} fill="#D9A983" />
        {/* door */}
        <Rect x={318} y={140} width={62} height={152} rx={4} fill="#E9C3A0" stroke={OUT} strokeWidth={SW} />
        <Rect x={326} y={150} width={46} height={58} rx={3} fill="none" stroke="#D3A47F" strokeWidth={1.4} />
        <Rect x={326} y={218} width={46} height={64} rx={3} fill="none" stroke="#D3A47F" strokeWidth={1.4} />
        <Circle cx={370} cy={222} r={3.2} fill="#F2C14E" stroke={OUT} strokeWidth={1} />
        {/* clock */}
        <Circle cx={350} cy={88} r={20} fill="#FFFDF9" stroke={OUT} strokeWidth={SW} />
        <Line x1={350} y1={88} x2={350} y2={75} stroke={OUT} strokeWidth={2} strokeLinecap="round" />
        <Line x1={350} y1={88} x2={359} y2={93} stroke={OUT} strokeWidth={2} strokeLinecap="round" />
      </G>

      {/* corner shading */}
      <Polygon points={`296,${top} 304,${top} 304,301 296,301`} fill="#E3BFA2" opacity={0.6} />

      {/* fairy lights draped along the top of the walls */}
      <Path d="M0 18 Q75 44 150 22 Q225 2 300 14 Q350 40 400 40" stroke="#8f7262" strokeWidth={1} fill="none" />
      {[
        [18, 24, '#F7C948'],
        [48, 32, '#F28C8C'],
        [80, 35, '#8FD0E8'],
        [112, 30, '#A6D98B'],
        [142, 23, '#F7C948'],
        [176, 15, '#F28C8C'],
        [210, 10, '#8FD0E8'],
        [244, 9, '#A6D98B'],
        [276, 11, '#F7C948'],
        [322, 22, '#F28C8C'],
        [352, 32, '#8FD0E8'],
        [382, 39, '#A6D98B'],
      ].map(([x, y, c], i) => (
        <G key={i}>
          <Circle cx={x as number} cy={(y as number) + 5} r={night || dim ? 9 : 5} fill={c as string} opacity={night || dim ? 0.35 : 0.2} />
          <Ellipse cx={x as number} cy={(y as number) + 5} rx={3} ry={4} fill={c as string} stroke="#8f7262" strokeWidth={0.6} />
        </G>
      ))}

      {/* Floor */}
      <Polygon points="0,322 300,300 400,340 400,520 0,520" fill="url(#floor)" />
      <G opacity={0.35} clipPath="url(#floorClip)">
        {Array.from({ length: 14 }).map((_, i) => {
          const x0 = -260 + i * 46;
          return <Line key={i} x1={x0} y1={520} x2={x0 + 500} y2={318} stroke="#A8724A" strokeWidth={1.2} />;
        })}
      </G>
      {/* window light on the floor */}
      {!night && <Polygon points="40,330 170,320 230,400 70,420" fill="#FFF6DC" opacity={0.28} />}

      {/* rug */}
      <Ellipse cx={200} cy={428} rx={128} ry={50} fill="#D98B74" />
      <Ellipse cx={200} cy={424} rx={124} ry={46} fill="url(#rug)" stroke={OUT} strokeWidth={1.2} />
      <Ellipse cx={200} cy={424} rx={100} ry={36} fill="none" stroke="#FBE3D6" strokeWidth={3} strokeDasharray="6 6" />
      <Ellipse cx={200} cy={424} rx={62} ry={21} fill="none" stroke="#E7A188" strokeWidth={2} />

      {/* floor lamp in the corner */}
      <Ellipse cx={278} cy={300} rx={70} ry={70} fill="url(#lamp)" />
      <Ellipse cx={278} cy={312} rx={14} ry={4} fill="#000" opacity={0.12} />
      <Line x1={278} y1={310} x2={278} y2={200} stroke="#8B6B5A" strokeWidth={3} />
      <Path d="M262 200 L294 200 L288 176 L268 176 Z" fill={night || dim ? '#FFE7A8' : '#F7D9A0'} stroke={OUT} strokeWidth={1.2} />

      {(night || dim) && <Rect x={0} y={top} width={400} height={520 - top} fill="#1F2A55" opacity={night ? 0.28 : 0.16} />}
      {(night || dim) && <Ellipse cx={278} cy={230} rx={90} ry={90} fill="url(#lamp)" />}
      <Rect x={0} y={top} width={400} height={520 - top} fill="url(#vignette)" />
    </Svg>
  );
}

/** A round, cushy pet bed, 160 x 80 units. Drawn in two parts so the pet can lie inside it. */
export function Bed({ part }: { part: 'back' | 'front' }) {
  if (part === 'front') {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 160 80">
        <Path d="M6 46 A74 28 0 0 0 154 46 L136 43 A56 18 0 0 1 24 43 Z" fill="#8FB8C9" stroke={OUT} strokeWidth={SW} />
        <Path d="M14 52 Q80 84 146 52" stroke="#7AA6B9" strokeWidth={3} fill="none" opacity={0.7} />
        <Path d="M30 52 Q80 70 130 52" stroke="#B5D6E2" strokeWidth={3} fill="none" opacity={0.8} />
      </Svg>
    );
  }
  return (
    <Svg width="100%" height="100%" viewBox="0 0 160 80">
      <Ellipse cx={80} cy={58} rx={76} ry={20} fill="#000" opacity={0.1} />
      <Ellipse cx={80} cy={46} rx={74} ry={28} fill="#8FB8C9" stroke={OUT} strokeWidth={SW} />
      <Ellipse cx={80} cy={42} rx={56} ry={18} fill="#CFE6EE" stroke={OUT} strokeWidth={1.2} />
      <Path d="M30 40 Q80 18 130 40" stroke="#B5D6E2" strokeWidth={4} fill="none" />
    </Svg>
  );
}

/** A wicker toy basket with a ball and a bone. 70 x 64 units. */
export function ToyBasket() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 70 64">
      <Ellipse cx={35} cy={58} rx={30} ry={5} fill="#000" opacity={0.12} />
      <Circle cx={26} cy={22} r={11} fill="#F26B5B" stroke={OUT} strokeWidth={1.2} />
      <Path d="M17 20 Q26 26 35 20" stroke="#fff" strokeWidth={2} fill="none" />
      <G transform="rotate(-25 46 18)">
        <Rect x={36} y={14} width={22} height={7} rx={3} fill="#FFF3E2" stroke={OUT} strokeWidth={1} />
        <Circle cx={36} cy={14} r={4} fill="#FFF3E2" stroke={OUT} strokeWidth={1} />
        <Circle cx={36} cy={21} r={4} fill="#FFF3E2" stroke={OUT} strokeWidth={1} />
        <Circle cx={58} cy={14} r={4} fill="#FFF3E2" stroke={OUT} strokeWidth={1} />
        <Circle cx={58} cy={21} r={4} fill="#FFF3E2" stroke={OUT} strokeWidth={1} />
      </G>
      <Path d="M6 28 L64 28 L58 58 L12 58 Z" fill="#D8A86E" stroke={OUT} strokeWidth={SW} />
      {[36, 44, 52].map((y) => (
        <Line key={y} x1={8} y1={y} x2={62} y2={y} stroke="#B9874F" strokeWidth={1.4} />
      ))}
      <Rect x={4} y={25} width={62} height={7} rx={3.5} fill="#E4B880" stroke={OUT} strokeWidth={1.2} />
    </Svg>
  );
}

/** Food bowl, 60 x 32 units. `fill` is 0..1 kibble. */
export function Bowl({ fill }: { fill: number }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 60 32">
      <Ellipse cx={30} cy={28} rx={28} ry={4} fill="#000" opacity={0.14} />
      <Ellipse cx={30} cy={10} rx={27} ry={7} fill="#3D6FB6" stroke={OUT} strokeWidth={1.2} />
      {fill > 0 &&
        Array.from({ length: Math.ceil(fill * 9) }).map((_, i) => (
          <Circle key={i} cx={10 + i * 5} cy={9 + (i % 3) * 1.3 - fill * 2} r={3} fill="#B77A45" stroke="#8C5A30" strokeWidth={0.6} />
        ))}
      <Path d="M3 10 Q5 28 30 28 Q55 28 57 10 Q30 20 3 10 Z" fill="#4E86D6" stroke={OUT} strokeWidth={1.2} />
      <Path d="M10 18 Q30 25 50 18" stroke="#8DB6EE" strokeWidth={2} fill="none" />
    </Svg>
  );
}

/** Big leafy plant in a terracotta pot, in the foreground. 110 x 170 units. */
export function Plant() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 110 170">
      <Ellipse cx={55} cy={164} rx={38} ry={6} fill="#000" opacity={0.15} />
      <G stroke={OUT} strokeWidth={1.3}>
        <Path d="M55 112 Q20 90 8 52 Q40 62 55 112" fill="#6DB46A" />
        <Path d="M55 112 Q86 84 104 46 Q70 58 55 112" fill="#7FC27B" />
        <Path d="M55 112 Q38 60 52 8 Q72 54 55 112" fill="#5FA65D" />
        <Path d="M55 112 Q14 104 2 84 Q34 82 55 112" fill="#86C982" />
        <Path d="M55 112 Q96 108 108 88 Q76 82 55 112" fill="#6DB46A" />
      </G>
      <Path d="M30 108 L80 108 L74 162 L36 162 Z" fill="#E08E62" stroke={OUT} strokeWidth={1.6} />
      <Rect x={26} y={104} width={58} height={12} rx={4} fill="#EBA078" stroke={OUT} strokeWidth={1.4} />
    </Svg>
  );
}
