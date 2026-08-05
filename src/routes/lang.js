const express = require('express');
const { SUPPORTED_LANGS } = require('../i18n');

const router = express.Router();

/** GET /lang/:code — remember the chosen language and return to the current page. */
router.get('/:code', (req, res) => {
  if (SUPPORTED_LANGS.includes(req.params.code)) {
    res.cookie('lang', req.params.code, {
      maxAge: 365 * 24 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax',
    });
  }
  res.redirect(req.get('Referer') || '/sprints');
});

module.exports = router;
