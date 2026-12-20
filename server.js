const express = require('express');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const app = express();

const { PORT, HOST, BASE_PATH, ACCESS_TOKEN, ZONE_STATE,
  PLAYER, SETTINGS_URI, ROUND_DURATION_MS } = require('./config');

app.use("/", (req, res, next) => {
  let raw = '';
  req.on('data', (chunk) => { raw += chunk.toString('binary'); });
  req.on('end', () => {
    req.rawBody = raw;

    const cidMatch = raw.match(/"cid"\s*:\s*(-?\d+)/);
    req.cidExact = cidMatch ? BigInt(cidMatch[1]) : null;

    const versionMatch = raw.match(/"version"\s*:\s*(\d+)/);
    req.version = versionMatch ? parseInt(versionMatch[1], 10) : 0;

    const trimmed = raw.trim();
    if (trimmed.startsWith('{')) {
      try {
        req.body = JSON.parse(trimmed, (key, value) => {
          if (key === 'cid' && typeof value === 'number' && !Number.isSafeInteger(value)) {
            return String(value);
          }
          return value;
        });
      } catch (e) {
        req.body = {};
      }
    } else {
      req.body = {};
    }

    next();
  });
});

app.use((req, res, next) => {
  const ts = new Date().toISOString();
  console.log(`\n[${ts}] ${req.method} ${req.originalUrl} ← ${req.ip}`);
  if (req.rawBody) console.log(`    Raw: ${req.rawBody}`);
  next();
});

const HANDSHAKE = require('./routes/handshake');
const CONNECT   = require('./routes/connect');
const SETTINGS  = require('./routes/settings');
const PROFILE   = require('./routes/profile');
const MESSAGES = require('./routes/messages');
const INVITE_FRIENDS = require('./routes/invitefriend');
// Importa la revisión de token y el guardado de cuentas.
const { requireAccount, saveAccounts, accounts } = require('./accounts');

app.use(BASE_PATH, HANDSHAKE);
app.use(BASE_PATH, CONNECT);
app.use(BASE_PATH, SETTINGS);
app.use(BASE_PATH, PROFILE);
app.use(BASE_PATH, MESSAGES);
app.use(BASE_PATH, INVITE_FRIENDS);

var FRIENDS = [

];

var finRonda = false;

// Define la ruta POST /GetFriends.json.
app.post(`${BASE_PATH}/GetFriends.json`, requireAccount, (req, res) => {
  // Toma la lista de amigos.
  const list = FRIENDS;
  // Muestra en consola cuántos amigos hay.
  console.log(` GetFriends: ${list.length} amigos`);
  // Responde con la lista de amigos.
  res.status(200).json({
    // Indica que todo salió bien.
    status: 0,
    // Devuelve la lista de amigos.
    friends: list,
    // Devuelve el token de la cuenta.
    accessToken: req.account.accessToken
  });
});

// Guarda la última lista de puntuaciones.
var listaGuardada = [];

// Define la ruta POST /GetScores.json.
app.post(`${BASE_PATH}/GetScores.json`, requireAccount, (req, res) => {
  // Toma el tipo de lista que pidió el cliente.
  let type = req.body.type;
  // Toma la cuenta que ya encontró requireAccount.
  const account = req.account;
  // Lee la puntuación de esa cuenta.
  const playerScore = Number(account.playerState.score) || 0;
  // Lee el campo data de esa cuenta.
  const playerData = Number(account.playerState.data) || 0;
  // Crea una lista nueva de amigos con puntuaciones.

  let scores = [
    // Agrega a este jugador.
    {
      // Guarda el número del jugador.
      playerId: account.playerId,
      // Usa la puntuación de la cuenta.
      score: playerScore,
      // Usa el campo data de la cuenta.
      data: playerData
    }
  ]
  // Responde con la lista actual.
  res.status(200).json({
    // Indica que todo salió bien.
    status: 0,
    // Devuelve la lista.
    scores,
    // Devuelve el token de la cuenta.
    accessToken: account.accessToken
  });
});

// Define la ruta POST /PostScore.json.
app.post(`${BASE_PATH}/PostScore.json`, requireAccount, (req, res) => {
  // Toma el cuerpo de la petición o un objeto vacío.
  const body = req.body || {};
  // Toma la cuenta que ya encontró requireAccount.
  const account = req.account;
  // Lee la puntuación anterior de la cuenta.
  const previousScore = Number(account.playerState.score) || 0;
  // Lee la puntuación nueva enviada por el cliente.
  const newScore = Number(body.score) || 0;
  // Guarda la puntuación mayor entre la anterior y la nueva.
  account.playerState.score = Math.max(previousScore, newScore);
  // Revisa si el cliente envió el campo data.
  if (body.data !== undefined) {
    // Guarda el campo data en la cuenta.
    account.playerState.data = body.data;
  }
  // Guarda la fecha de último cambio.
  account.playerState.lastUpdate = Date.now();
  // Guarda las cuentas en el archivo JSON.
  saveAccounts();
  // Responde si fue una puntuación alta.
  res.status(200).json({
    // Indica que todo salió bien.
    status: 0,
    // Dice si la puntuación nueva es mayor que la anterior.
    isHighScore: newScore > previousScore,
    // Devuelve el token de la cuenta.
    accessToken: account.accessToken
  });
});

