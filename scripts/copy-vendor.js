// Copies the browser libraries (three.js, chart.js) that the site uses into public/vendor.
// The copied files are committed to git, because Vercel serves public/ as it is in the repo.
// Run again after upgrading three or chart.js:  npm run vendor
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const files = {
  'node_modules/three/build/three.module.js': 'three/build/three.module.js',
  'node_modules/three/examples/fonts/helvetiker_bold.typeface.json': 'three/examples/fonts/helvetiker_bold.typeface.json',
  'node_modules/chart.js/dist/chart.umd.min.js': 'chart.umd.min.js',
};
for (const f of ['controls/OrbitControls', 'geometries/RoundedBoxGeometry', 'geometries/TextGeometry', 'loaders/FontLoader',
  'loaders/GLTFLoader', 'environments/RoomEnvironment', 'utils/BufferGeometryUtils']) {
  files[`node_modules/three/examples/jsm/${f}.js`] = `three/examples/jsm/${f}.js`;
}
fs.rmSync(path.join(root, 'public', 'vendor'), { recursive: true, force: true });
for (const [from, to] of Object.entries(files)) {
  const dest = path.join(root, 'public', 'vendor', to);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(root, from), dest);
}
console.log(`copied ${Object.keys(files).length} vendor files to public/vendor`);
