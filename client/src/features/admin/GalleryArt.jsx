/**
 * The five paintings on the Health page's gallery wall, drawn in SVG (120 × 150, cropped to each
 * frame's shape). Each one shows its part of the system at work:
 * - The Archive (database): a stack of gold discs with data rising through it.
 * - Ripples (live updates): rings spreading over a night pond, one glowing dot per visitor.
 * - Keeper of Hours (auction clock): a clock at sunset whose second hand sweeps once per check.
 * - Letters in Flight (email): paper planes crossing a dawn sky; one falls when emails fail.
 * - Gold Leaf (payments): a gold mosaic round a turning coin.
 */

const anim = (value, extra) => ({ animation: value, ...extra });

function Archive() {
  return (
    <>
      <defs>
        <linearGradient id="gl-ar-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14444c" />
          <stop offset="0.7" stopColor="#0b2230" />
          <stop offset="1" stopColor="#07131c" />
        </linearGradient>
        <radialGradient id="gl-ar-glow" cx="0.5" cy="0.45" r="0.55">
          <stop offset="0" stopColor="#f3c97a" stopOpacity="0.4" />
          <stop offset="1" stopColor="#f3c97a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gl-ar-disc" x1="0" x2="1">
          <stop offset="0" stopColor="#5e4018" />
          <stop offset="0.32" stopColor="#f0cf86" />
          <stop offset="0.6" stopColor="#c08f3c" />
          <stop offset="1" stopColor="#3f2a0e" />
        </linearGradient>
      </defs>
      <rect width="120" height="150" fill="url(#gl-ar-bg)" />
      <path d="M0 0H44L120 108V150Z" fill="#f7deb0" opacity="0.07" />
      <rect width="120" height="150" fill="url(#gl-ar-glow)" />
      <path d="M0 122H120V150H0Z" fill="#1b0f08" />
      <path d="M0 122H120" stroke="#c9a24d" strokeOpacity="0.5" strokeWidth="0.8" />
      <ellipse cx="60" cy="121" rx="38" ry="4" fill="#000" opacity="0.5" />
      {[94, 72, 50].map((y) => (
        <g key={y}>
          <path d={`M30 ${y}v16a30 8 0 0 0 60 0v-16`} fill="url(#gl-ar-disc)" />
          <ellipse cx="60" cy={y} rx="30" ry="8" fill="#f6dc9c" />
          <ellipse cx="60" cy={y} rx="23" ry="5.4" fill="none" stroke="#8a6424" strokeOpacity="0.6" strokeWidth="0.8" />
        </g>
      ))}
      {/* data rising through the stack */}
      <ellipse
        className="gl-fb"
        cx="60"
        cy="112"
        rx="31"
        ry="8.5"
        fill="none"
        stroke="#fff3c4"
        strokeWidth="1.4"
        style={anim('gl-rise 2.8s ease-in-out infinite')}
      />
      {[24, 38, 82, 96, 30, 90].map((x, i) => (
        <rect
          key={i}
          className="gl-fb"
          x={x}
          y={58 + (i % 3) * 10}
          width="3"
          height="3"
          fill="#9fe3e0"
          opacity="0"
          style={anim(`gl-bit 3.2s ease-out ${i * 0.55}s infinite`)}
        />
      ))}
    </>
  );
}

function Ripples({ count = 0 }) {
  const people = Math.min(count, 16);
  return (
    <>
      <defs>
        <radialGradient id="gl-ri-bg" cx="0.5" cy="0.5" r="0.7">
          <stop offset="0" stopColor="#253369" />
          <stop offset="0.55" stopColor="#0d1433" />
          <stop offset="1" stopColor="#04060f" />
        </radialGradient>
        <radialGradient id="gl-ri-core" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff6d6" />
          <stop offset="0.45" stopColor="#f0cf86" stopOpacity="0.8" />
          <stop offset="1" stopColor="#f0cf86" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="120" height="150" fill="url(#gl-ri-bg)" />
      {[
        [14, 22],
        [100, 18],
        [22, 128],
        [104, 120],
        [88, 40],
        [30, 46],
        [70, 136],
        [8, 92],
        [112, 84],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.7" fill="#fff" opacity={0.35 + (i % 3) * 0.2} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <circle
          key={i}
          className="gl-fb"
          cx="60"
          cy="75"
          r="58"
          fill="none"
          stroke={i % 2 ? '#8fd3d0' : '#e9cf8f'}
          strokeWidth="1.1"
          style={anim(`gl-ripple 4.8s ease-out ${i * 1.2}s infinite`)}
        />
      ))}
      <circle cx="60" cy="75" r="14" fill="url(#gl-ri-core)" />
      {Array.from({ length: people }, (_, i) => {
        const a = (i / people) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 42 : 31;
        return (
          <g key={i} style={anim(`gl-bob 3s ease-in-out ${i * 0.3}s infinite`)}>
            <circle cx={60 + Math.cos(a) * r} cy={75 + Math.sin(a) * r} r="5" fill="#f6dc9c" opacity="0.25" />
            <circle cx={60 + Math.cos(a) * r} cy={75 + Math.sin(a) * r} r="2.4" fill="#fff1c4" />
          </g>
        );
      })}
    </>
  );
}

