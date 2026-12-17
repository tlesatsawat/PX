const CACHE_NAME = 'pixel-legends-v1';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './favicon.ico',
  './css/ui_fantasy.css',
  './js/storage.js',
  './js/soundManager.js',
  './js/uiTheme.js',
  './js/heroConfig.js',
  './js/spriteAnimator.js',
  './js/game.js',
  './images/icon-192.png',
  './images/icon-512.png',
  './assets/sfx/click.wav',
  './assets/sfx/slash.wav',
  './assets/sfx/magic.wav',
  './assets/sfx/pow.wav',
  './assets/sfx/hurt.wav',
  './assets/sfx/heal.wav',
  './assets/ui/FantasyUI_StarterKit/medium/starter_kit.json',
  './assets/ui/FantasyUI_StarterKit/medium/bar_frame.png',
  './assets/ui/FantasyUI_StarterKit/medium/btn_blue_disabled.png',
  './assets/ui/FantasyUI_StarterKit/medium/btn_blue_hover.png',
  './assets/ui/FantasyUI_StarterKit/medium/btn_blue_normal.png',
  './assets/ui/FantasyUI_StarterKit/medium/btn_blue_pressed.png',
  './assets/ui/FantasyUI_StarterKit/medium/btn_close.png',
  './assets/ui/FantasyUI_StarterKit/medium/check_off.png',
  './assets/ui/FantasyUI_StarterKit/medium/check_on.png',
  './assets/ui/FantasyUI_StarterKit/medium/fill_red.png',
  './assets/ui/FantasyUI_StarterKit/medium/panel_large.png',
  './assets/ui/FantasyUI_StarterKit/medium/portrait_round_ring.png',
  './assets/ui/FantasyUI_StarterKit/medium/slot.png',
  './assets/ui/FantasyUI_StarterKit/small/starter_kit.json',
  './assets/ui/FantasyUI_StarterKit/small/bar_frame.png',
  './assets/ui/FantasyUI_StarterKit/small/btn_blue_disabled.png',
  './assets/ui/FantasyUI_StarterKit/small/btn_blue_hover.png',
  './assets/ui/FantasyUI_StarterKit/small/btn_blue_normal.png',
  './assets/ui/FantasyUI_StarterKit/small/btn_blue_pressed.png',
  './assets/ui/FantasyUI_StarterKit/small/btn_close.png',
  './assets/ui/FantasyUI_StarterKit/small/check_off.png',
  './assets/ui/FantasyUI_StarterKit/small/check_on.png',
  './assets/ui/FantasyUI_StarterKit/small/fill_red.png',
  './assets/ui/FantasyUI_StarterKit/small/panel_large.png',
  './assets/ui/FantasyUI_StarterKit/small/portrait_round_ring.png',
  './assets/ui/FantasyUI_StarterKit/small/slot.png',
  './assets/sprites/heroes/hero_tank.png',
  './assets/sprites/heroes/hero_tank_idle.png',
  './assets/sprites/heroes/hero_tank_walk.png',
  './assets/sprites/heroes/hero_tank_attack.png',
  './assets/sprites/heroes/hero_tank_hurt.png',
  './assets/sprites/heroes/hero_tank_death.png',
  './assets/sprites/heroes/hero_swordsman.png',
  './assets/sprites/heroes/hero_swordsman_idle.png',
  './assets/sprites/heroes/hero_swordsman_walk.png',
  './assets/sprites/heroes/hero_swordsman_attack.png',
  './assets/sprites/heroes/hero_swordsman_hurt.png',
  './assets/sprites/heroes/hero_swordsman_death.png',
  './assets/sprites/heroes/hero_mage.png',
  './assets/sprites/heroes/hero_mage_idle.png',
  './assets/sprites/heroes/hero_mage_walk.png',
  './assets/sprites/heroes/hero_mage_attack.png',
  './assets/sprites/heroes/hero_mage_hurt.png',
  './assets/sprites/heroes/hero_mage_death.png',
  './assets/sprites/heroes/hero_support.png',
  './assets/sprites/heroes/hero_support_idle.png',
  './assets/sprites/heroes/hero_support_walk.png',
  './assets/sprites/heroes/hero_support_attack.png',
  './assets/sprites/heroes/hero_support_hurt.png',
  './assets/sprites/heroes/hero_support_death.png',
  './assets/sprites/heroes/hero_assassin.png',
  './assets/sprites/heroes/hero_assassin_idle.png',
  './assets/sprites/heroes/hero_assassin_walk.png',
  './assets/sprites/heroes/hero_assassin_attack.png',
  './assets/sprites/heroes/hero_assassin_hurt.png',
  './assets/sprites/heroes/hero_assassin_death.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});
