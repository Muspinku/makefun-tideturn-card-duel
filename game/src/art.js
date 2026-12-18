// TIDETURN procedural art: every illustration is generated inline SVG,
// deterministic from the card/captain/relic identity. No external assets,
// no network. A card's scene is composed from its suit (sea, fire, roots,
// wind), its rank (subject scale, star count) and a hash of its uid
// (subject, moon position, wave phase), so all 288 cards look distinct.
import { SUIT_BY_ID, cardArtSeed } from './cards.js';

let uidCounter = 0;
function gradId(prefix) {
  uidCounter += 1;
  return `${prefix}${uidCounter}`;
}

const SIL = '#062634'; // silhouette ink, rim-lit by suit colour

function stars(seed, count, color) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const x = 6 + ((seed >> (i * 3)) % 108);
    const y = 4 + ((seed >> (i * 5 + 2)) % 30);
    const r = 0.7 + ((seed >> i) % 3) * 0.45;
    out.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${0.45 + (i % 4) * 0.14}"/>`);
  }
  return out.join('');
}

function birds(seed, count, color) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const x = 14 + ((seed >> (i * 4 + 1)) % 92);
    const y = 8 + ((seed >> (i * 6)) % 22);
    const w = 4 + ((seed >> i) % 3);
    out.push(`<path d="M${x - w} ${y} Q${x - w / 2} ${y - 2.6} ${x} ${y} Q${x + w / 2} ${y - 2.6} ${x + w} ${y}" fill="none" stroke="${color}" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>`);
  }
  return out.join('');
}