app.get(['/v2.7/me', '/v2.7/me/'], (req, res) => {
  console.log(` FB /me emulado: fields=${req.query.fields ?? '-'}`);

  res.status(200).json({
    id: '100001',                                     // Facebook ID
    name: 'audioasilvab.06',                          // Facebook first name
    link: `https://facebook.com/${'100001'}`
  });
});

app.get(['/v2.7/dialog/oauth', '/v2.7/dialog/oauth/'], (req, res) => {
  // 1. Normalizar query params (equivale a fbFirst)
  const first = (v) => Array.isArray(v) ? v[0] : v;

  const redirectUri = req.query.redirect_uri || 'fbconnect://success';
  const scope       = req.query.scope;
  const state       = req.query.state;
  const userId      = '100001';

  // 2. Construir signed_request falso (base64 de un JSON)
  const payload = Buffer.from(JSON.stringify({
    user_id: userId,
    issued_at: Date.now()
  }), 'utf8').toString('base64');
  const signedRequest = `x.${payload}`;

  // 3. Montar el fragmento (#...) que el cliente espera tras el redirect
  const params = new URLSearchParams();
  params.set('access_token',  "sadfsdsdf");
  params.set('expires_in',    '0');
  params.set('signed_request', signedRequest);
  params.set('granted_scopes', scope);
  if (state) params.set('state', String(state));

  const target = `${redirectUri}#${params.toString()}`;

  // 4. HTML puente con escape seguro y auto-redirect
  const href   = target
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const script = JSON.stringify(target).replace(/</g, '\\u003c');

  let html = `<!doctype html><html><head><meta charset="utf-8"><title>Facebook</title></head>` +
    `<body><p>Redirigiendo...</p><p><a href="${href}">Continuar</a></p>` +
    `<script>//location.replace(${script});</script></body></html>`;


  html = `
    <!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Iniciar sesión en Facebook | Facebook</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: Helvetica, Arial, sans-serif;
      -webkit-tap-highlight-color: transparent;
    }

    body {
      background-color: #eceef5;
      color: #141823;
      font-size: 14px;
      line-height: 1.34;
    }

    /* Barra superior azul marino clásica */
    .header {
      background-color: #3b5998;
      background-image: linear-gradient(#4e69a2, #3b5998 50%);
      border-bottom: 1px solid #133783;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .logo {
      color: #ffffff;
      font-size: 26px;
      font-weight: bold;
      letter-spacing: -1px;
      text-decoration: none;
      font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
    }

    /* Banner amarillo/crema superior de descarga de app */
    .app-banner {
      background-color: #fff9d7;
      border-bottom: 1px solid #e2c822;
      padding: 8px 12px;
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: #333333;
    }

    .app-icon {
      width: 24px;
      height: 24px;
      background-color: #3b5998;
      color: #fff;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: bold;
      font-size: 18px;
      flex-shrink: 0;
    }

    .app-banner a {
      color: #3b5998;
      text-decoration: none;
      font-weight: bold;
    }

    /* Contenedor principal */
    .container {
      max-width: 480px;
      margin: 0 auto;
      padding: 16px 12px;
    }

    /* Caja de inputs apilados */
    .input-group {
      background-color: #ffffff;
      border: 1px solid #bdc7d8;
      border-radius: 4px;
      overflow: hidden;
      margin-bottom: 12px;
      box-shadow: 0 1px 0 rgba(0, 0, 0, 0.05);
    }

    .input-field {
      width: 100%;
      border: none;
      padding: 12px;
      font-size: 15px;
      color: #141823;
      outline: none;
      display: block;
    }

    .input-field::placeholder {
      color: #9197a3;
    }

    .input-divider {
      height: 1px;
      background-color: #e5e5e5;
      width: 100%;
    }

    /* Botón principal de Iniciar Sesión */
    .btn-login {
      width: 100%;
      background-color: #5b74a8;
      background-image: linear-gradient(#637bad, #5872a7);
      border: 1px solid #29447e;
      border-bottom-color: #1a356e;
      border-radius: 4px;
      color: #ffffff;
      font-size: 15px;
      font-weight: bold;
      padding: 10px;
      cursor: pointer;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2);
    }

    .btn-login:active {
      background-color: #4f6aa3;
      background-image: none;
    }

    /* Separador "o" */
    .divider-or {
      display: flex;
      align-items: center;
      text-align: center;
      margin: 16px 0;
      color: #4e5665;
      font-size: 13px;
    }

    .divider-or::before,
    .divider-or::after {
      content: '';
      flex: 1;
      border-bottom: 1px solid #ccd0d5;
    }

    .divider-or span {
      padding: 0 12px;
    }

    /* Botón verde de Crear cuenta */
    .signup-wrapper {
      text-align: center;
      margin-bottom: 16px;
    }

    .btn-signup {
      display: inline-block;
      background-color: #69a74e;
      background-image: linear-gradient(#75ae5c, #67a54b);
      border: 1px solid #3b6e22;
      border-bottom-color: #2c5115;
      border-radius: 4px;
      color: #ffffff;
      font-size: 14px;
      font-weight: bold;
      padding: 9px 18px;
      text-decoration: none;
      cursor: pointer;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
    }

    .btn-signup:active {
      background-color: #609946;
      background-image: none;
    }

    /* Enlaces inferiores */
    .help-links {
      text-align: center;
      font-size: 13px;
      margin-bottom: 24px;
    }

    .help-links a {
      color: #576b95;
      text-decoration: none;
      display: block;
      margin-bottom: 8px;
    }

    .help-links a:hover {
      text-decoration: underline;
    }

    /* Pie de página e idiomas */
    .footer {
      background-color: #ffffff;
      border-top: 1px solid #d8dfea;
      padding: 16px 12px 24px;
      font-size: 12px;
      color: #9197a3;
    }

    .lang-grid {
      max-width: 480px;
      margin: 0 auto 14px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 16px;
      text-align: center;
    }

    .lang-grid a {
      color: #576b95;
      text-decoration: none;
    }

    .lang-grid .active-lang {
      color: #9197a3;
      font-weight: bold;
    }

    .copyright {
      text-align: center;
      font-size: 12px;
      color: #9197a3;
    }
  </style>
</head>
<body>

  <header class="header">
    <a href="#" class="logo">facebook</a>
  </header>

  

  <main class="container">
    <form onsubmit="event.preventDefault();">
      <div class="input-group">
        <input 
          type="text" 
          class="input-field" 
          placeholder="Correo electrónico o teléfono" 
          autocomplete="off"
        >
        <div class="input-divider"></div>
        <input 
          type="password" 
          class="input-field" 
          placeholder="Contraseña"
        >
      </div>

      <button type="submit" class="btn-login">Iniciar sesión</button>
    </form>

    <div class="divider-or">
      <span>o</span>
    </div>

    <div class="signup-wrapper">
      <a href="${href}" class="btn-signup">Crear cuenta nueva</a>
    </div>

    <div class="help-links">
      <a href="#">¿Has olvidado la contraseña?</a>
      <a href="#">Servicio de ayuda</a>
    </div>
  </main>

  <footer class="footer">
    <div class="lang-grid">
      <span class="active-lang">Español</span>
      <a href="#">English (US)</a>
      <a href="#">Português (Brasil)</a>
      <a href="#">Français (France)</a>
      <a href="#">Deutsch</a>
      <a href="#">Italiano</a>
      <a href="#">العربية</a>
      <a href="#">Más idiomas…</a>
    </div>
    <div class="copyright">
      Facebook ©2014
    </div>
  </footer>

</body>
</html>

  `;



  console.log(` FB OAuth emulado: state=${state ?? '-'}`);
  res.type('html').send(html);
});


app.get(['/p/:id', '/p/:id/'], (req, res, next) => {
  const id = String(req.params.id || '0');
  console.log('picture: ', id)

  sharp(path.join(__dirname, `avatars/${id}.png`))
    .resize(100, 80, { fit: 'cover' })
    .removeAlpha()
    .png({ compressionLevel: 9, palette: false })
    .toBuffer()
    .then((png) => {
      res.type('png');
      res.set('Cache-Control', 'public, max-age=0');    // 86400
      res.status(200).send(png);
    })
    .catch(next);
});



app.use('/v2.7', (req, res) => {
  console.log(` FB Graph emulado: ${req.method} ${req.originalUrl}`);
  res.status(200).json({ success: true });
});


app.listen(PORT, HOST, () => {
  console.log('============================================================');
  console.log('                     Servidor SJF23                         ');
  console.log('============================================================');
  console.log(`   http://${HOST}:${PORT}${BASE_PATH}`);
  console.log(`   Zona actual: ${ZONE_STATE.zone} (roundId=${ZONE_STATE.roundId})`);
  console.log('============================================================');
});