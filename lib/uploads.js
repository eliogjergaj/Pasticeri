// Where uploaded files live. On Vercel the project folder is read-only, so uploads go to /tmp
// (temporary: fine for a demo, but files can disappear between requests/deploys).
const path = require('path');
const UPLOAD_DIR = process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', 'public', 'uploads');
module.exports = { UPLOAD_DIR };
