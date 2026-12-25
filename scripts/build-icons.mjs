// Draws every icon of the site from the character's face: `node scripts/build-icons.mjs`.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const FACE = "art/character/face.png";
const BACKGROUND = "#f8d96a"; // --beam in app/globals.css

/** `fill` is the face's share of the width; `radius` the corner radius as a share of the size. */
async function icon(size, { fill = .88, radius = 0 } = {}) {
  // Drawn large first, so the corners and the thin glasses stay smooth in the small sizes.
  const canvas = Math.max(size, 512);
  const face = await sharp(FACE).resize({ width: Math.round(canvas * fill) }).png().toBuffer();
  const tile = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}"><rect width="100%" height="100%" rx="${canvas * radius}" fill="${BACKGROUND}"/></svg>`);
  const drawn = await sharp(tile).composite([{ input: face, gravity: "centre" }]).png().toBuffer();
  return sharp(drawn).resize(size).png({ compressionLevel: 9 }).toBuffer();
}

/** An .ico holding one PNG per size. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const at = 6 + 16 * index;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

const rounded = { fill: .92, radius: .22 };
const small = await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await icon(size, { fill: .96, radius: .22 }) })));
await Promise.all([
  writeFile("app/favicon.ico", ico(small)),
  icon(192, rounded).then((png) => writeFile("app/icon.png", png)),
  // iOS and Android cut the corners themselves. Maskable icons only promise to show the middle 80%.
  icon(180, { fill: .84 }).then((png) => writeFile("app/apple-icon.png", png)),
  icon(192, rounded).then((png) => writeFile("public/icons/icon-192.png", png)),
  icon(512, rounded).then((png) => writeFile("public/icons/icon-512.png", png)),
  icon(512, { fill: .64 }).then((png) => writeFile("public/icons/icon-maskable-512.png", png)),
  // The mark in the site header, at three times its size. Round, like the ends of the header.
  icon(144, { fill: .84, radius: .5 }).then((png) => sharp(png).webp({ quality: 88 }).toFile("public/icons/brand.webp")),
]);