// Six silhouette subjects, drawn around centre (60, 46) and scaled by rank.
function subject(kind, suit, scale) {
  const rim = `stroke="${suit.color}" stroke-width="2.1" stroke-linejoin="round"`;
  const glow = suit.color;
  let body = '';
  if (kind === 0) { // tall ship under sail
    body = `<path d="M34 62 L86 62 L78 74 L44 74 Z" fill="${SIL}" ${rim}/>
      <rect x="58.6" y="16" width="2.8" height="47" fill="${SIL}"/>
      <path d="M61 18 L61 44 L80 44 Z" fill="${glow}" opacity="0.92"/>
      <path d="M58 22 L58 46 L42 46 Z" fill="#f3e9cf" opacity="0.95"/>
      <path d="M61 48 L61 60 L74 60 Z" fill="${glow}" opacity="0.7"/>
      <path d="M61 16 L72 19 L61 22 Z" fill="#ff7a3d"/>
      <circle cx="50" cy="67" r="2" fill="#ffd76a"/><circle cx="60" cy="67" r="2" fill="#ffd76a"/><circle cx="70" cy="67" r="2" fill="#ffd76a"/>`;
  } else if (kind === 1) { // leviathan serpent rearing from the swell
    body = `<path d="M18 74 Q34 50 52 58 Q72 66 74 40 Q75 26 64 20" fill="none" stroke="${SIL}" stroke-width="11" stroke-linecap="round"/>
      <path d="M18 74 Q34 50 52 58 Q72 66 74 40 Q75 26 64 20" fill="none" stroke="${glow}" stroke-width="11" stroke-linecap="round" opacity="0.22" stroke-dasharray="3 7"/>
      <path d="M56 14 L78 10 L72 22 L84 26 L66 32 Q56 26 56 14 Z" fill="${SIL}" ${rim}/>
      <circle cx="68" cy="19" r="2.4" fill="#ffd76a"/>
      <path d="M40 52 L34 40 L46 46 Z M58 60 L54 47 L66 54 Z" fill="${glow}" opacity="0.9"/>`;
  } else if (kind === 2) { // lighthouse tower on the rocks
    body = `<path d="M50 74 L54 26 L66 26 L70 74 Z" fill="${SIL}" ${rim}/>
      <path d="M52.6 40 L67.4 40 L68.2 50 L51.8 50 Z" fill="${glow}" opacity="0.85"/>
      <path d="M51.2 58 L68.8 58 L69.5 67 L50.5 67 Z" fill="#f3e9cf" opacity="0.8"/>
      <rect x="52" y="18" width="16" height="9" fill="${SIL}" ${rim}/>
      <circle cx="60" cy="22.5" r="3.6" fill="#ffd76a"/>
      <path d="M63 20 L104 8 L104 30 L63 25 Z" fill="#ffd76a" opacity="0.28"/>
      <path d="M57 18 L60 11 L63 18 Z" fill="#ff7a3d"/>
      <path d="M30 74 L44 63 L52 74 Z M68 74 L80 64 L92 74 Z" fill="${SIL}"/>`;
  } else if (kind === 3) { // kraken, tentacles around a drowned bell
    body = `<path d="M42 52 Q42 26 60 24 Q78 26 78 52 Q69 45 60 52 Q51 45 42 52 Z" fill="${SIL}" ${rim}/>
      <circle cx="52" cy="40" r="3" fill="#ffd76a"/><circle cx="68" cy="40" r="3" fill="#ffd76a"/>
      <circle cx="52" cy="40" r="1.3" fill="${SIL}"/><circle cx="68" cy="40" r="1.3" fill="${SIL}"/>
      <path d="M44 52 Q30 58 32 72 Q34 80 42 76" fill="none" stroke="${SIL}" stroke-width="6" stroke-linecap="round"/>
      <path d="M76 52 Q90 58 88 72 Q86 80 78 76" fill="none" stroke="${SIL}" stroke-width="6" stroke-linecap="round"/>
      <path d="M54 54 Q50 66 56 74 M66 54 Q70 66 64 74" fill="none" stroke="${SIL}" stroke-width="5" stroke-linecap="round"/>
      <path d="M44 34 Q60 26 76 34" fill="none" stroke="${glow}" stroke-width="2" opacity="0.8"/>`;
  } else if (kind === 4) { // great whale with a spout of stars
    body = `<path d="M16 56 Q30 34 62 34 Q92 34 100 48 L112 36 L108 54 L114 62 L100 60 Q94 72 62 72 Q28 72 16 56 Z" fill="${SIL}" ${rim}/>
      <path d="M24 62 Q56 72 92 60 Q60 68 30 66 Z" fill="${glow}" opacity="0.5"/>
      <circle cx="88" cy="48" r="2.6" fill="#ffd76a"/>
      <path d="M52 56 Q46 68 56 70 Q62 62 58 54 Z" fill="${SIL}" ${rim}/>
      <path d="M70 34 Q66 22 56 18 M72 33 Q74 20 84 15 M71 34 Q71 20 70 13" fill="none" stroke="${glow}" stroke-width="2.2" stroke-linecap="round" opacity="0.9"/>`;
  } else { // storm roc, wings spread over the table
    body = `<path d="M60 44 Q34 18 8 22 Q26 34 30 48 Q44 40 56 52 Z" fill="${SIL}" ${rim}/>
      <path d="M60 44 Q86 18 112 22 Q94 34 90 48 Q76 40 64 52 Z" fill="${SIL}" ${rim}/>
      <path d="M52 74 Q54 50 60 44 Q66 50 68 74 L60 66 Z" fill="${SIL}" ${rim}/>
      <circle cx="60" cy="38" r="6.5" fill="${SIL}" ${rim}/>
      <path d="M65 36 L76 40 L65 44 Z" fill="#ffb52e"/>
      <circle cx="62" cy="37" r="1.8" fill="#ffd76a"/>
      <path d="M56 32 Q60 24 66 30" fill="none" stroke="${glow}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  return `<g transform="translate(60 46) scale(${scale}) translate(-60 -46)" style="filter:drop-shadow(0 0 3.5px ${suit.color})">${body}</g>`;
}

// Foreground element per suit, layered in front of the subject.
function foreground(suit, seed) {
  const c = suit.color;
  if (suit.art === 'wave') {
    const ph = seed % 17;
    return [0, 1, 2].map((i) => {
      const y = 66 + i * 6;
      return `<path d="M-4 ${y} Q ${14 + ph} ${y - 7} 34 ${y} T 74 ${y} T 114 ${y} T 140 ${y} L140 86 L-4 86 Z" fill="${c}" opacity="${0.34 + i * 0.22}"/>`;
    }).join('') + `<path d="M6 64 Q24 56 44 64 T84 64 T120 62" fill="none" stroke="#eafffb" stroke-width="2" opacity="0.75"/>`;
  }
  if (suit.art === 'flame') {
    const flames = [16, 38, 60, 82, 102].map((x, i) => {
      const h = 20 + ((seed >> (i * 3)) % 15);
      const bend = ((seed >> (i * 4)) % 9) - 4;
      return `<path d="M${x - 9} 84 Q${x - 7 + bend} ${84 - h * 0.55} ${x + bend} ${84 - h} Q${x + 8} ${84 - h * 0.5} ${x + 9} 84 Z" fill="${i % 2 ? '#ff7a3d' : '#ffb52e'}" opacity="${0.62 + (i % 3) * 0.14}"/>`;
    }).join('');
    const embers = Array.from({ length: 9 }, (_, i) =>
      `<circle cx="${10 + ((seed >> (i * 3)) % 100)}" cy="${58 - ((seed >> (i * 5)) % 34)}" r="${1 + (i % 3) * 0.6}" fill="#ffd76a" opacity="0.9"/>`).join('');
    return flames + embers;
  }
  if (suit.art === 'root') {
    const roots = [14, 36, 60, 84, 106].map((x, i) => {
      const bend = ((seed >> (i * 4)) % 13) - 6;
      return `<path d="M${x} 86 Q${x + bend} 66 ${x + bend * 2} ${50 - (i % 3) * 6}" fill="none" stroke="#17451f" stroke-width="6" stroke-linecap="round"/>
        <path d="M${x} 86 Q${x + bend} 66 ${x + bend * 2} ${50 - (i % 3) * 6}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
        <path d="M${x + bend * 2} ${50 - (i % 3) * 6} q-7 -6 -13 -4 M${x + bend * 2} ${50 - (i % 3) * 6} q7 -7 13 -5" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;
    }).join('');
    const leaves = Array.from({ length: 8 }, (_, i) =>
      `<ellipse cx="${12 + ((seed >> (i * 4)) % 98)}" cy="${34 + ((seed >> (i * 3)) % 26)}" rx="4.4" ry="2.2" fill="${c}" opacity="0.75" transform="rotate(${(seed >> i) % 70 - 35} ${12 + ((seed >> (i * 4)) % 98)} ${34 + ((seed >> (i * 3)) % 26)})"/>`).join('');
    return roots + leaves;
  }
  // gale: spiral wind arcs sweeping across
  const arcs = [0, 1, 2, 3].map((i) => {
    const y = 24 + i * 15;
    const bend = ((seed >> (i * 4)) % 11) - 5;
    return `<path d="M-2 ${y} Q 44 ${y - 13 + bend} 84 ${y - 4} q 22 5 16 15 q -5 8 -14 3" fill="none" stroke="${c}" stroke-width="${3.4 - i * 0.5}" stroke-linecap="round" opacity="${0.85 - i * 0.16}"/>`;
  }).join('');
  const motes = Array.from({ length: 7 }, (_, i) =>
    `<circle cx="${14 + ((seed >> (i * 4)) % 94)}" cy="${16 + ((seed >> (i * 3)) % 52)}" r="1.6" fill="#efe6ff" opacity="0.85"/>`).join('');
  return arcs + motes;
}

