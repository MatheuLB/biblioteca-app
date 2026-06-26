const bcrypt = require('bcrypt');
const readline = require('readline');
const db = require('../db');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

rl.question('Digite a nova senha de acesso ao site: ', (password) => {
  if (!password || password.length < 6) {
    console.error('A senha precisa ter ao menos 6 caracteres.');
    rl.close();
    process.exit(1);
  }
  const hash = bcrypt.hashSync(password, 12);
  db.prepare(`
    INSERT INTO config (key, value) VALUES ('password_hash', ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(hash);
  console.log('Senha definida com sucesso.');
  rl.close();
  process.exit(0);
});
