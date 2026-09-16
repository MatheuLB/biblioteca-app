const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const db = require('../db');
const { generateFichaPdf } = require('../pdf');

const TEMAS = [
  { key: 'romance', label: 'Romance' },
  { key: 'aventura', label: 'Aventura' },
  { key: 'religiao', label: 'Religião' },
  { key: 'fantasia', label: 'Fantasia' },
  { key: 'ficcao_cientifica', label: 'Ficção científica' },
  { key: 'misterio_suspense', label: 'Mistério e suspense' },
  { key: 'ficcao_historica', label: 'Ficção histórica' },
  { key: 'terror', label: 'Terror' },
];

const uploadsDir = path.join(__dirname, '..', 'uploads', 'covers');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, crypto.randomBytes(16).toString('hex') + ext);
  },
});

const ALLOWED_EXT = ['.png', '.jpg', '.jpeg', '.webp'];
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) {
      return cb(new Error('Formato de imagem não suportado.'));
    }
    cb(null, true);
  },
});

function parseTemas(body) {
  const selected = TEMAS.filter((t) => body[`tema_${t.key}`] === 'on').map((t) => t.key);
  return JSON.stringify(selected);
}

function sanitizeNomeFicha(nome) {
  return String(nome || '').trim().slice(0, 120);
}

// Garante que a avaliação sempre fique entre 0 e 5. Sem isso, um valor fora
// da faixa (ex: enviado manualmente, sem passar pelos radios do form) quebra
// '★'.repeat(avaliacao) nas views com um RangeError quando o número é negativo.
function parseRating(value) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(5, n));
}

// parseInt(...) || null trocava "0" (0 páginas, um valor válido) por null,
// porque 0 é falsy em JS. Aqui checamos explicitamente NaN/negativo.
function parseNumeroPaginas(value) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n) || n < 0) return null;
  return n;
}

// Remove um arquivo de capa recém-enviado quando a validação do restante do
// formulário falha, para não deixar arquivos órfãos acumulando em disco.
function removeUploadedFile(file) {
  if (!file) return;
  fs.unlink(file.path, () => {});
}

// Listagem (dashboard / "pasta" de fichas)
router.get('/', (req, res) => {
  const fichas = db.prepare('SELECT * FROM fichas ORDER BY updated_at DESC').all();
  res.render('dashboard', { fichas });
});

// Form nova ficha
router.get('/fichas/novo', (req, res) => {
  res.render('ficha_form', { ficha: null, temas: TEMAS, selectedTemas: [], error: null });
});

// Criar ficha
router.post('/fichas', upload.single('capa'), (req, res) => {
  const nomeFicha = sanitizeNomeFicha(req.body.nome_ficha);
  if (!nomeFicha) {
    removeUploadedFile(req.file);
    return res.status(400).render('ficha_form', {
      ficha: null,
      temas: TEMAS,
      selectedTemas: [],
      error: 'Dê um nome para a ficha.',
    });
  }

  const capaPath = req.file ? `/uploads/covers/${req.file.filename}` : null;

  db.prepare(`
    INSERT INTO fichas (
      nome_ficha, titulo, autor, editora, avaliacao, numero_paginas, tipo,
      temas, inicio_leitura, termino_leitura, frase_favorita, personagens, criticas, capa_path
    ) VALUES (@nome_ficha, @titulo, @autor, @editora, @avaliacao, @numero_paginas, @tipo,
      @temas, @inicio_leitura, @termino_leitura, @frase_favorita, @personagens, @criticas, @capa_path)
  `).run({
    nome_ficha: nomeFicha,
    titulo: req.body.titulo || '',
    autor: req.body.autor || '',
    editora: req.body.editora || '',
    avaliacao: parseRating(req.body.avaliacao),
    numero_paginas: parseNumeroPaginas(req.body.numero_paginas),
    tipo: req.body.tipo || '',
    temas: parseTemas(req.body),
    inicio_leitura: req.body.inicio_leitura || '',
    termino_leitura: req.body.termino_leitura || '',
    frase_favorita: req.body.frase_favorita || '',
    personagens: req.body.personagens || '',
    criticas: req.body.criticas || '',
    capa_path: capaPath,
  });

  res.redirect('/');
});

