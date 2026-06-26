const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'library.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS fichas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome_ficha TEXT NOT NULL,
    titulo TEXT,
    autor TEXT,
    editora TEXT,
    avaliacao INTEGER DEFAULT 0,
    numero_paginas INTEGER,
    tipo TEXT,
    temas TEXT,
    inicio_leitura TEXT,
    termino_leitura TEXT,
    frase_favorita TEXT,
    personagens TEXT,
    criticas TEXT,
    capa_path TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );
`);

module.exports = db;
