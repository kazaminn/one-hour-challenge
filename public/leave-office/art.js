'use strict';
// チベスナの顔と庁舎の窓。どちらも文字列のSVGを返すだけ。
globalThis.LeaveArt = (() => {
  const FURS = [['#c8a474', '#ecdfc6'], ['#b99873', '#e6d8c0'], ['#d3b083', '#f2e7d2'], ['#ab8d6c', '#dfd0b7']];
  const COATS = ['#3f4a52', '#5a4636', '#46553f', '#4a3f56', '#6a3a34', '#2f4a58'];
  const INK = '#2b211b';
  let serial = 0;

  const eye = (cx, open, tilt) => {
    const h = Math.max(1.5, open * 4 - 1.8);
    const w = 19;
    const id = `lid${serial++}`;
    const lens = `M${cx - w} ${100 + tilt} Q${cx} ${100 - h * 0.45} ${cx + w} ${100 - tilt} Q${cx} ${100 + h * 1.35} ${cx - w} ${100 + tilt}Z`;
    return `<clipPath id="${id}"><path d="${lens}"/></clipPath>
      <path d="${lens}" fill="#f0d9a0"/><g clip-path="url(#${id})"><circle cx="${cx}" cy="${100 + h * 0.2}" r="7" fill="${INK}"/></g>
      <path d="M${cx - w - 3} ${100 + tilt} Q${cx} ${97 - h * 0.45} ${cx + w + 3} ${100 - tilt}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
  };
  const closedEye = (cx) => `<path d="M${cx - 20} 98 Q${cx} 110 ${cx + 20} 98" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;

  const TRAITS = {
    エプロン: `<path d="M66 176 L76 222 M134 176 L124 222" stroke="#22313f" stroke-width="7"/><path d="M66 200 Q100 208 134 200 L142 222 L58 222Z" fill="#2c3d4b" stroke="${INK}" stroke-width="3"/>`,
    眼鏡: `<g fill="none" stroke="${INK}" stroke-width="4"><circle cx="64" cy="101" r="26"/><circle cx="136" cy="101" r="26"/><path d="M90 99 Q100 93 110 99M38 97L24 92M162 97L176 92"/></g>`,
    帽子: `<path d="M44 52 Q48 14 100 14 T156 52Z" fill="#31465a" stroke="${INK}" stroke-width="3"/><path d="M34 54 Q100 38 166 54 Q100 70 34 54Z" fill="#22313f" stroke="${INK}" stroke-width="3"/><circle cx="100" cy="34" r="7" fill="#e1bc76"/>`,
    マフラー: `<path d="M44 176 Q100 206 156 176 L162 196 Q100 226 38 196Z" fill="#3d5878" stroke="${INK}" stroke-width="3"/><path d="M128 196 L150 192 L156 222 L134 222Z" fill="#2f4560" stroke="${INK}" stroke-width="3"/>`,
  };

  // look は毛色と上着だけを変える。表情に使う値（mm）とは混ぜない。
  const fox = ({ eye: open = 3, mouth = 0, brow = 0, ear = 0, trait = 'なし', look = 0, asleep = false } = {}) => {
    const [fur, pale] = FURS[look % FURS.length];
    const coat = COATS[look % COATS.length];
    const b = brow * 6;
    const m = mouth * 6;
    const turn = ear * 20;
    const earPath = 'M42 78 L36 22 Q38 12 48 16 L90 48Z';
    const inner = 'M50 60 L46 30 L74 50Z';
    const oneEar = `<g transform="rotate(${turn} 60 66)"><path d="${earPath}" fill="${fur}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="${inner}" fill="#7b5f49"/></g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" class="fox" viewBox="0 0 200 222" aria-hidden="true" focusable="false">
      <path d="M22 222 Q30 178 68 172 L132 172 Q170 178 178 222Z" fill="${coat}" stroke="${INK}" stroke-width="3"/>
      <path d="M74 172 L100 206 L126 172Z" fill="#f4efe4" stroke="${INK}" stroke-width="2.5"/><path d="M94 186 L106 186 L110 222 L90 222Z" fill="#8f3c2c"/>
      ${trait === '帽子' ? '' : oneEar + `<g transform="matrix(-1 0 0 1 200 0)">${oneEar}</g>`}
      <path d="M100 36 C70 36 50 48 42 74 C36 94 10 116 13 136 C16 154 44 164 62 168 Q82 184 100 184 T138 168 C156 164 184 154 187 136 C190 116 164 94 158 74 C150 48 130 36 100 36Z" fill="${fur}" stroke="${INK}" stroke-width="3"/>
      <path d="M16 134 Q38 118 60 128 Q78 140 66 160 Q42 162 24 150Z M184 134 Q162 118 140 128 Q122 140 134 160 Q158 162 176 150Z" fill="${pale}"/>
      <path d="M100 82 Q84 112 74 138 Q70 170 100 178 Q130 170 126 138 Q116 112 100 82Z" fill="${pale}"/>
      <path d="M20 140l-8 5M26 149l-7 7M180 140l8 5M174 149l7 7" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <path d="M42 ${82 - b * 0.2} L86 ${86 + b}M158 ${82 - b * 0.2} L114 ${86 + b}" stroke="#6b4f38" stroke-width="5" stroke-linecap="round"/>
      ${asleep ? closedEye(64) + closedEye(136) : eye(64, open, -2) + eye(136, open, 2)}
      <path d="M87 134 Q100 126 113 134 Q110 147 100 149 Q90 147 87 134Z" fill="${INK}"/><path d="M95 134 Q100 131 104 134" stroke="#8d7a6c" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M100 149V158M78 ${160 - m} Q90 ${160 + m * 0.4} 100 158 Q110 ${160 + m * 0.4} 122 ${160 - m}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
      ${TRAITS[trait] ?? ''}
      ${asleep ? `<g fill="currentColor" font-family="serif" font-weight="700"><text x="168" y="66" font-size="28">z</text><text x="184" y="44" font-size="20">z</text></g>` : ''}
    </svg>`;
  };

  const COLS = 10;
  // 塔の時計は、その場面の時刻を指す。
  const hands = (time) => {
    const [h, m] = time.split(':').map(Number);
    const tip = (turn, length) => `${(200 + Math.sin(turn * 2 * Math.PI) * length).toFixed(1)} ${(44 - Math.cos(turn * 2 * Math.PI) * length).toFixed(1)}`;
    return `M200 44L${tip(m / 60, 7.5)}M200 44L${tip((h + m / 60) / 12, 4.5)}`;
  };
  const office = (lights, time) => {
    const rows = Math.ceil(lights.length / COLS);
    const w = 32;
    const h = 32;
    const panes = lights.map((lit, i) => {
      const x = 43 + (i % COLS) * w;
      const y = 78 + Math.floor(i / COLS) * h;
      const inside = lit ? `<path d="M${x + 2} ${y + 22}l2-10 4 4h6l4-4 2 10z" fill="#5a4123" opacity=".75"/>` : '';
      return `<g><rect x="${x}" y="${y}" width="22" height="22" rx="2" fill="${lit ? '#f3c566' : '#16202a'}" stroke="#0c1217" stroke-width="2"/>${inside}</g>`;
    }).join('');
    const height = 78 + rows * h + 44;
    return `<svg class="office" viewBox="0 0 400 ${height}" aria-hidden="true" focusable="false">
      <rect width="400" height="${height}" fill="#1d2b3a"/><path d="M0 ${height - 96} L70 ${height - 190} L130 ${height - 130} L230 ${height - 230} L320 ${height - 140} L400 ${height - 200} V${height} H0Z" fill="#26394b"/>
      <g fill="#dfe7ee">${[[24, 40], [66, 96], [110, 22], [300, 30], [352, 78], [380, 26], [20, 160], [386, 170]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join('')}</g>
      <path d="M150 58 L200 14 L250 58Z" fill="#3a2d2a" stroke="#0c1217" stroke-width="2"/><circle cx="200" cy="44" r="10" fill="#f4efe4" stroke="#0c1217" stroke-width="2"/><path d="${hands(time)}" stroke="#0c1217" stroke-width="2" stroke-linecap="round"/>
      <rect x="30" y="58" width="340" height="${height - 58}" fill="#5b4a41" stroke="#0c1217" stroke-width="2"/><rect x="24" y="54" width="352" height="12" fill="#3a2d2a" stroke="#0c1217" stroke-width="2"/>${panes}
      <path d="M178 ${height} V${height - 30} Q200 ${height - 46} 222 ${height - 30} V${height}Z" fill="#2a1d19" stroke="#0c1217" stroke-width="2"/>
      <path d="M0 ${height} Q60 ${height - 12} 130 ${height - 5} T270 ${height - 5} T400 ${height - 8} V${height}Z" fill="#e9eef2"/></svg>`;
  };

  return { fox, office };
})();
