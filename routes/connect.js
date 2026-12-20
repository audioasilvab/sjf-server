// Importa express para crear el router.
const express = require('express');
// Crea un router de express.
const router = express.Router();

// Importa la URL de settings y INITIAL_PLAYER_STATE para la respuesta local.
const { SETTINGS_URI, INITIAL_PLAYER_STATE } = require('../config');
// Importa la función que devuelve la configuración del servidor.
const { getServerSettings } = require('../getServerSettings');
// Importa las funciones de cuentas.
const {
  // Importa la función que busca una cuenta por facebookId.
  findAccountByFacebookId,
  // Importa la función que crea cuentas de Facebook.
  createFacebookAccount,
  // Importa la función que actualiza cuentas de Facebook.
  updateFacebookAccount,
  // Importa la función que guarda las cuentas.
  saveAccounts
} = require('../accounts');

// Crea la respuesta para una conexión sin Facebook.
function buildLocalResponse(now) {
  // Obtiene la versión del estado inicial del jugador.
  const version = INITIAL_PLAYER_STATE && INITIAL_PLAYER_STATE ? Number(INITIAL_PLAYER_STATE.version) || 0 : 0;

  // Devuelve una respuesta válida con playerId 0.
  return {
    // Indica que todo salió bien.
    status: 0,
    // Indica que no hay cuenta remota.
    playerId: 0,
    // No es una cuenta nueva del servidor.
    isNewAccount: false,
    // Devuelve la fecha de login local.
    lastLogin: now,
    // No hay token de servidor porque no hay cuenta.
    accessToken: '',
    // No hay identificador de cuenta remota.
    uniqueId: '',
    // Usa cohortId 0.
    cohortId: 0,
    // Devuelve la URL de settings.
    settingsUri: SETTINGS_URI,
    // Devuelve la configuración del servidor.
    serverSettings: getServerSettings(),
    // Devuelve la fecha de último cambio.
    lastUpdate: now,
    // Devuelve anillos en cero.
    numRings: 0,
    // Devuelve anillos rojos en cero.
    numRedRings: 0,
    // Devuelve puntuación en cero.
    score: 0,
    // Devuelve la versión.
    version
  };
}

// Crea la respuesta para una cuenta de Facebook.
function buildAccountResponse(account, isNewAccount) {
  // Devuelve los datos de la cuenta.
  return {
    // Indica que todo salió bien.
    status: 0,
    // Devuelve el número del jugador.
    playerId: account.playerId,
    // Indica si la cuenta se creó ahora.
    isNewAccount,
    // Devuelve la fecha de login.
    lastLogin: account.playerState.lastLogin,
    // Devuelve el token de esta cuenta.
    accessToken: account.accessToken,
    // Devuelve el identificador interno.
    uniqueId: account.uniqueId,
    // Devuelve el cohortId.
    cohortId: account.cohortId,
    // Devuelve la URL de settings.
    settingsUri: SETTINGS_URI,
    // Devuelve la configuración del servidor.
    serverSettings: getServerSettings(),
    // Devuelve la fecha de último cambio.
    lastUpdate: account.playerState.lastUpdate,
    // Devuelve los anillos.
    numRings: Number(account.playerState.numRings) || 0,
    // Devuelve los anillos rojos.
    numRedRings: Number(account.playerState.numRedRings) || 0,
    // Devuelve la puntuación.
    score: Number(account.playerState.score) || 0,
    // Devuelve la versión.
    version: Number(account.playerState.version) || 0
  };
}

// Define la ruta POST /Connect.json.
router.post('/Connect.json', (req, res) => {
  // Toma el cuerpo de la petición o un objeto vacío.
  const body = req.body || {};
  // Lee y normaliza el facebookId.
  const facebookId = String(body.facebookId ?? '').trim();
  // Lee y normaliza el token de Facebook.
  const facebookAccessToken = String(body.facebookAccessToken ?? '').trim();
  // Solo hay Facebook si están ambos datos.
  const hasFacebook = facebookId !== '' && facebookAccessToken !== '';
  // Guarda la fecha actual.
  const now = Date.now();

  // Sin Facebook no se crea ni se busca ninguna cuenta.
  if (!hasFacebook) {
    // Muestra en consola que se usará el perfil local.
    console.log(' CONNECT: sin Facebook -> playerId=0 (perfil local)');
    // Responde con playerId 0 para conservar el progreso local.
    return res.status(200).json(buildLocalResponse(now));
  }

  // Busca una cuenta existente por facebookId.
  let account = findAccountByFacebookId(facebookId);
  // Recuerda si la cuenta es nueva.
  const isNewAccount = account === null;

  // Si no existe, crea la cuenta de Facebook.
  if (isNewAccount) {
    // Crea la cuenta nueva.
    account = createFacebookAccount(facebookId, body);
  }

  // Actualiza los datos de la cuenta.
  updateFacebookAccount(account, body);
  // Guarda las cuentas en el archivo JSON.
  saveAccounts();
  // Muestra en consola qué jugador se conectó.
  console.log(` CONNECT: playerId=${account.playerId} isNewAccount=${isNewAccount} facebookId=${facebookId}`);

  // Responde con los datos de la cuenta.
  return res.status(200).json(buildAccountResponse(account, isNewAccount));
});

// Exporta el router para usarlo en server.js.
module.exports = router;