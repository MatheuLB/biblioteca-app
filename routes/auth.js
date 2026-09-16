const express = require('express');
const router = express.Router();
const {
  isPasswordSet,
  verifyPassword,
  isRateLimited,
  registerFailedAttempt,
  clearAttempts,
} = require('../middleware/auth');

router.get('/login', (req, res) => {
  if (req.session && req.session.authenticated) {
    return res.redirect('/');
  }
  res.render('login', {
    error: null,
    passwordSet: isPasswordSet(),
  });
});

router.post('/login', async (req, res) => {
  const { password } = req.body;
  const ip = req.ip;

  if (!isPasswordSet()) {
    return res.render('login', {
      error: 'Nenhuma senha configurada ainda. Rode "npm run set-password" no servidor.',
      passwordSet: false,
    });
  }

  if (isRateLimited(ip)) {
    return res.status(429).render('login', {
      error: 'Muitas tentativas incorretas. Aguarde alguns minutos antes de tentar novamente.',
      passwordSet: true,
    });
  }

  const valid = !!password && (await verifyPassword(password));
  if (!valid) {
    registerFailedAttempt(ip);
    return res.render('login', {
      error: 'Senha incorreta. Tente novamente.',
      passwordSet: true,
    });
  }

  clearAttempts(ip);
  req.session.regenerate((err) => {
    if (err) {
      console.error(err);
      return res.render('login', { error: 'Erro ao iniciar sessão. Tente novamente.', passwordSet: true });
    }
    req.session.authenticated = true;
    res.redirect('/');
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

module.exports = router;
