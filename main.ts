import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// Pure-Node raster illustration: retro-futuristic night-shift mission patch.
const W = 1024, H = 1024;
const buf = new Uint8Array(W * H * 3);
const C = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function px(x, y, c, a = 1) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] += (c[0] - buf[i]) * a; buf[i + 1] += (c[1] - buf[i + 1]) * a; buf[i + 2] += (c[2] - buf[i + 2]) * a;
}
function rect(x, y, w, h, c, a = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, c, a); }
function ell(cx, cy, rx, ry, c, a = 1) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) px(x, y, c, a);
    }
}
function ring(cx, cy, rx, ry, t, c, a = 1) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, v = dx * dx + dy * dy;
      const ix = (x - cx) / Math.max(1, rx - t), iy = (y - cy) / Math.max(1, ry - t);
      if (v <= 1 && ix * ix + iy * iy >= 1) px(x, y, c, a);
    }
}
function line(x1, y1, x2, y2, t, c, a = 1) {
  const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
  for (let i = 0; i <= n; i++) ell(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, t / 2, t / 2, c, a);
}
function poly(pts, c, a = 1) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) px(x, y, c, a);
    }
}
function rrect(x, y, w, h, r, c, a = 1) {
  rect(x + r, y, w - 2 * r, h, c, a); rect(x, y + r, w, h - 2 * r, c, a);
  ell(x + r, y + r, r, r, c, a); ell(x + w - r, y + r, r, r, c, a);
  ell(x + r, y + h - r, r, r, c, a); ell(x + w - r, y + h - r, r, r, c, a);
}
function grad(top, bottom) {
  const t = C(top), b = C(bottom);
  for (let y = 0; y < H; y++) rect(0, y, W, 1, t.map((v, i) => Math.round(v + (b[i] - v) * y / H)));
}
function star(cx, cy, r, c, a = 1) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const t = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
    pts.push([cx + Math.cos(t) * rad, cy + Math.sin(t) * rad]);
  }
  poly(pts, c, a);
}
const FONT = {
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],D:[30,17,17,17,17,17,30],
  E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[14,17,16,23,17,17,15],H:[17,17,17,31,17,17,17],
  I:[14,4,4,4,4,4,14],J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],
  Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],
  U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,10,4,4,4,10,17],
  Y:[17,10,4,4,4,4,4],Z:[31,1,2,4,8,16,31],"0":[14,17,19,21,25,17,14],"1":[4,12,4,4,4,4,14],
  "2":[14,17,1,2,4,8,31],"3":[30,1,1,14,1,1,30],"4":[2,6,10,18,31,2,2],"5":[31,16,30,1,1,17,14],
  "6":[14,16,16,30,17,17,14],"7":[31,1,2,4,8,8,8],"8":[14,17,17,14,17,17,14],"9":[14,17,17,15,1,1,14],
  ":":[0,4,0,0,0,4,0],"-":[0,0,0,31,0,0,0],"!":[4,4,4,4,4,0,4]," ":[0,0,0,0,0,0,0]
};
function text(str, cx, y, scale, c) {
  let x = cx - str.length * 6 * scale / 2;
  for (const ch of str.toUpperCase()) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++)
      if (g[r] & (16 >> col)) rect(x + col * scale, y + r * scale, scale, scale, c);
    x += 6 * scale;
  }
}
function arcText(str, cx, cy, radius, scale, c) {
  const span = str.length * 0.138;
  [...str].forEach((ch, i) => {
    const ang = -Math.PI / 2 - span / 2 + span * (str.length === 1 ? 0.5 : i / (str.length - 1));
    text(ch, cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius - 3.5 * scale, scale, c);
  });
}
function save() {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) Buffer.from(buf.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  const table = [];
  for (let n = 0; n < 256; n++) { let v = n; for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1; table[n] = v >>> 0; }
  const crc = (b) => { let v = 0xffffffff; for (const x of b) v = table[(v ^ x) & 255] ^ (v >>> 8); return (v ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
  const outDir = process.env.OUTPUT_DIR || "/output";
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, "entry.png");
  writeFileSync(file, png); chmodSync(file, 0o644);
  console.log(`wrote ${file} ${W}x${H} ${png.length} bytes`);
}

// ---- deep-space backdrop ----
grad("#0a0f24", "#1d2b52");
let seed = 42;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let i = 0; i < 220; i++) {
  const x = rnd() * W, y = rnd() * H, r = rnd() * 2.4 + 0.8;
  ell(x, y, r, r, C("#ffffff"), 0.35 + rnd() * 0.6);
}
for (const [sx, sy, sr] of [[96, 130, 20], [928, 110, 24], [84, 900, 18], [940, 892, 22]])
  star(sx, sy, sr, C("#ffd94d"), 0.9);

