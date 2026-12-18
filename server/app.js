// Yasya sunucusu — cPanel "Setup Node.js App" başlangıç dosyası: app.js
// Bağımlılık yok; Node 22.5+ (yerleşik node:sqlite) gerekir.
const http = require('node:http');
const { config, db } = require('./src/core');
const { handle } = require('./src/http');

db(); // tabloları oluştur
require('./scripts/cleanup').runIfFlagged();
require('./src/routes/social');
require('./src/routes/life');
require('./src/routes/media');
require('./src/routes/together');
require('./src/routes/status');
require('./src/routes/room');
require('./src/routes/memories');
require('./src/routes/activity');
require('./src/routes/care');

const server = http.createServer(handle);
server.listen(config.port, () => console.log(`yasya dinlemede :${config.port}`));
module.exports = server;
