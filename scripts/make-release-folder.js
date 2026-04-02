const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const productName = pkg.build.productName;

const distDir = path.join(root, 'dist');
const releaseDir = path.join(root, 'release');

const setupName = `${productName} Setup ${version}.exe`;
const setupSrc = path.join(distDir, setupName);

const readme = `SoundCloud Desktop — установка
Версия ${version}

Запустите "${setupName}" и пройдите шаги мастера. При необходимости можно выбрать папку установки; ярлыки создаются автоматически.

Один файл — только установщик (без отдельной portable-сборки).

Требования: Windows 64-bit.

Если файла нет — на машине разработчика: npm run release
Файл для пользователей обычно выкладывают в раздел Releases на GitHub (не хранят .exe внутри самого репозитория).
`.trim();

function main() {
  if (!fs.existsSync(setupSrc)) {
    console.error(`Не найден файл:\n  ${setupSrc}\n\nСначала выполните: npm run dist`);
    process.exit(1);
  }

  fs.mkdirSync(releaseDir, { recursive: true });

  for (const name of fs.readdirSync(releaseDir)) {
    if (name.endsWith('.exe')) {
      fs.unlinkSync(path.join(releaseDir, name));
    }
  }

  fs.copyFileSync(setupSrc, path.join(releaseDir, setupName));

  fs.writeFileSync(path.join(releaseDir, 'УСТАНОВКА.txt'), readme, 'utf8');

  console.log(`Готово: ${releaseDir}`);
  console.log(`  → ${setupName}`);
  console.log('  → УСТАНОВКА.txt');
}

main();