// Full illustrated scene for one card (viewBox 120x84).
export function cardArtSvg(card) {
  const suit = SUIT_BY_ID[card.suit];
  const seed = cardArtSeed(card);
  const gid = gradId('cg');
  const moonX = 18 + (seed % 84);
  const moonY = 13 + ((seed >> 5) % 12);
  const kind = (seed >> 3) % 6;
  const scale = 0.94 + card.rank * 0.03;
  const ridge = `<path d="M0 62 L18 ${44 + (seed % 8)} L34 58 L52 ${40 + ((seed >> 4) % 9)} L70 56 L88 ${42 + ((seed >> 6) % 8)} L104 56 L120 46 L120 84 L0 84 Z" fill="#0d3d4f" opacity="0.4"/>`;
  return `<svg class="card-scene" viewBox="0 0 120 84" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${suit.color}" stop-opacity="0.62"/>
      <stop offset="0.42" stop-color="${suit.color}" stop-opacity="0.98"/>
      <stop offset="1" stop-color="${suit.deep}"/></linearGradient></defs>
    <rect width="120" height="84" fill="${suit.deep}"/>
    <rect width="120" height="84" fill="url(#${gid})"/>
    <ellipse cx="60" cy="56" rx="54" ry="26" fill="${suit.color}" opacity="0.6"/>
    ${stars(seed, 4 + card.rank, '#fff3d6')}
    <circle cx="${moonX}" cy="${moonY}" r="${7 + (card.rank % 4)}" fill="#ffe9a8" opacity="0.95"/>
    <circle cx="${moonX - 3}" cy="${moonY - 2}" r="${6 + (card.rank % 4)}" fill="${suit.deep}" opacity="0.35"/>
    ${birds(seed, 2 + (card.rank % 3), '#dff6f1')}
    ${ridge}
    ${subject(kind, suit, scale)}
    ${foreground(suit, seed)}
    <rect x="1.5" y="1.5" width="117" height="81" fill="none" stroke="${suit.color}" stroke-width="1.6" opacity="0.65"/>
  </svg>`;
}

