const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const pngToIco = require('png-to-ico');

async function main() {
  const input = path.normalize(process.argv.slice(2).join(' ').trim());
  if (!input || !fs.existsSync(input)) {
    console.error('Usage: npm run icon:png -- "E:\\папка с пробелом\\icon.png"');
    console.error('       (если в пути есть пробелы — обязательно в кавычках)');
    console.error('       Квадратное PNG/JPG/WebP, лучше от 512×512.');
    if (input) {
      console.error('Файл не найден:', input);
    }
    process.exit(1);
  }

  const buf = fs.readFileSync(input);
  const sizes = [16, 32, 48, 64, 128, 256];
  const pngs = await Promise.all(
    sizes.map((s) => sharp(buf).resize(s, s).png().toBuffer()),
  );
  const ico = await pngToIco(pngs);

  const root = path.join(__dirname, '..');
  const installerIcon = path.join(root, 'installer-resources', 'icon.ico');
  const buildIcon = path.join(root, 'build', 'icon.ico');
  fs.mkdirSync(path.dirname(installerIcon), { recursive: true });
  fs.mkdirSync(path.dirname(buildIcon), { recursive: true });
  fs.writeFileSync(installerIcon, ico);
  fs.writeFileSync(buildIcon, ico);
  console.log('Готово:', installerIcon);
  console.log('Дальше: npm run dist и переустановите приложение.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
