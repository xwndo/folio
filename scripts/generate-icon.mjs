import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const WIDTH = 160;
const HEIGHT = 160;

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  const crcInput = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function inRoundedRect(x, y, rx, ry, rw, rh, r) {
  if (x < rx || x >= rx + rw || y < ry || y >= ry + rh) return false;
  const cx = Math.min(Math.max(x, rx + r), rx + rw - 1 - r);
  const cy = Math.min(Math.max(y, ry + r), ry + rh - 1 - r);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  const dx = px - (ax + t * vx);
  const dy = py - (ay + t * vy);
  return Math.sqrt(dx * dx + dy * dy);
}

function renderIcon() {
  const stride = WIDTH * 4 + 1;
  const raw = Buffer.alloc(stride * HEIGHT);

  for (let y = 0; y < HEIGHT; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0;
    for (let x = 0; x < WIDTH; x++) {
      const idx = rowStart + 1 + x * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      // Outer rounded badge (indigo-to-slate blue gradient)
      if (inRoundedRect(x, y, 8, 8, 144, 144, 28)) {
        const t = (x + y) / (WIDTH + HEIGHT);
        r = Math.round(30 + t * 28);
        g = Math.round(78 + t * 44);
        b = Math.round(216 + t * 24);
        a = 255;

        // White Book cover (rounded vertical folio book)
        const inBook = inRoundedRect(x, y, 38, 26, 84, 108, 12);
        if (inBook) {
          r = 248;
          g = 250;
          b = 252;

          // Subtle book spine crease on left side
          if (x >= 53 && x <= 57 && y >= 26 && y <= 134) {
            r = 203;
            g = 213;
            b = 225;
          }

          // Top bookmark notch
          if (x >= 96 && x <= 108 && y >= 26 && y <= 46) {
            if (y <= 46 - Math.abs(x - 102) * 0.9) {
              r = 59;
              g = 130;
              b = 246;
            }
          }

          // Bold diagonal navigation arrow (bottom-left -> top-right inside book)
          const onShaft = distToSegment(x, y, 68, 96, 102, 62) <= 5.2;
          const onHeadTop = distToSegment(x, y, 80, 62, 102, 62) <= 5.2;
          const onHeadRight = distToSegment(x, y, 102, 62, 102, 84) <= 5.2;
          if (onShaft || onHeadTop || onHeadRight) {
            r = 37;
            g = 99;
            b = 235;
          }
        }
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(WIDTH, 0);
  ihdr.writeUInt32BE(HEIGHT, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

const outPath = path.resolve("icon.png");
fs.writeFileSync(outPath, renderIcon());
console.log(`Generated ${outPath}`);
