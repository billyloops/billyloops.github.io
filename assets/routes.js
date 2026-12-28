// Canonical static paths for Interactive AI Labs and Guided Missions.
// Legacy #lab= and #mission= fragments remain supported on / for backward compatibility.
export const ORIGIN = 'https://billyloops.com';

export const LAB_PATHS = Object.freeze({
  llm: '/labs/how-llms-think/',
  swarm: '/labs/swarm-playground/',
  evolve: '/labs/lidar-neuroevolution/',
  slam: '/labs/lidar-room-mapping/',
  arm: '/labs/robotic-arm-ik/',
});

export const MISSION_PATHS = Object.freeze({
  loophole: '/games/loophole-bot/',
  racing: '/games/neural-racing/',
  mountain: '/missions/blind-mountain/',
  hand: '/missions/fool-the-hand/',
  sketch: '/missions/sketch-sense/',
  walk: '/missions/teach-billy-to-walk/',
  playground: '/missions/ai-playground/',
  duel: '/missions/human-vs-ai/',
  sculptor: '/missions/static-sculptor/',
  pixel: '/missions/pixel-sabotage/',
  compass: '/missions/vector-compass/',
  forger: '/missions/forger-vs-detective/',
});

const PATH_TO_LAB = new Map(Object.entries(LAB_PATHS).map(([mode, path]) => [path, mode]));
const PATH_TO_MISSION = new Map(Object.entries(MISSION_PATHS).map(([id, path]) => [path, id]));

export function normalizeRoutePath(pathname = '/') {
  const clean = String(pathname || '/').replace(/\/index\.html$/, '/');
  return clean.endsWith('/') ? clean : clean + '/';
}

export function labFromPath(pathname) {
  return PATH_TO_LAB.get(normalizeRoutePath(pathname)) || null;
}

export function missionFromPath(pathname) {
  return PATH_TO_MISSION.get(normalizeRoutePath(pathname)) || null;
}

export function labPath(mode) {
  return Object.hasOwn(LAB_PATHS, mode) ? LAB_PATHS[mode] : '/#lab=' + encodeURIComponent(String(mode || 'llm'));
}

export function missionPath(id) {
  return Object.hasOwn(MISSION_PATHS, id) ? MISSION_PATHS[id] : '/#mission=' + encodeURIComponent(String(id || ''));
}

export function labUrl(mode, query = '') {
  const base = ORIGIN + labPath(mode);
  if (!query) return base;
  const trimmed = String(query).replace(/^[?&#]+/, '');
  if (!trimmed) return base;
  return base.includes('#') ? base + '&' + trimmed : base + '?' + trimmed;
}

export function missionUrl(id) {
  return ORIGIN + missionPath(id);
}