// ---- the patch ----
const CX = 512, CY = 500, R = 438;
ell(CX, CY + 14, R + 6, R + 6, C("#05081a"), 0.55);                 // drop shadow
ell(CX, CY, R, R, C("#f4ead2"));                                    // cream rim
ell(CX, CY, R - 34, R - 34, C("#16265c"));                          // night field
for (let i = 0; i < 72; i++) {                                      // stitched border
  const t = i / 72 * Math.PI * 2;
  ell(CX + Math.cos(t) * (R - 17), CY + Math.sin(t) * (R - 17), 7, 7, C("#e4572e"));
}
// retro sunset bands, clipped to the inner circle by chord width
const bands = ["#f2a03d", "#e4572e", "#c93b5e", "#7b2d6b"];
bands.forEach((col, i) => {
  const y0 = 690 + i * 52;
  for (let y = y0; y < y0 + 34; y++) {
    const dy = y - CY, half = Math.sqrt(Math.max(0, (R - 34) ** 2 - dy * dy));
    rect(CX - half, y, half * 2, 1, C(col));
  }
});
// stars + crescent moon inside the patch
for (let i = 0; i < 90; i++) {
  const t = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * (R - 70);
  const x = CX + Math.cos(t) * d, y = CY + Math.sin(t) * d;
  if (y < 660) ell(x, y, 2.6, 2.6, C("#ffffff"), 0.85);
}
ell(812, 330, 52, 52, C("#ffd94d"));
ell(842, 312, 45, 45, C("#16265c"));
star(212, 432, 24, C("#ffffff"));
star(196, 252, 16, C("#ffd94d"));
// orbit ring sweeping behind the operator
for (let i = 0; i <= 160; i++) {
  const t = i / 160 * Math.PI * 2;
  const x0 = Math.cos(t) * 352, y0 = Math.sin(t) * 118;
  const x = CX + x0 * Math.cos(-0.32) - y0 * Math.sin(-0.32);
  const y = 486 + x0 * Math.sin(-0.32) + y0 * Math.cos(-0.32);
  if (Math.hypot(x - CX, y - CY) < R - 48) ell(x, y, 6, 6, C("#7fe3ff"), 0.9);
}
ell(196, 612, 30, 30, C("#e76f9a"));                                // little planet on orbit
ring(196, 612, 52, 16, 7, C("#ffd94d"));

// ---- operator: helmet, visor, headset, shoulders ----
poly([[300, 812], [352, 668], [672, 668], [724, 812]], C("#0f3d4a"));   // shoulders / suit
poly([[300, 812], [352, 668], [430, 668], [404, 812]], C("#14606e"));
rrect(438, 700, 148, 92, 18, C("#0a2a36"));                              // chest console
for (let i = 0; i < 3; i++) ell(472 + i * 40, 730, 11, 11, C(["#7fe3ff", "#ffd94d", "#e4572e"][i]));
rect(462, 756, 100, 12, C("#7fe3ff"));
ell(CX, 486, 196, 196, C("#f4ead2"));                                    // helmet shell
ell(CX, 486, 196, 196, C("#ffffff"), 0.18);
ring(CX, 486, 196, 196, 10, C("#e4572e"));
ell(CX, 492, 154, 140, C("#0d1b33"));                                    // visor
ell(CX - 58, 420, 62, 34, C("#7fe3ff"), 0.28);                           // glass glint
ell(452, 486, 30, 42, C("#7fe3ff"));                                     // glowing eyes
ell(572, 486, 30, 42, C("#7fe3ff"));
ell(442, 468, 9, 13, C("#ffffff"));
ell(562, 468, 9, 13, C("#ffffff"));
for (let i = 0; i <= 20; i++) {                                          // calm smile
  const t = i / 20, ang = Math.PI * (0.18 + 0.64 * t);
  ell(CX + Math.cos(ang) * 46, 540 + Math.sin(ang) * 30, 6.5, 6.5, C("#7fe3ff"));
}
ell(404, 548, 24, 14, C("#e76f9a"), 0.75);
ell(620, 548, 24, 14, C("#e76f9a"), 0.75);
for (let i = 0; i <= 40; i++) {                                          // headset band
  const t = Math.PI * (1.08 + 0.84 * i / 40);
  ell(CX + Math.cos(t) * 178, 486 + Math.sin(t) * 178, 11, 11, C("#e4572e"));
}
rrect(292, 452, 52, 104, 22, C("#e4572e"));                              // ear cups
rrect(680, 452, 52, 104, 22, C("#e4572e"));
ell(318, 504, 15, 15, C("#ffd94d"));
ell(706, 504, 15, 15, C("#ffd94d"));
line(706, 548, 622, 592, 11, C("#e4572e"));                              // mic boom
ell(614, 594, 15, 15, C("#ffd94d"));
line(612, 330, 652, 272, 10, C("#f4ead2"));                              // antenna
star(658, 260, 20, C("#ffd94d"));
rect(430, 656, 164, 26, C("#e4572e"));                                   // neck ring

// ---- lettering: arched top, ribbon banner bottom ----
arcText("NIGHT SHIFT", CX, CY, 352, 8, C("#0a0f24"));
arcText("NIGHT SHIFT", CX, CY - 4, 352, 8, C("#ffd94d"));
poly([[176, 806], [252, 778], [252, 884], [176, 856], [212, 831]], C("#a83a1c")); // ribbon folds
poly([[848, 806], [772, 778], [772, 884], [848, 856], [812, 831]], C("#a83a1c"));
rrect(238, 772, 548, 112, 20, C("#e4572e"));
rrect(238, 772, 548, 112, 20, C("#ffffff"), 0.12);
text("OPERATOR", CX, 788, 8, C("#fff6e3"));
text("AUTONOMOUS - 03:00", CX, 850, 3, C("#ffe9c9"));
star(268, 724, 20, C("#ffd94d"));
star(756, 724, 20, C("#ffd94d"));
save();
