const fs = require('fs');
const path = require('path');
const https = require('https');
const sharp = require('sharp');
const pngToIco = require('png-to-ico');

const SVG_URL =
  'https://raw.githubusercontent.com/simple-icons/simple-icons/13.14.0/icons/soundcloud.svg';

function download(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          download(res.headers.location).then(resolve).catch(reject);
          res.resume();
          return;
        }
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode}`));
          res.resume();
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      })
      .on('error', reject);
  });
}

async function main() {
  const svg = await download(SVG_URL);
  const sizes = [16, 32, 48, 64, 128, 256];
  const pngs = await Promise.all(
    sizes.map((s) => sharp(svg).resize(s, s).png().toBuffer()),
  );
  const ico = await pngToIco(pngs);

  const root = path.join(__dirname, '..');
  const installerDir = path.join(root, 'installer-resources');
  const buildDir = path.join(root, 'build');
  fs.mkdirSync(installerDir, { recursive: true });
  fs.mkdirSync(buildDir, { recursive: true });

  const installerIcon = path.join(installerDir, 'icon.ico');
  fs.writeFileSync(installerIcon, ico);
  const buildIcon = path.join(buildDir, 'icon.ico');
  fs.writeFileSync(buildIcon, ico);
  console.log(
    'Wrote',
    installerIcon,
    '(used by installer, exe, and packaged window icon via extraResources)',
  );
  console.log('Also copied to', buildIcon, 'for optional local use');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