// Captain bust portrait, distinct per captain index (hat, beard, patch,
// skin, coat, sigil medallion, suit rays).
export function captainArtSvg(captain) {
  const suit = SUIT_BY_ID[captain.suit];
  const i = captain.index < 0 ? 0 : captain.index;
  const gid = gradId('pg');
  const skins = ['#e8b48c', '#c98a5e', '#8a5a3b', '#f0c8a0', '#6e452a', '#d9a06b'];
  const skin = skins[i % skins.length];
  const hatKind = i % 6;
  const hats = [
    `<path d="M18 30 Q40 12 62 30 Q52 24 40 24 Q28 24 18 30 Z" fill="${SIL}" stroke="${suit.color}" stroke-width="1.6"/><rect x="31" y="15" width="18" height="11" rx="3" fill="${SIL}" stroke="${suit.color}"/>`,
    `<path d="M27 27 L29 12 L36 20 L40 10 L44 20 L51 12 L53 27 Z" fill="#c9a24b" stroke="#ffd76a"/>`,
    `<path d="M24 44 Q22 16 40 13 Q58 16 56 44 L50 44 Q52 24 40 22 Q28 24 30 44 Z" fill="${suit.deep}" stroke="${suit.color}" stroke-width="1.6"/>`,
    `<path d="M26 28 Q40 16 54 28 L54 32 Q40 24 26 32 Z" fill="#a33c14"/><path d="M54 30 q8 4 6 14 l-6 -3 Z" fill="#a33c14"/>`,
    `<path d="M27 28 Q40 15 53 28 L53 31 L27 31 Z" fill="${SIL}" stroke="${suit.color}"/><path d="M50 20 Q62 8 66 12 Q58 22 51 25 Z" fill="${suit.color}"/>`,
    `<path d="M27 30 Q40 15 53 30 L53 33 L27 33 Z" fill="#5a6470" stroke="#c9d4dc"/><path d="M27 26 Q14 20 13 8 Q24 12 29 20 Z M53 26 Q66 20 67 8 Q56 12 51 20 Z" fill="#e8dcb8"/>`,
  ];
  const beard = i % 3 === 0
    ? `<path d="M30 44 Q40 62 50 44 Q48 56 40 58 Q32 56 30 44 Z" fill="${i % 2 ? '#3a2a1c' : '#cfd6da'}"/>`
    : i % 3 === 1
      ? `<path d="M33 47 Q40 51 47 47 L46 52 Q40 55 34 52 Z" fill="#2c2016"/>` : '';
  const patch = i % 5 === 2
    ? `<path d="M27 30 L54 42" stroke="${SIL}" stroke-width="2.4"/><circle cx="46" cy="39" r="5" fill="${SIL}"/>` : '';
  const rays = Array.from({ length: 8 }, (_, k) => {
    const a = (k * Math.PI) / 4 + (i % 4) * 0.2;
    return `<path d="M40 42 L${40 + Math.cos(a) * 42} ${42 + Math.sin(a) * 42}" stroke="${suit.color}" stroke-width="5" opacity="0.16"/>`;
  }).join('');
  return `<svg class="captain-scene" viewBox="0 0 80 80" aria-hidden="true">
    <defs><radialGradient id="${gid}" cx="0.5" cy="0.38" r="0.85">
      <stop offset="0" stop-color="${suit.deep}"/><stop offset="1" stop-color="#04161f"/>
    </radialGradient></defs>
    <rect width="80" height="80" fill="url(#${gid})"/>${rays}
    <path d="M12 80 Q16 58 40 56 Q64 58 68 80 Z" fill="${suit.deep}" stroke="${suit.color}" stroke-width="1.8"/>
    <path d="M32 57 L40 68 L48 57 L44 80 L36 80 Z" fill="#f3e9cf"/>
    <circle cx="40" cy="40" r="14" fill="${skin}"/>
    ${beard}
    <circle cx="34.5" cy="39" r="1.9" fill="${SIL}"/><circle cx="45.5" cy="39" r="1.9" fill="${SIL}"/>
    <path d="M35 47 Q40 50 45 47" fill="none" stroke="${SIL}" stroke-width="1.7" stroke-linecap="round"/>
    ${patch}${hats[hatKind]}
    <circle cx="40" cy="71" r="6.4" fill="#0a2e3d" stroke="#ffd76a" stroke-width="1.6"/>
    <text x="40" y="75.4" text-anchor="middle" font-size="9.5" fill="#ffd76a">${captain.sigil}</text>
  </svg>`;
}

