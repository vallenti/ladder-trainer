// Windows local builds. Keep native output and caches off the system drive.
const fs = require('node:fs');
const { join, resolve } = require('node:path');
const { homedir } = require('node:os');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');

const root = resolve(__dirname, '..');
const home = resolve(process.env.LADFIT_HOME || 'D:\\LadFit');
const app = join(home, 'app');
const sdk = join(home, 'sdk');
const jdk = join(home, 'jdk');
const adb = join(sdk, 'platform-tools', 'adb.exe');
const key = join(homedir(), '.android', 'ladfit-local.jks');
const config = require('../app.json');
const id = config.expo.android.package + '.local';
const apk = join(app, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');

function run(file, args, options = {}) {
  const result = spawnSync(file, args, { stdio: 'inherit', encoding: 'utf8', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(file + ' failed (exit ' + result.status + ').');
  return result.stdout?.trim();
}

function build(abi) {
  if (!['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86'].includes(abi)) {
    throw new Error('Unsupported Android CPU: ' + abi);
  }
  if (!fs.existsSync(join(jdk, 'bin', 'javac.exe')) || !fs.existsSync(join(sdk, 'platforms', 'android-37.0', 'android.jar'))) {
    throw new Error('Missing JDK 21 or Android SDK 37.0 under ' + home + '. See README.');
  }
  // Only sync into our own cache. Never overwrite an existing checkout or a junction.
  const marker = join(app, '.installed');
  if (fs.existsSync(app) && (fs.realpathSync(app).toLowerCase() !== app.toLowerCase() ||
      fs.existsSync(join(app, '.git')) || app.toLowerCase() === root.toLowerCase() ||
      (!fs.existsSync(marker) && fs.readdirSync(app).length))) {
    throw new Error('Choose a dedicated LADFIT_HOME. Refusing to overwrite ' + app);
  }
  const tmp = join(home, 'tmp');
  fs.mkdirSync(tmp, { recursive: true });
  fs.mkdirSync(app, { recursive: true });
  const env = {
    ...process.env, JAVA_HOME: jdk, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk,
    GRADLE_USER_HOME: join(home, 'gradle'), TEMP: tmp, TMP: tmp,
    EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1', CI: '1',
  };
  const local = (file, args, cwd = app) => run(file, args, { cwd, env });
  const lock = fs.readFileSync(join(root, 'package-lock.json'));
  const hash = createHash('sha256').update(lock).digest('hex');
  if (!fs.existsSync(marker)) fs.writeFileSync(marker, '');
  const manifest = fs.readFileSync(join(root, 'package.json'));
  if (fs.readFileSync(marker, 'utf8') !== hash ||
      !fs.existsSync(join(app, 'node_modules', 'expo', 'bin', 'cli'))) {
    fs.copyFileSync(join(root, 'package.json'), join(app, 'package.json'));
    fs.writeFileSync(join(app, 'package-lock.json'), lock);
    local(process.execPath, [process.env.npm_execpath, 'ci', '--prefer-offline', '--no-audit', '--no-fund']);
    fs.writeFileSync(marker, hash);
  }

  // Mirror the two app-owned directories, including deleted files. Never mirror the repo root.
  for (const dir of ['src', 'assets']) {
    const target = join(app, dir);
    if (fs.existsSync(target) && fs.realpathSync(target).toLowerCase() !== target.toLowerCase()) {
      throw new Error('Refusing to mirror into ' + target);
    }
    const result = spawnSync('robocopy.exe', [join(root, dir), join(app, dir), '/MIR', '/XJ', '/R:1', '/W:1', '/NFL', '/NDL', '/NJH', '/NJS', '/NP'], { stdio: 'inherit' });
    if (result.error || result.status === null || result.status >= 8) throw result.error || new Error('Failed to sync ' + dir);
  }
  for (const file of ['index.js', 'babel.config.js', 'tsconfig.json']) {
    fs.copyFileSync(join(root, file), join(app, file));
  }
  config.expo.android.package = id;
  config.expo.name += ' Local';
  env.NODE_ENV = 'production';
  const nativeInputs = createHash('sha256').update(hash).update(manifest).update(JSON.stringify(config));
  for (const asset of fs.readdirSync(join(root, 'assets'), { recursive: true }).sort()) {
    const path = join(root, 'assets', asset);
    if (fs.statSync(path).isFile()) nativeInputs.update(asset).update(fs.readFileSync(path));
  }
  const nativeHash = nativeInputs.digest('hex');
  const nativeMarker = join(app, '.prebuilt');
  if (!fs.existsSync(nativeMarker) || fs.readFileSync(nativeMarker, 'utf8') !== nativeHash ||
      !fs.existsSync(join(app, 'android', 'gradlew.bat'))) {
    fs.writeFileSync(join(app, 'package.json'), manifest);
    fs.writeFileSync(join(app, 'app.json'), JSON.stringify(config, null, 2));
    local(process.execPath, ['node_modules/expo/bin/cli', 'prebuild', '--platform', 'android', '--no-install', '--no-clean']);
    fs.writeFileSync(nativeMarker, nativeHash);
  }

  // Android's Ninja 1.10 cannot open the long generated gesture-handler paths.
  // Override the default in this build's CMake project so CMake hashes long names.
  const gradle = join(app, 'android', 'app', 'build.gradle');
  const cmake = join(app, 'android', 'app', 'CMakeLists.txt');
  const template = join(app, 'node_modules', 'react-native', 'ReactAndroid', 'cmake-utils', 'default-app-setup', 'CMakeLists.txt');
  const cmakeText = fs.readFileSync(template, 'utf8').replace('project(appmodules)',
    'project(appmodules)\nset(CMAKE_OBJECT_PATH_MAX 240)\n' +
    'set_property(GLOBAL PROPERTY JOB_POOLS phone=2)\n' +
    'set(CMAKE_JOB_POOL_COMPILE phone)\nset(CMAKE_JOB_POOL_LINK phone)');
  if (!fs.existsSync(cmake) || fs.readFileSync(cmake, 'utf8') !== cmakeText) fs.writeFileSync(cmake, cmakeText);
  if (!fs.readFileSync(gradle, 'utf8').includes('path file("CMakeLists.txt")')) {
    fs.appendFileSync(gradle, '\nandroid { externalNativeBuild { cmake { path file("CMakeLists.txt") } } }\n');
  }

  // Keep the personal signing key across prebuilds and dependency upgrades.
  if (!fs.existsSync(key)) {
    fs.mkdirSync(join(homedir(), '.android'), { recursive: true });
    local(join(jdk, 'bin', 'keytool.exe'), ['-genkeypair', '-keystore', key, '-storetype', 'JKS',
      '-alias', 'androiddebugkey', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
      '-dname', 'CN=LadFit Local', '-storepass', 'android', '-keypass', 'android']);
  }
  fs.copyFileSync(key, join(app, 'android', 'app', 'debug.keystore'));
  local('cmd.exe', ['/d', '/c', 'gradlew.bat', ':app:assembleRelease',
    '-PreactNativeArchitectures=' + abi, '-Pandroid.enableMinifyInReleaseBuilds=false',
    '--max-workers=2', '--console=plain'], join(app, 'android'));
  if (!fs.existsSync(apk)) throw new Error('Missing APK ' + apk);
  console.log('Standalone APK: ' + apk);
}

function devices() {
  const output = run(adb, ['devices'], { stdio: ['ignore', 'pipe', 'inherit'] });
  return output.split(/\r?\n/).flatMap(line => {
    const match = line.trim().match(/^(\S+)\s+device$/);
    return match && !match[1].startsWith('emulator-') ? [match[1]] : [];
  });
}

function endpoint(value) {
  const match = value.trim().match(/^(\d{1,3}(?:\.\d{1,3}){3}):(\d{1,5})$/);
  if (!match || !require('node:net').isIPv4(match[1]) || +match[2] < 1 || +match[2] > 65535) {
    throw new Error('Use the IP address and port shown by Android, for example 192.168.1.25:37123.');
  }
  return value.trim();
}

async function pair() {
  const reader = require('node:readline/promises').createInterface({ input: process.stdin, output: process.stdout });
  let address;
  try {
    console.log('On Android, open Wireless debugging > Pair device with pairing code.');
    address = await reader.question('Pairing IP address and port: ');
  } finally {
    reader.close();
  }
  run(adb, ['pair', endpoint(address)]);
  console.log('Now run npm run phone. If needed, use the separate connection port on the main Wireless debugging screen.');
}

async function main() {
  const [action, ...extra] = process.argv.slice(2);
  if (process.platform !== 'win32') throw new Error('This local toolchain is configured for Windows.');
  if (extra.length) throw new Error('Expected only one IP:port or device serial.');
  if (action === 'build') return build('arm64-v8a');
  if (!fs.existsSync(adb)) throw new Error('Android platform tools missing under ' + sdk);
  if (action === 'pair') return pair();

  let online = devices();
  let serial = action || process.env.ANDROID_SERIAL;
  if (serial && !online.includes(serial) && serial.includes(':')) {
    run(adb, ['connect', endpoint(serial)]);
    online = devices();
  }
  if (!serial && online.length === 1) serial = online[0];
  if (!serial || !online.includes(serial)) {
    if (online.length) throw new Error('Choose a device with npm run phone -- SERIAL from: ' + online.join(', '));
    throw new Error('No authorized phone. Enable Wireless debugging on the same Wi-Fi and run npm run phone:pair once. If paired, run npm run phone -- IP:PORT using the main Wireless debugging screen.');
  }
  const phone = (...args) => run(adb, ['-s', serial, ...args], { stdio: ['ignore', 'pipe', 'inherit'] });
  const abi = phone('shell', 'getprop', 'ro.product.cpu.abi');
  console.log('Building for ' + serial + ' (' + abi + ')');
  build(abi);
  console.log('Installing LadFit Local. Approve the install on the phone if prompted.');
  const result = phone('install', '-r', apk);
  if (!result.includes('Success')) throw new Error(result);
  const started = phone('shell', 'am', 'start', '-W', '-n', id + '/.MainActivity');
  if (!started.includes('Status: ok')) throw new Error(started);
  console.log('LadFit Local installed and launched.');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
