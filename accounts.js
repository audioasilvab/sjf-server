// Importa fs para leer y escribir archivos.
const fs = require('fs');
// Importa path para armar la ruta del archivo de cuentas.
const path = require('path');
// Importa crypto para crear tokens aleatorios.
const crypto = require('crypto');
// Importa INITIAL_PLAYER_STATE para copiar su estado inicial en cada cuenta nueva.
const { INITIAL_PLAYER_STATE } = require('./config');

// Guarda la ruta exacta de data/accounts.json.
const ACCOUNTS_FILE = path.join(__dirname, 'data', 'accounts.json');
// Detecta deviceId vacíos o formados solo por ceros.
const ZERO_DEVICE_ID = /^(?:0{8}-0{4}-0{4}-0{4}-0{12}|0+)$/;

// Aquí se guardan todas las cuentas en memoria.
let accounts = [];
// Aquí se guarda el número que tendrá la próxima cuenta.
let nextPlayerId = 1;

// Limpia y valida el deviceId recibido.
function usableDeviceId(value) {
  // Convierte el valor a texto y le quita espacios.
  const id = String(value ?? '').trim();
  // Devuelve el id solo si no está vacío y no es todo ceros.
  return id && !ZERO_DEVICE_ID.test(id) ? id : '';
}

// Normaliza el facebookId como texto sin espacios.
function normalizeFacebookId(value) {
  // Convierte cualquier valor a texto y lo limpia.
  return String(value ?? '').trim();
}

// Crea un token largo y aleatorio para una cuenta.
function createToken() {
  // Genera 24 bytes aleatorios y los convierte a texto hexadecimal.
  return crypto.randomBytes(24).toString('hex');
}

// Crea una copia nueva del estado inicial del jugador.
function newPlayerState() {
  // Convierte el estado a texto y luego a objeto para no compartir referencias.
  return JSON.parse(JSON.stringify(INITIAL_PLAYER_STATE));
}

// Agrega un deviceId a la lista de dispositivos de una cuenta.
function addDeviceId(account, deviceId) {
  // Si no hay deviceId válido, no hace nada.
  if (!deviceId) return;
  // Si la cuenta no tiene la lista, la crea.
  if (!Array.isArray(account.deviceIds)) account.deviceIds = [];
  // Si el deviceId no está en la lista, lo agrega.
  if (!account.deviceIds.includes(deviceId)) account.deviceIds.push(deviceId);
  // Guarda el último deviceId usado.
  account.deviceId = deviceId;
}

