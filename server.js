require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const helmet = require('helmet');
const path = require('path');
const crypto = require('crypto');

const { requireAuth } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const fichaRoutes = require('./routes/fichas');

const app = express();
const PORT = process.env.PORT || 3000;

// Se SESSION_SECRET não estiver configurado, geramos um segredo aleatório só
// para esta execução em vez de usar um valor fixo (que ficaria visível no
// código-fonte e permitiria forjar sessões). Isso invalida sessões a cada
// reinício do processo, então configure SESSION_SECRET no .env em produção.
const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) {
  console.warn(
    'AVISO: SESSION_SECRET não definido no .env. Usando um segredo aleatório gerado nesta execução ' +
    '(as sessões existentes serão invalidadas a cada reinício do servidor). Defina SESSION_SECRET no .env.'
  );
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        scriptSrc: ["'self'"],
      },
    },
  })
);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(
  session({
    store: new SQLiteStore({ db: 'sessions.db', dir: path.join(__dirname, 'data') }),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.COOKIE_SECURE === 'true',
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);

app.use('/', authRoutes);
// As capas ficam atrás de login: são conteúdo pessoal da biblioteca, não
// arquivos públicos, então exigimos autenticação antes de servi-las.
app.use('/uploads', requireAuth, express.static(path.join(__dirname, 'uploads')));
app.use('/', requireAuth, fichaRoutes);

app.use((req, res) => {
  res.status(404).send('Página não encontrada.');
});

// Tratamento central de erros: evita vazar stack traces ao cliente e dá uma
// mensagem amigável para erros comuns de upload (multer).
app.use((err, req, res, next) => {
  console.error(err);
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).send('Arquivo de capa muito grande (máximo 8MB). Volte e tente novamente.');
  }
  if (err && err.message === 'Formato de imagem não suportado.') {
    return res.status(400).send('Formato de imagem não suportado. Use PNG, JPG ou WEBP.');
  }
  res.status(500).send('Ocorreu um erro inesperado.');
});

app.listen(PORT, () => {
  console.log(`Biblioteca rodando em http://localhost:${PORT}`);
});
