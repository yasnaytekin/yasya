// Eşleştirme kodu üret: node scripts/pair.js [asya|yasin]
// Telefonda uygulama ilk açılınca bu kod girilir, sunucu kalıcı bir token verir. Kod tek kullanımlık.
const crypto = require('node:crypto');
const { run, USERS } = require('../src/core');

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode(user) {
  let c = '';
  for (const b of crypto.randomBytes(6)) c += ALPHA[b % ALPHA.length];
  run('UPDATE users SET pair_code = ? WHERE id = ?', c, user);
  return c;
}
module.exports = { makeCode };

if (require.main === module) {
  const who = process.argv[2] ? [process.argv[2]] : USERS;
  for (const u of who) {
    if (!USERS.includes(u)) { console.error('Kullanıcı asya ya da yasin olmalı'); process.exit(1); }
    console.log(`${u}: ${makeCode(u)}`);
  }
  console.log('Not: yeni kod eski token\'ı iptal etmez; iptal için: UPDATE users SET token_hash = NULL');
}
