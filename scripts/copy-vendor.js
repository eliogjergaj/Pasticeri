// Copies the browser libraries (three.js, chart.js) into public/vendor so Vercel can serve them
// as static files. Locally server.js serves them straight from node_modules.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const copy = (from, to) => fs.cpSync(path.join(root, from), path.join(root, 'public', 'vendor', to), { recursive: true });
copy('node_modules/three/build', 'three/build');
copy('node_modules/three/examples/jsm', 'three/examples/jsm');
copy('node_modules/three/examples/fonts', 'three/examples/fonts');
copy('node_modules/chart.js/dist', '.');
console.log('vendor files copied to public/vendor');