// Ver ficha
router.get('/fichas/:id', (req, res) => {
  const ficha = db.prepare('SELECT * FROM fichas WHERE id = ?').get(req.params.id);
  if (!ficha) return res.status(404).send('Ficha não encontrada.');
  ficha.temasSelecionados = JSON.parse(ficha.temas || '[]');
  res.render('ficha_view', { ficha, temas: TEMAS });
});

// Form editar
router.get('/fichas/:id/editar', (req, res) => {
  const ficha = db.prepare('SELECT * FROM fichas WHERE id = ?').get(req.params.id);
  if (!ficha) return res.status(404).send('Ficha não encontrada.');
  const selectedTemas = JSON.parse(ficha.temas || '[]');
  res.render('ficha_form', { ficha, temas: TEMAS, selectedTemas, error: null });
});

// Atualizar ficha
router.post('/fichas/:id', upload.single('capa'), (req, res) => {
  const ficha = db.prepare('SELECT * FROM fichas WHERE id = ?').get(req.params.id);
  if (!ficha) {
    removeUploadedFile(req.file);
    return res.status(404).send('Ficha não encontrada.');
  }

  const nomeFicha = sanitizeNomeFicha(req.body.nome_ficha);
  if (!nomeFicha) {
    removeUploadedFile(req.file);
    return res.status(400).render('ficha_form', {
      ficha,
      temas: TEMAS,
      selectedTemas: JSON.parse(ficha.temas || '[]'),
      error: 'Dê um nome para a ficha.',
    });
  }

  let capaPath = ficha.capa_path;
  if (req.file) {
    if (ficha.capa_path) {
      const oldFile = path.join(__dirname, '..', ficha.capa_path);
      fs.unlink(oldFile, () => {});
    }
    capaPath = `/uploads/covers/${req.file.filename}`;
  }

  db.prepare(`
    UPDATE fichas SET
      nome_ficha = @nome_ficha, titulo = @titulo, autor = @autor, editora = @editora,
      avaliacao = @avaliacao, numero_paginas = @numero_paginas, tipo = @tipo, temas = @temas,
      inicio_leitura = @inicio_leitura, termino_leitura = @termino_leitura,
      frase_favorita = @frase_favorita, personagens = @personagens, criticas = @criticas,
      capa_path = @capa_path, updated_at = datetime('now')
    WHERE id = @id
  `).run({
    id: ficha.id,
    nome_ficha: nomeFicha,
    titulo: req.body.titulo || '',
    autor: req.body.autor || '',
    editora: req.body.editora || '',
    avaliacao: parseRating(req.body.avaliacao),
    numero_paginas: parseNumeroPaginas(req.body.numero_paginas),
    tipo: req.body.tipo || '',
    temas: parseTemas(req.body),
    inicio_leitura: req.body.inicio_leitura || '',
    termino_leitura: req.body.termino_leitura || '',
    frase_favorita: req.body.frase_favorita || '',
    personagens: req.body.personagens || '',
    criticas: req.body.criticas || '',
    capa_path: capaPath,
  });

  res.redirect(`/fichas/${ficha.id}`);
});

// Excluir ficha
router.post('/fichas/:id/excluir', (req, res) => {
  const ficha = db.prepare('SELECT * FROM fichas WHERE id = ?').get(req.params.id);
  if (!ficha) return res.status(404).send('Ficha não encontrada.');
  if (ficha.capa_path) {
    const file = path.join(__dirname, '..', ficha.capa_path);
    fs.unlink(file, () => {});
  }
  db.prepare('DELETE FROM fichas WHERE id = ?').run(ficha.id);
  res.redirect('/');
});

// Exportar PDF
router.get('/fichas/:id/pdf', (req, res) => {
  const ficha = db.prepare('SELECT * FROM fichas WHERE id = ?').get(req.params.id);
  if (!ficha) return res.status(404).send('Ficha não encontrada.');
  ficha.temasSelecionados = JSON.parse(ficha.temas || '[]');

  const filename = `ficha-${ficha.nome_ficha.replace(/[^a-z0-9-_]+/gi, '_')}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const doc = generateFichaPdf(ficha, TEMAS);
  doc.pipe(res);
  doc.end();
});

module.exports = router;
