// Draws the app icons. Run "npm run icons" after changing the artwork.
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>
<linearGradient id="s" x2="0" y2="1"><stop stop-color="#141b47"/><stop offset=".45" stop-color="#4b4a8f"/><stop offset=".72" stop-color="#f0866a"/></linearGradient>
<radialGradient id="g"><stop stop-color="#ffd98a" stop-opacity=".9"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient></defs>
<rect width="512" height="512" fill="url(#s)"/><circle cx="256" cy="338" r="210" fill="url(#g)"/><circle cx="256" cy="338" r="92" fill="#ffe3a3"/>
<path d="M0 352Q256 316 512 352V512H0z" fill="#0c1130"/></svg>`;
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path d="M20 62a28 28 0 0 1 56 0zM8 70h80v8H8zM44 10h8v14h-8z" fill="#fff"/></svg>`;

for (const [name, size] of [["icon-192", 192], ["icon-512", 512]]) {
  await sharp(Buffer.from(art)).resize(size).png().toFile(`public/${name}.png`);
}
await sharp(Buffer.from(art)).resize(180).png().toFile("app/apple-icon.png");
await sharp(Buffer.from(badge)).png().toFile("public/badge.png");
writeFileSync("app/icon.svg", art);
