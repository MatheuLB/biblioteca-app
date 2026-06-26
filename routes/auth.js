const express = require('express');
const router = express.Router();
const { isPasswordSet, verifyPassword } = require('../middleware/auth');

router.get('/login', (req, res) => {
  if (req.session && req.session.authenticated) {
    return res.redirect('/');
  }
  res.render('login', {
    error: null,
    passwordSet: isPasswordSet(),
  });
});

router.post('/login', (req, res) => {
  const { password } = req.body;

  if (!isPasswordSet()) {
    return res.render('login', {
      error: 'Nenhuma senha configurada ainda. Rode "npm run set-password" no servidor.',
      passwordSet: false,
    });
  }

  if (!password || !verifyPassword(password)) {
    return res.render('login', {
      error: 'Senha incorreta. Tente novamente.',
      passwordSet: true,
    });
  }

  req.session.authenticated = true;
  res.redirect('/');
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

module.exports = router;
