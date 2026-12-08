// electron-builder afterPack hook: embeds resources/icon.ico in the packaged exe.
// electron-builder's own exe editing (signAndEditExecutable) is off because its winCodeSign
// download needs symlink privileges this machine doesn't have, so rcedit is run directly.
const path = require('node:path')
const rcedit = require('rcedit')

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return
  const exe = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`)
  await rcedit(exe, {
    icon: path.join(__dirname, '..', 'resources', 'icon.ico'),
    'version-string': { ProductName: 'Player Tracker', FileDescription: 'Player Tracker' }
  })
}