// Lee accounts.json y llena el arreglo accounts.
function loadAccounts() {
  // Empieza con una lista vacía.
  accounts = [];
  // Empieza el próximo playerId en 1.
  nextPlayerId = 1;

  // Si el archivo no existe, no hay nada que cargar.
  if (!fs.existsSync(ACCOUNTS_FILE)) return;

  // Prepara una variable para guardar el contenido leído.
  let data;
  // Intenta leer y convertir el archivo.
  try {
    // Lee el archivo y convierte el texto JSON a objeto.
    data = JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8'));
  } catch (error) {
    // Muestra el error en consola si el archivo está dañado.
    console.error('No se pudo leer accounts.json:', error.message);
    // Sale de la función sin cargar cuentas.
    return;
  }

  // Si data es un arreglo lo usa; si no, usa data.accounts.
  const list = Array.isArray(data) ? data : (Array.isArray(data.accounts) ? data.accounts : []);

  // Recorre cada cuenta guardada.
  for (const saved of list) {
    // Ignora elementos inválidos.
    if (!saved || typeof saved !== 'object') continue;

    // Si la cuenta no tiene playerState, intenta usar state o crea uno nuevo.
    if (!saved.playerState) {
      // Si existe un state viejo, lo copia.
      if (saved.state && typeof saved.state === 'object') {
        saved.playerState = JSON.parse(JSON.stringify(saved.state));
      } else {
        // Si no existe, crea un estado inicial.
        saved.playerState = newPlayerState();
      }
    }

    // Normaliza el playerId.
    saved.playerId = Number(saved.playerId) || 0;
    // Normaliza el facebookId.
    saved.facebookId = normalizeFacebookId(saved.facebookId);
    // Normaliza el nombre.
    saved.firstName = String(saved.firstName ?? '').trim() || 'Sonic Player';
    // Normaliza el token de Facebook.
    saved.facebookAccessToken = String(saved.facebookAccessToken ?? '');
    // Si no tiene accessToken de servidor, crea uno.
    saved.accessToken = String(saved.accessToken ?? '').trim() || createToken();
    // Normaliza el uniqueId.
    saved.uniqueId = String(saved.uniqueId ?? '').trim()
      || `local-${String(saved.playerId).padStart(4, '0')}`;
    // Normaliza el cohortId.
    saved.cohortId = Number(saved.cohortId) || 0;
    // Normaliza el crc.
    saved.crc = Number(saved.crc) || 0;
    // Normaliza la última vez que se vio.
    saved.lastSeen = Number(saved.lastSeen) || 0;

    // Normaliza el deviceId principal.
    saved.deviceId = usableDeviceId(saved.deviceId);
    // Si no tiene lista de dispositivos, la crea.
    if (!Array.isArray(saved.deviceIds)) saved.deviceIds = [];
    // Limpia y elimina duplicados de la lista de dispositivos.
    saved.deviceIds = saved.deviceIds
      .map(usableDeviceId)
      .filter((id, index, array) => id && array.indexOf(id) === index);
    // Agrega el deviceId viejo a la lista si hace falta.
    if (saved.deviceId && !saved.deviceIds.includes(saved.deviceId)) {
      saved.deviceIds.push(saved.deviceId);
    }

    // Si la cuenta tiene facebookId, normaliza su clave.
    if (saved.facebookId) saved.key = `facebook:${saved.facebookId}`;

    // Agrega la cuenta al arreglo en memoria.
    accounts.push(saved);

    // Calcula el próximo playerId para que no se repita.
    if (saved.playerId >= nextPlayerId) nextPlayerId = saved.playerId + 1;
  }

  // Si el archivo trae un nextPlayerId mayor, lo respeta.
  if (!Array.isArray(data)) {
    const savedNext = Number(data.nextPlayerId) || 0;
    if (savedNext > nextPlayerId) nextPlayerId = savedNext;
  }
}