// Relic illustration by noun, tinted by adjective.
export function relicArtSvg(relic) {
  const noun = relic.name.split(' ')[1];
  const tints = ['#ffd76a', '#7ef0e2', '#ff9a3d', '#c9a7ff', '#7ee787', '#f3e9cf'];
  const tint = tints[relic.index % tints.length];
  const gid = gradId('rg');
  const shapes = {
    Compass: `<circle cx="40" cy="32" r="24" fill="#0a2e3d" stroke="${tint}" stroke-width="3"/>
      <path d="M40 12 L46 32 L40 52 L34 32 Z" fill="${tint}"/><path d="M20 32 L40 26 L60 32 L40 38 Z" fill="#f3e9cf" opacity="0.85"/>
      <circle cx="40" cy="32" r="4" fill="#ff7a3d"/>`,
    Bell: `<path d="M40 10 Q56 16 56 38 L62 48 L18 48 L24 38 Q24 16 40 10 Z" fill="${tint}" stroke="#6e4d10" stroke-width="2"/>
      <circle cx="40" cy="54" r="5.5" fill="#ff7a3d"/><path d="M28 30 Q40 24 52 30" fill="none" stroke="#6e4d10" stroke-width="2.4"/>`,
    Anchor: `<circle cx="40" cy="13" r="6" fill="none" stroke="${tint}" stroke-width="4"/>
      <path d="M40 19 L40 54 M24 28 L56 28" stroke="${tint}" stroke-width="5" stroke-linecap="round"/>
      <path d="M16 40 Q18 58 40 58 Q62 58 64 40 M16 40 L12 50 M16 40 L26 42 M64 40 L68 50 M64 40 L54 42" fill="none" stroke="${tint}" stroke-width="5" stroke-linecap="round"/>`,
    Lantern: `<path d="M32 12 L48 12 L52 52 L28 52 Z" fill="#0a2e3d" stroke="${tint}" stroke-width="3"/>
      <circle cx="40" cy="33" r="10" fill="#ffd76a"/><circle cx="40" cy="33" r="16" fill="#ffd76a" opacity="0.25"/>
      <path d="M34 12 Q40 4 46 12 M26 52 L54 52 L56 58 L24 58 Z" fill="${tint}"/>`,
    Key: `<circle cx="26" cy="32" r="13" fill="none" stroke="${tint}" stroke-width="6"/>
      <path d="M37 32 L68 32 M58 32 L58 44 M68 32 L68 48" stroke="${tint}" stroke-width="6" stroke-linecap="round"/>`,
    Mirror: `<ellipse cx="40" cy="28" rx="19" ry="23" fill="#bfe6e0" stroke="${tint}" stroke-width="4"/>
      <path d="M30 16 Q40 34 50 42" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.8" stroke-linecap="round"/>
      <path d="M40 51 L40 60" stroke="${tint}" stroke-width="6" stroke-linecap="round"/>`,
  };
  return `<svg class="relic-scene" viewBox="0 0 80 64" aria-hidden="true">
    <defs><radialGradient id="${gid}" cx="0.5" cy="0.45" r="0.8">
      <stop offset="0" stop-color="#12455c"/><stop offset="1" stop-color="#04161f"/>
    </radialGradient></defs>
    <rect width="80" height="64" fill="url(#${gid})"/>
    ${stars(relic.index * 7919 + 13, 7, '#fff3d6')}
    ${shapes[noun] ?? shapes.Compass}
  </svg>`;
}