const ROMAN = { 0: 'XII', 3: 'III', 6: 'VI', 9: 'IX' };

function Clock({ interval = 5 }) {
  const hand = (duration) => ({
    transformBox: 'view-box',
    transformOrigin: '60px 66px',
    animation: `gl-turn ${duration}s linear infinite`,
  });
  return (
    <>
      <defs>
        <linearGradient id="gl-cl-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1433" />
          <stop offset="0.45" stopColor="#7a2f4a" />
          <stop offset="0.78" stopColor="#d9773e" />
          <stop offset="1" stopColor="#f2b45c" />
        </linearGradient>
        <radialGradient id="gl-cl-sun" cx="0.5" cy="0.44" r="0.5">
          <stop offset="0" stopColor="#ffd58a" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffd58a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gl-cl-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e3a8" />
          <stop offset="0.5" stopColor="#a8792c" />
          <stop offset="1" stopColor="#f0cf86" />
        </linearGradient>
      </defs>
      <rect width="120" height="150" fill="url(#gl-cl-bg)" />
      <rect width="120" height="150" fill="url(#gl-cl-sun)" />
      <circle cx="60" cy="66" r="34" fill="#f4e8cb" stroke="url(#gl-cl-rim)" strokeWidth="4" />
      <circle cx="60" cy="66" r="28.5" fill="none" stroke="#b48a3c" strokeOpacity="0.55" strokeWidth="0.6" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const long = i % 3 === 0;
        return ROMAN[i] ? (
          <text
            key={i}
            x={60 + Math.sin(a) * 22}
            y={66 - Math.cos(a) * 22 + 2.4}
            textAnchor="middle"
            fontSize="6.5"
            fontFamily="Georgia, serif"
            fill="#5a3d14"
          >
            {ROMAN[i]}
          </text>
        ) : (
          <line
            key={i}
            x1={60 + Math.sin(a) * (long ? 24 : 26)}
            y1={66 - Math.cos(a) * (long ? 24 : 26)}
            x2={60 + Math.sin(a) * 29}
            y2={66 - Math.cos(a) * 29}
            stroke="#5a3d14"
            strokeWidth="1"
          />
        );
      })}
      <line x1="60" y1="66" x2="48" y2="58" stroke="#3a2610" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="60" y1="66" x2="60" y2="45" stroke="#3a2610" strokeWidth="1.8" strokeLinecap="round" style={hand(60)} />
      {/* sweeps once per scheduler check */}
      <g style={hand(interval)}>
        <line x1="60" y1="72" x2="60" y2="40" stroke="#b3262f" strokeWidth="0.8" strokeLinecap="round" />
        <circle cx="60" cy="40" r="1.3" fill="#b3262f" />
      </g>
      <circle cx="60" cy="66" r="2.4" fill="#c99a3e" stroke="#3a2610" strokeWidth="0.6" />
      <path d="M0 130Q26 112 56 124T120 116V150H0Z" fill="#3b1a35" opacity="0.85" />
      <path d="M0 138Q34 126 70 136T120 132V150H0Z" fill="#1d0d1f" />
    </>
  );
}

function Plane({ y, duration, delay, falling }) {
  return (
    <g transform={`translate(0 ${y})`}>
      <g
        className="gl-fb"
        style={anim(
          `${falling ? 'gl-fall' : 'gl-fly'} ${duration}s ${falling ? 'ease-in' : 'linear'} ${delay}s infinite`
        )}
      >
        <line
          x1="-26"
          y1="5"
          x2="-3"
          y2="5"
          stroke="#fff"
          strokeOpacity="0.75"
          strokeWidth="0.8"
          strokeDasharray="2 3"
        />
        <path d="M0 0L17 5L0 10L4 5Z" fill="#fffaf0" stroke="#6c7d8c" strokeWidth="0.5" />
        <path d="M4 5L17 5" stroke="#9aa9b5" strokeWidth="0.5" />
      </g>
    </g>
  );
}

