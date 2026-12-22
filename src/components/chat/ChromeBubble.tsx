const STARS = [[30, 40, 1.2], [78, 22, 0.8], [118, 66, 1], [52, 104, 0.9], [262, 34, 1.1], [306, 78, 0.9], [330, 28, 1.2], [282, 116, 0.8], [204, 14, 0.9], [150, 18, 0.7], [18, 140, 1], [344, 146, 1]];

/** فقاعة محادثة كروم فوق كوكب ونجوم: قروب الفريق قبل أول رسالة */
export default function ChromeBubble() {
  return (
    <svg className="cb" viewBox="0 0 360 200" aria-hidden>
      <defs>
        <linearGradient id="cb-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" /><stop offset=".22" stopColor="#C9D3E4" /><stop offset=".42" stopColor="#F6F9FF" /><stop offset=".56" stopColor="#5B6880" /><stop offset=".74" stopColor="#A9B6CC" /><stop offset="1" stopColor="#E9F0FC" />
        </linearGradient>
        <radialGradient id="cb-in" cx=".5" cy=".62" r=".5"><stop offset="0" stopColor="#1A2130" /><stop offset=".7" stopColor="#4A5670" /><stop offset="1" stopColor="#B8C4D8" /></radialGradient>
        <radialGradient id="cb-p" cx=".5" cy="0" r=".6"><stop offset="0" stopColor="#24344F" /><stop offset="1" stopColor="#0B111D" /></radialGradient>
      </defs>
      {STARS.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#fff" opacity=".7" />)}
      <ellipse cx="180" cy="268" rx="230" ry="104" fill="url(#cb-p)" />
      <path d="M8 200C70 152 290 152 352 200" fill="none" stroke="#5F7CAB" strokeOpacity=".5" />
      <g className="cb-b">
        <path d="M180 26c38 0 66 25 66 58s-28 58-66 58c-11 0-21-2-30-5-8 7-21 11-33 9 7-6 11-14 11-23-9-10-14-24-14-39 0-33 28-58 66-58z" fill="url(#cb-g)" />
        <path d="M136 82c14-12 29 6 45-2s31-8 43 4c3 26-17 44-43 44s-46-18-45-46z" fill="url(#cb-in)" />
        <path d="M142 58c8-14 24-21 42-20" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".9" />
      </g>
    </svg>
  );
}
