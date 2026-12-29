import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

// Use the same transparent wordmark and cream background as the mobile header.
const signature = "public/trouma-signature.png";
const background = "#faf6f0";
await mkdir("public/icons", {recursive:true});

async function render(size, fraction=1) {
  const logo = await sharp(signature).resize({width:Math.round(size*fraction)}).png().toBuffer();
  return sharp({create:{width:size,height:size,channels:3,background}})
    .composite([{input:logo,gravity:"centre"}]).removeAlpha().png().toBuffer();
}
for (const size of [48,180,192,512]) {
  const icon = await render(size);
  await writeFile(`public/icons/trouma-signature-${size}.png`, icon);
  if(size===180) await writeFile("public/apple-touch-icon.png", icon);
}
await writeFile("public/icons/trouma-signature-maskable.png",await render(512,0.86));
// Support older bookmarks that still request the original square PNG URL.
await writeFile("public/trouma-pro.png",await render(1254));
// ICO container with a 48 px PNG for clients using the default favicon URL.
const png = await render(48);
const header = Buffer.alloc(22);
header.writeUInt16LE(1,2);
header.writeUInt16LE(1,4);
header[6]=header[7]=48;
header.writeUInt16LE(1,10);
header.writeUInt16LE(32,12);
header.writeUInt32LE(png.length,14);
header.writeUInt32LE(header.length,18);
await writeFile("public/favicon.ico",Buffer.concat([header,png]));