function Letters({ failing }) {
  return (
    <>
      <defs>
        <linearGradient id="gl-le-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fa9c4" />
          <stop offset="0.55" stopColor="#cdd8d4" />
          <stop offset="1" stopColor="#f3d3a6" />
        </linearGradient>
      </defs>
      <rect width="120" height="150" fill="url(#gl-le-bg)" />
      <circle cx="92" cy="104" r="15" fill="#fbe3b0" opacity="0.9" />
      {[
        [18, 44, 1],
        [70, 34, 0.8],
        [40, 96, 0.7],
      ].map(([x, y, s], i) => (
        <g key={i} style={anim(`gl-drift ${8 + i * 2}s ease-in-out ${-i * 3}s infinite alternate`)}>
          <ellipse cx={x} cy={y} rx={14 * s} ry={4.5 * s} fill="#fff" opacity="0.6" />
          <ellipse cx={x + 7 * s} cy={y - 3 * s} rx={8 * s} ry={4 * s} fill="#fff" opacity="0.6" />
        </g>
      ))}
      <Plane y={52} duration={7} delay={0} />
      <Plane y={76} duration={9} delay={-3.5} />
      <Plane y={96} duration={8} delay={-5.5} falling={failing} />
      <path d="M0 122Q40 112 80 120T120 116V150H0Z" fill="#7d907f" />
      <path d="M0 132Q50 124 120 130V150H0Z" fill="#5f7363" />
      {/* the post box */}
      <path d="M12 140V118a8 8 0 0 1 16 0V140Z" fill="#a8322d" />
      <rect x="15" y="119" width="10" height="1.8" rx="0.9" fill="#3a0f0d" />
      <rect x="10.5" y="139" width="19" height="3" fill="#3a0f0d" />
    </>
  );
}

const LEAF = ['#e6c36a', '#c99a3e', '#f3dc95', '#8a6424', '#d9b46a', '#b3262f', '#1f4b5a'];

function GoldLeaf() {
  const tiles = Array.from({ length: 80 }, (_, i) => {
    const r = (i * 73 + 19) % 97;
    return { i, x: (i % 8) * 15, y: Math.floor(i / 8) * 15, r, color: LEAF[r % 11 < 5 ? r % 5 : 5 + (r % 2)] };
  });
  return (
    <>
      <defs>
        <radialGradient id="gl-go-coin" cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="0.55" stopColor="#d9b46a" />
          <stop offset="1" stopColor="#85672c" />
        </radialGradient>
      </defs>
      <rect width="120" height="150" fill="#2b0f16" />
      {tiles.map(({ i, x, y, r, color }) => {
        const style = r % 3 === 0 ? anim(`gl-shimmer 3.6s ease-in-out ${(r % 12) * 0.3}s infinite`) : undefined;
        if (r % 7 === 0)
          return (
            <circle
              key={i}
              cx={x + 7.5}
              cy={y + 7.5}
              r="4.5"
              fill="none"
              stroke={color}
              strokeWidth="1.6"
              style={style}
            />
          );
        if (r % 5 === 0)
          return (
            <rect
              key={i}
              x={x + 3}
              y={y + 3}
              width="9"
              height="9"
              fill={color}
              transform={`rotate(45 ${x + 7.5} ${y + 7.5})`}
              style={style}
            />
          );
        return <rect key={i} x={x + 1} y={y + 1} width="13" height="13" fill={color} opacity="0.92" style={style} />;
      })}
      <circle cx="60" cy="75" r="25" fill="#2b0f16" stroke="#f0cf86" strokeWidth="2" />
      <circle cx="60" cy="75" r="21" fill="none" stroke="#c99a3e" strokeWidth="0.6" strokeDasharray="1.5 2" />
      <g className="gl-fb" style={anim('gl-flip 2.6s ease-in-out infinite')}>
        <circle cx="60" cy="75" r="16" fill="url(#gl-go-coin)" stroke="#85672c" strokeWidth="0.8" />
        <text
          x="60"
          y="81"
          textAnchor="middle"
          fontSize="17"
          fontWeight="700"
          fill="#5e4920"
          fontFamily="Georgia, serif"
        >
          ₹
        </text>
      </g>
    </>
  );
}

export function Painting({ art, state, count, interval }) {
  return (
    <svg
      viewBox="0 0 120 150"
      preserveAspectRatio="xMidYMid slice"
      className={state === 'down' ? 'gl-still size-full' : 'size-full'}
      aria-hidden="true"
    >
      {art === 'archive' && <Archive />}
      {art === 'ripples' && <Ripples count={count} />}
      {art === 'clock' && <Clock interval={interval} />}
      {art === 'letters' && <Letters failing={state === 'warn'} />}
      {art === 'gold' && <GoldLeaf />}
    </svg>
  );
}
