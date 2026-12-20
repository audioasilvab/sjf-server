// Importa express para crear el router.
const express = require('express');
// Crea un router de express.
const router = express.Router();

// Importa las funciones de cuentas que necesitamos.
const {
  // Importa la función que revisa el token.
  requireAccount,
  // Importa la función que guarda las cuentas.
  saveAccounts
} = require('../accounts');

const { ZONE_STATE } = require('../config.js'); 

// Define la ruta POST /GetProfile.json.
router.post('/GetProfile.json', requireAccount, (req, res) => {
  // Toma la cuenta que ya encontró requireAccount.
  const account = req.account;
  // Muestra en consola qué jugador pidió su perfil.
  console.log(`-- GetProfile playerId=${account.playerId}`);

  //account.playerState.numRedRings = 1000;
  account.playerState.doubleRings = true;
  //account.playerState.awardFlags = 16384


  account.playerState.currentRoundId = ZONE_STATE.roundId;

  const SUPERCHARGER = 1 << 14;

  account.playerState.awardFlags =
    (Number(account.playerState.awardFlags) || 0) | SUPERCHARGER;

  // Responde con el perfil de esa cuenta.
  res.status(200).json({
    // Indica que todo salió bien.
    status: 0,
    // Devuelve el crc guardado.
    crc: account.crc || 0,
    // Devuelve el token de esa cuenta.
    accessToken: account.accessToken,
    // Devuelve el estado guardado de esa cuenta.
    synchronizedPlayerState: account.playerState
  });
});

// Define la ruta POST /PushProfile.json.
router.post('/PushProfile.json', requireAccount, (req, res) => {
  // Toma la cuenta que ya encontró requireAccount.
  const account = req.account;
  // Toma el cuerpo de la petición o un objeto vacío.
  const body = req.body || {};
  // Revisa si el cliente envió un estado nuevo.
  if (body.synchronizedPlayerState) {
    // Copia el estado anterior y lo mezcla con el estado nuevo.
    account.playerState = {
      // Conserva los datos anteriores.
      ...account.playerState,
      // Sobrescribe con los datos nuevos.
      ...body.synchronizedPlayerState
    };
  }
  // Revisa si el cliente envió un crc nuevo.
  if (body.crc !== undefined) {
    // Guarda el crc nuevo en la cuenta.
    account.crc = body.crc;
  }
  // Guarda la fecha de última actualización.
  account.playerState.lastUpdate = Date.now();
  // Guarda la última vez que se vio al jugador.
  account.lastSeen = account.playerState.lastUpdate;
  // Guarda las cuentas en el archivo JSON.
  saveAccounts();
  // Muestra en consola qué jugador guardó su perfil.
  console.log(`-- PushProfile playerId=${account.playerId}`);

  // Responde con los datos actualizados.
  res.status(200).json({
    // Indica que todo salió bien.
    status: 0,
    // Devuelve la fecha de último cambio.
    lastUpdate: account.playerState.lastUpdate,
    // Devuelve los anillos.
    numRings: account.playerState.numRings || 0,
    // Devuelve los anillos rojos.
    numRedRings: account.playerState.numRedRings || 0,
    // Devuelve la puntuación.
    score: account.playerState.score || 0,
    // Devuelve la versión.
    version: account.playerState.version || 9,
    // Devuelve el token de esa cuenta.
    accessToken: account.accessToken
  });
});

// Exporta el router para usarlo en server.js.
module.exports = router;
