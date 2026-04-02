const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const rceditExe = path.join(__dirname, '..', 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe');

module.exports = async (context) => {
  if (context.electronPlatformName !== 'win32') {
    return;
  }
  const productFilename = context.packager.appInfo.productFilename;
  const exe = path.join(context.appOutDir, `${productFilename}.exe`);
  const icon = path.resolve(__dirname, '..', 'installer-resources', 'icon.ico');

  if (!fs.existsSync(exe) || !fs.existsSync(icon) || !fs.existsSync(rceditExe)) {
    return;
  }

  const displayName = context.packager.appInfo.productName;
  const result = spawnSync(rceditExe, [
    exe,
    '--set-icon',
    icon,
    '--set-version-string',
    'FileDescription',
    displayName,
    '--set-version-string',
    'ProductName',
    displayName,
    '--set-version-string',
    'InternalName',
    displayName,
  ], {
    encoding: 'utf8',
    windowsHide: true,
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`rcedit failed (${result.status}): ${result.stderr || result.stdout || ''}`.trim());
  }
};