// The great compass disc behind the twin draft: four suit quadrants that
// rotate with the table, ash pips banked in each quadrant, and the tide
// arrow pointing at the slot it currently blesses.
export function compassDiscSvg(state) {
  const suits = ['tide', 'ember', 'root', 'gale'];
  const quads = suits.map((id, k) => {
    const suit = SUIT_BY_ID[id];
    const a0 = (k * 90 - 45 + state.tideDir * 90) * (Math.PI / 180);
    const a1 = a0 + Math.PI / 2;
    const x0 = 100 + Math.cos(a0) * 92; const y0 = 100 + Math.sin(a0) * 92;
    const x1 = 100 + Math.cos(a1) * 92; const y1 = 100 + Math.sin(a1) * 92;
    const mid = a0 + Math.PI / 4;
    const lx = 100 + Math.cos(mid) * 68; const ly = 100 + Math.sin(mid) * 68;
    const ash = state.ash[id];
    const pips = Array.from({ length: 3 }, (_, p) => {
      const pa = mid + (p - 1) * 0.24;
      const px = 100 + Math.cos(pa) * 50; const py = 100 + Math.sin(pa) * 50;
      return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.6" fill="${p < ash ? '#ffb52e' : 'none'}" stroke="#ffb52e" stroke-width="1.6" opacity="${p < ash ? 1 : 0.45}"/>`;
    }).join('');
    return `<path d="M100 100 L${x0.toFixed(1)} ${y0.toFixed(1)} A92 92 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z" fill="${suit.deep}" stroke="${suit.color}" stroke-width="2"/>
      <text x="${lx.toFixed(1)}" y="${(ly + 7).toFixed(1)}" text-anchor="middle" font-size="21" fill="${suit.color}">${suit.glyph}</text>${pips}`;
  }).join('');
  const arrowAngle = state.tideDir * 90 - 90;
  const ticks = Array.from({ length: 24 }, (_, k) => {
    const a = (k * 15 * Math.PI) / 180;
    const r0 = k % 6 === 0 ? 84 : 88;
    return `<path d="M${100 + Math.cos(a) * r0} ${100 + Math.sin(a) * r0} L${100 + Math.cos(a) * 94} ${100 + Math.sin(a) * 94}" stroke="#c9a24b" stroke-width="${k % 6 === 0 ? 3 : 1.4}"/>`;
  }).join('');
  return `<svg class="compass-disc" viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="97" fill="#04161f" stroke="#c9a24b" stroke-width="3"/>
    ${quads}${ticks}
    <g transform="rotate(${arrowAngle} 100 100)">
      <path d="M100 14 L114 58 L103 52 L103 92 L97 92 L97 52 L86 58 Z" fill="#ffd76a" stroke="#6e4d10" stroke-width="1.6"/>
    </g>
    <circle cx="100" cy="100" r="17" fill="#0a2e3d" stroke="#ffd76a" stroke-width="2.4"/>
    <text x="100" y="107" text-anchor="middle" font-size="17" fill="#ffd76a">⟳</text>
  </svg>`;
}

