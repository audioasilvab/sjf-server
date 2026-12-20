const fs = require('fs');
const path = require('path');

const PORT = 8443;
const HOST = '0.0.0.0';
const BASE_PATH = '/SJF23';
const ACCESS_TOKEN = 'devtoken';
const SETTINGS_URI = '';
const CONFIG_PATH = path.join(__dirname, '/data/zone.json');
let ZONE_STATE = {};

try {
  ZONE_STATE = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  console.log(` Configuración cargada desde ${CONFIG_PATH}`);

} catch (err) {
  console.warn(`No se pudo cargar config.json (${err.message}); usando valores por defecto.`);

  ZONE_STATE = {
	  roundId: 1,
	  zone: 'mechanical_zone',
	  nextRoundId: 2,
	  nextZone: 'jungle_zone',
	  previousRoundId: 0,
	  previousZone: 'blue_sky_zone',
	  startTime: Date.now()
	};

	try {
    fs.writeFileSync(path.join(__dirname, '/data/zone.json'), JSON.stringify(ZONE_STATE, null, 2), 'utf8');
    console.log('Partida guardada en save.json');
  } catch (e) {
    console.error(' Error al guardar:', e);
  }
}

const ROUND_DURATION_MS = 6 * 60 * 1000;
const GIFT_COOLDOWN_S = 6 * 60 * 1000;
const ENERGY_COOLDOWN_S = 6 * 60 * 1000;
const GIFT_REPLY_S = 120;
const ENERGY_REPLY_S = 180;
const MAX_FRIENDS = 50;
const GIFT_BOOSTER_MS = 6 * 60 * 1000;
const INITIAL_VERSION = 9;
const INITIAL_PLAYER_STATE = {
	lastUpdate: 0,
  numRings: 0,
  numRedRings: 0,
  score: 0,
  charTokenTime: 0,
  numCharTokens: 0,
  redRingTokenTime: 0,
  numRedRingTokens: 0,
  numChaoSearches: 0,
  sonic: 0, tails: 0, knuckles: 0, amy: 0, blaze: 0,
  vector: 0, shadow: 0, silver: 0, rouge: 0, cream: 0,
  numGoldTotem: 0, numHoopBoost: 0, numPowerDoubler: 0,
  numQuickFrenzy: 0, numRingStreak: 0, numTimeExtend: 0,
  numAnimalDoubler: 0,
  doubleRings: true,
  currentRoundId: 0,
  spinState: 0,
  lastFreeSpin: 0,
  pointsPending: 0,
  chaoStates: [],
  awardFlags: 0,
  energyCount: 0,
  energyRechargeTime: 0,
  lastRateVersion: 0,
  version: INITIAL_VERSION,
  ftueState: 0,
  miscData0: 0,
  miscData1: 1,
  numConsecutiveLogins: 0,
  lastLogin: Date.now()
}

module.exports = {
  PORT,
  HOST,
  BASE_PATH,
  ACCESS_TOKEN,
  ZONE_STATE,
  INITIAL_PLAYER_STATE,
  ROUND_DURATION_MS,
  SETTINGS_URI,
}