// Guarda el arreglo accounts en data/accounts.json.
function saveAccounts() {
  // Prepara el objeto que se va a guardar.
  const data = {
    // Guarda la versión del formato.
    version: 9,
    // Guarda el próximo playerId.
    nextPlayerId,
    // Guarda todas las cuentas.
    accounts
  };

  // Crea la carpeta data si no existe.
  fs.mkdirSync(path.dirname(ACCOUNTS_FILE), { recursive: true });
  // Escribe el archivo JSON con formato legible.
  fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// Busca una cuenta usando su facebookId.
function findAccountByFacebookId(facebookId) {
  // Normaliza el facebookId buscado.
  const id = normalizeFacebookId(facebookId);
  // Si no hay facebookId, no busca nada.
  if (!id) return null;

  // Guarda la cuenta encontrada.
  let found = null;

  // Recorre todas las cuentas.
  for (const account of accounts) {
    // Compara el facebookId normalizado.
    if (normalizeFacebookId(account.facebookId) !== id) continue;

    // Si es la primera encontrada o tiene un playerId menor, la elige.
    if (!found || Number(account.playerId) < Number(found.playerId)) {
      found = account;
    }
  }

  // Devuelve la cuenta encontrada o null.
  return found;
}

// Busca una cuenta usando su accessToken.
function findAccountByToken(token) {
  // Normaliza el token recibido.
  const value = String(token ?? '').trim();
  // Si no hay token, no busca nada.
  if (!value) return null;

  // Recorre todas las cuentas.
  for (const account of accounts) {
    // Si el token coincide, devuelve esa cuenta.
    if (account.accessToken === value) return account;
  }

  // Si no encuentra nada, devuelve null.
  return null;
}

// Crea una cuenta nueva para una cuenta de Facebook.
function createFacebookAccount(facebookId, body = {}) {
  // Normaliza el facebookId.
  const id = normalizeFacebookId(facebookId);
  // Si no hay facebookId, no se puede crear la cuenta.
  if (!id) throw new Error('createFacebookAccount requiere facebookId');

  // Guarda la fecha actual en milisegundos.
  const now = Date.now();
  // Toma el número que le toca a esta cuenta.
  const playerId = nextPlayerId;
  // Aumenta el número para la próxima cuenta.
  nextPlayerId += 1;

  // Prepara el uniqueId recibido o uno por defecto.
  const providedUniqueId = String(body.uniqueId ?? '').trim();
  // Prepara el nombre recibido o uno por defecto.
  const firstName = String(body.firstName ?? '').trim() || 'Sonic Player';

  // Crea el objeto de la cuenta.
  const account = {
    // Guarda el número del jugador.
    playerId,
    // Crea un token único de servidor para esta cuenta.
    accessToken: createToken(),
    // Guarda un identificador interno legible.
    uniqueId: providedUniqueId || `fb-${String(playerId).padStart(4, '0')}`,
    // Usa cohortId 0 por defecto.
    cohortId: 0,
    // Guarda el nombre.
    firstName,
    // Guarda el facebookId.
    facebookId: id,
    // Guarda el token de Facebook.
    facebookAccessToken: String(body.facebookAccessToken ?? '').trim(),
    // Guarda el deviceId principal.
    deviceId: '',
    // Guarda la lista de deviceIds.
    deviceIds: [],
    // Guarda la clave usada para encontrar esta cuenta.
    key: `facebook:${id}`,
    // Guarda el crc del perfil.
    crc: 0,
    // Copia el estado inicial del jugador.
    playerState: newPlayerState(),
    // Guarda la última vez que se vio al jugador.
    lastSeen: now
  };

  // Guarda la fecha de login dentro del estado.
  account.playerState.lastLogin = now;
  // Guarda la fecha de última actualización dentro del estado.
  account.playerState.lastUpdate = now;

  // Agrega el deviceId si es válido.
  addDeviceId(account, usableDeviceId(body.deviceId));

  // Agrega la cuenta al arreglo.
  accounts.push(account);

  // Devuelve la cuenta creada.
  return account;
}

// Actualiza los datos de una cuenta de Facebook en un Connect.
function updateFacebookAccount(account, body = {}) {
  // Guarda la fecha actual en milisegundos.
  const now = Date.now();

  // Agrega el deviceId a la cuenta si es válido.
  addDeviceId(account, usableDeviceId(body.deviceId));

  // Actualiza el nombre solo si llegó uno válido.
  const firstName = String(body.firstName ?? '').trim();
  if (firstName) account.firstName = firstName;

  // Actualiza el token de Facebook solo si llegó uno válido.
  const facebookAccessToken = String(body.facebookAccessToken ?? '').trim();
  if (facebookAccessToken) account.facebookAccessToken = facebookAccessToken;

  // Actualiza la fecha de login.
  account.playerState.lastLogin = now;
  // Actualiza la fecha de último cambio.
  account.playerState.lastUpdate = now;
  // Actualiza la última vez que se vio al jugador.
  account.lastSeen = now;

  // Devuelve la cuenta actualizada.
  return account;
}

// Saca el token de la cabecera HL-Auth y busca su cuenta.
function getAccountFromRequest(req) {
  // Lee la cabecera, la convierte a texto y le quita espacios.
  const token = String(req.headers['hl-auth'] ?? '').trim();
  // Devuelve la cuenta que tenga ese token, o null.
  return findAccountByToken(token);
}

// Revisa que la petición tenga un token válido de cuenta de Facebook.
function requireAccount(req, res, next) {
  // Busca la cuenta usando la cabecera HL-Auth.
  const account = getAccountFromRequest(req);

  // Si no hay cuenta o no es una cuenta de Facebook, responde 401.
  if (!account || !account.facebookId) {
    return res.status(401).json({ status: 1 });
  }

  // Actualiza la última vez que se vio al jugador.
  account.lastSeen = Date.now();
  // Guarda la cuenta dentro de la petición.
  req.account = account;
  // Deja continuar con la ruta.
  next();
}

// Carga las cuentas cuando arranca el servidor.
loadAccounts();

// Exporta las funciones que usan las rutas.
module.exports = {
  // Exporta la función que limpia el deviceId.
  usableDeviceId,
  // Exporta la búsqueda por facebookId.
  findAccountByFacebookId,
  // Exporta la creación de cuentas de Facebook.
  createFacebookAccount,
  // Exporta la actualización de cuentas de Facebook.
  updateFacebookAccount,
  // Exporta la función que guarda las cuentas.
  saveAccounts,
  // Exporta la función que revisa el token.
  requireAccount
};