// Wide harbour scene for title and end screens: the turning table as an
// island, lighthouse, houses, a ship riding the swell.
export function harborSceneSvg(mood = 'night') {
  const gid = gradId('hg');
  const sky = mood === 'dawn' ? ['#3a2a4a', '#a34a2a', '#ffb52e']
    : mood === 'wreck' ? ['#1c1426', '#3a2030', '#6e2a22']
      : ['#06283a', '#0b4f5c', '#12707c'];
  const houses = [150, 338].map((x, i) =>
    `<path d="M${x} 122 L${x} 102 L${x + 15} 91 L${x + 30} 102 L${x + 30} 122 Z" fill="${SIL}"/>
     <rect x="${x + 11}" y="107" width="8" height="10" fill="#ffd76a" opacity="${0.75 + (i % 2) * 0.25}"/>`).join('');
  return `<svg class="harbor-scene" viewBox="0 0 520 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${sky[0]}"/><stop offset="0.62" stop-color="${sky[1]}"/>
      <stop offset="1" stop-color="${sky[2]}"/></linearGradient></defs>
    <rect width="520" height="170" fill="url(#${gid})"/>
    ${stars(424243, 26, '#fff3d6')}
    <circle cx="448" cy="52" r="22" fill="#ffe9a8"/><circle cx="439" cy="47" r="19" fill="${sky[0]}" opacity="0.5"/>
    ${birds(98765, 5, '#dff6f1')}
    <path d="M0 138 Q90 124 190 134 T400 132 T560 130 L560 170 L0 170 Z" fill="#04161f" opacity="0.9"/>
    <ellipse cx="260" cy="124" rx="152" ry="27" fill="#07222f" stroke="#c9a24b" stroke-width="2.4"/>
    <ellipse cx="260" cy="119" rx="118" ry="21" fill="#0b3547" stroke="#27e0d4" stroke-width="1.6" opacity="0.95"/>
    <path d="M260 99 L260 140 M142 119 L378 119" stroke="#c9a24b" stroke-width="1.6" opacity="0.7"/>
    <text x="260" y="110" text-anchor="middle" font-size="15" fill="#27e0d4">≋</text>
    <text x="350" y="124" text-anchor="middle" font-size="15" fill="#ff9a3d">♨</text>
    <text x="260" y="137" text-anchor="middle" font-size="15" fill="#7ee787">♧</text>
    <text x="170" y="124" text-anchor="middle" font-size="15" fill="#c9a7ff">≫</text>
    <path d="M260 119 L308 106 L297 119 L308 132 Z" fill="#ffd76a"/>
    ${houses}
    <path d="M236 122 L243 66 L257 66 L264 122 Z" fill="${SIL}"/>
    <path d="M240 92 L260 92 L261 103 L239 103 Z" fill="#27e0d4" opacity="0.8"/>
    <rect x="240" y="53" width="20" height="14" fill="${SIL}"/><circle cx="250" cy="60" r="5.5" fill="#ffd76a"/>
    <path d="M256 55 L372 34 L372 78 L256 66 Z" fill="#ffd76a" opacity="0.22"/>
    <path d="M245 53 L250 42 L255 53 Z" fill="#ff7a3d"/>
    <g transform="translate(34 62) scale(0.95)">${subject(0, SUIT_BY_ID.tide, 1)}</g>
    <g transform="translate(398 66) scale(0.82)">${subject(mood === 'wreck' ? 3 : 1, SUIT_BY_ID.ember, 1)}</g>
    <path d="M0 150 Q60 140 130 150 T270 150 T410 148 T560 150" fill="none" stroke="#27e0d4" stroke-width="3" opacity="0.65"/>
    <path d="M0 161 Q70 153 150 161 T310 161 T560 159" fill="none" stroke="#7ef0e2" stroke-width="2.4" opacity="0.5"/>
  </svg>`;
}
