// Importa express para crear el router.
const express = require('express');
// Crea un router de express.
const router = express.Router();

// Importa la función que revisa el token.
const { requireAccount } = require('../accounts');

// Define la ruta POST /InviteFriend.json.
router.post('/InviteFriend.json', requireAccount, (req, res) => {
  // Responde con una lista vacía de invitados.
  res.status(200).json({
    // Indica que todo salió bien.
    status: 0,
    // Devuelve la lista de invitados.
    invited: [],
    // Devuelve el token de la cuenta.
    accessToken: req.account.accessToken
  });
});

// Exporta el router para usarlo en server.js.
module.exports = router;
