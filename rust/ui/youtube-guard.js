(policy => {
  'use strict';
  const stateKey = '__slimYouTubeProtection';
  globalThis[stateKey]?.stop();
  const youtubeHost = host => host === 'youtube.com' || host.endsWith('.youtube.com') ||
    host === 'youtube-nocookie.com' || host.endsWith('.youtube-nocookie.com');
  if (!policy.enabled) return;
  // Generated frames such as about:blank can inherit the embedding site's origin.
  let site;
  try { site = new URL(globalThis.origin ?? location.origin); } catch { return; }
  if (!/^https?:$/.test(site.protocol) || !youtubeHost(site.hostname) ||
      policy.exceptions.includes(site.origin)) return;

  // Network URL rules cannot separate ads from content in the same player JSON.
  // See https://github.com/uBlockOrigin/uAssets/blob/master/filters/filters.txt
  const adKeys = new Set(['playerAds', 'adPlacements', 'adSlots', 'adBreakHeartbeatParams']);
  const adMarker = /"(?:playerAds|adPlacements|adSlots|adBreakHeartbeatParams|player_response|adSlotRenderer|adClientParams|promotedSparklesWebRenderer|inFeedAdLayoutRenderer)"\s*:/;
  const itemLists = new Set(['entries', 'contents', 'continuationItems']);
  function isAdItem(item) {
    if (item?.command?.reelWatchEndpoint?.adClientParams?.isAd === true) return true;
    const renderer = item?.richItemRenderer?.content ?? item;
    return !!(renderer?.adSlotRenderer || renderer?.promotedSparklesWebRenderer || renderer?.inFeedAdLayoutRenderer);
  }
  const parse = JSON.parse;
  const stringify = JSON.stringify;
  const restores = [];
  let active = true;
  let pending = 0;
  let interval = 0;
  let player;
  function sanitize(value) {
    if (!active || value === null || typeof value !== 'object') return value;
    const seen = new WeakSet();
    let remaining = 30000;
    function visit(node, depth) {
      if (!node || typeof node !== 'object' || depth > 40 || --remaining < 0 || seen.has(node)) return;
      seen.add(node);
      for (const key of Object.keys(node)) {
        try {
          if (adKeys.has(key)) { delete node[key]; continue; }
          let child = node[key];
          if (key === 'player_response' && typeof child === 'string') {
            node[key] = sanitizeText(child);
          } else {
            if (itemLists.has(key) && Array.isArray(child)) {
              const filtered = child.filter(item => !isAdItem(item));
              if (filtered.length !== child.length) node[key] = child = filtered;
            }
            visit(child, depth + 1);
          }
        } catch { /* A frozen or accessor-backed page object must not break playback. */ }
      }
    }
    visit(value, 0);
    return value;
  }
  function sanitizeText(text) {
    if (!active || typeof text !== 'string' || !adMarker.test(text)) return text;
    try { return stringify(sanitize(parse(text))); } catch { return text; }
  }
  function playerEndpoint(input) {
    try {
      const url = new URL(typeof input === 'string' ? input : input?.url ?? String(input), document.baseURI || location.href);
      return youtubeHost(url.hostname) && /^https?:$/.test(url.protocol) &&
        (/^\/youtubei\/v\d+\/(?:player|next|browse|search|get_watch|resolve_url|reel\/reel_watch_sequence)\/?$/.test(url.pathname) ||
          /^\/(?:watch|playlist)$/.test(url.pathname));
    } catch { return false; }
  }
  function patch(target, key, descriptor) {
    const before = Object.getOwnPropertyDescriptor(target, key);
    if (before && !before.configurable) return;
    try {
      Object.defineProperty(target, key, { configurable: true, ...descriptor });
      restores.push(() => {
        const current = Object.getOwnPropertyDescriptor(target, key);
        if (current?.value !== descriptor.value || current?.get !== descriptor.get || current?.set !== descriptor.set) return;
        if (before) Object.defineProperty(target, key, before);
        else delete target[key];
      });
    } catch { /* Another script may have locked a built-in. */ }
  }
  for (const key of ['ytInitialPlayerResponse', 'ytInitialData', 'playerResponse', 'ytplayer']) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key);
    if (before && (!before.configurable || before.get || before.set || !before.writable)) {
      try { sanitize(globalThis[key]); } catch {}
      continue;
    }
    let current = sanitize(before?.value);
    const get = () => current;
    const set = value => { current = sanitize(value); };
    try {
      Object.defineProperty(globalThis, key, { configurable: true, enumerable: before?.enumerable ?? true, get, set });
      restores.push(() => {
        if (Object.getOwnPropertyDescriptor(globalThis, key)?.get !== get) return;
        if (before || current !== undefined) Object.defineProperty(globalThis, key, {
          configurable: true, enumerable: before?.enumerable ?? true, writable: true, value: current,
        });
        else delete globalThis[key];
      });
    } catch {}
  }
  function wrapResponse(response) {
    return new Proxy(response, {
      get(target, key) {
        if (key === 'json') return async () => sanitize(await target.json());
        if (key === 'text') return async () => sanitizeText(await target.text());
        if (key === 'clone') return () => wrapResponse(target.clone());
        const value = Reflect.get(target, key, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  }
  if (typeof globalThis.fetch === 'function') {
    const original = globalThis.fetch;
    patch(globalThis, 'fetch', { writable: true, value: function (...args) {
      const promise = Reflect.apply(original, this, args);
      return active && playerEndpoint(args[0])
        ? promise.then(response => response.ok ? wrapResponse(response) : response)
        : promise;
    } });
  }
  const xhr = globalThis.XMLHttpRequest?.prototype;
  if (xhr) {
    const requests = new WeakMap();
    const open = xhr.open;
    patch(xhr, 'open', { writable: true, value: function (method, url, ...args) {
      requests.set(this, playerEndpoint(url));
      return Reflect.apply(open, this, [method, url, ...args]);
    } });
    for (const key of ['responseText', 'response']) {
      const descriptor = Object.getOwnPropertyDescriptor(xhr, key);
      if (!descriptor?.get) continue;
      patch(xhr, key, { enumerable: descriptor.enumerable, get: function () {
        const value = Reflect.apply(descriptor.get, this, []);
        if (!active || !requests.get(this)) return value;
        if (key === 'response' && this.responseType === 'json') return sanitize(value);
        return sanitizeText(value);
      } });
    }
  }
  const styleId = 'slim-youtube-adblock-style';
  function visible(node) {
    return node?.getClientRects().length && getComputedStyle(node).visibility === 'visible';
  }
  function hasVisible(selector) {
    return Array.from(player.querySelectorAll(selector)).some(visible);
  }
  function playerData(method) {
    try { return player[method]?.(); } catch { return undefined; }
  }
  function update() {
    pending = 0;
    if (!active) return;
    if (!document.getElementById(styleId) && document.documentElement) {
      const style = document.createElement('style');
      style.id = styleId;
      // Keep skip controls and the video visible so blocked requests cannot leave a black player.
      style.textContent = 'ytd-ad-slot-renderer,ytd-display-ad-renderer,ytd-promoted-sparkles-web-renderer,' +
        'ytd-promoted-video-renderer,ytd-action-companion-ad-renderer,ytd-in-feed-ad-layout-renderer,' +
        'ytd-banner-promo-renderer,ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"],' +
        'ad-slot-renderer,ytm-ad-slot-renderer,ytd-rich-item-renderer:has(> #content > ytd-ad-slot-renderer),' +
        '#masthead-ad,.ytp-ad-overlay-container{display:none!important}';
      (document.head || document.documentElement).append(style);
    }
    const found = document.querySelector('#movie_player, .html5-video-player');
    if (player !== found) {
      playerObserver.disconnect();
      player = found;
      if (player) playerObserver.observe(player, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
    }
    const modernAd = player && hasVisible('[id^="ad-simple-attributed-string:"]') &&
      hasVisible('[id^="ad-button:"], [id^="visit-advertiser-link:"]');
    if (!player || !(modernAd || player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))) {
      clearInterval(interval);
      interval = 0;
      return;
    }
    if (!interval) interval = setInterval(update, 250);
    for (const skip of player.querySelectorAll('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button-container button')) {
      if (!skip.disabled && skip.getAttribute('aria-disabled') !== 'true' && visible(skip)) {
        skip.click();
        return;
      }
    }
    const debugInfo = playerData('getStatsForNerds')?.debug_info;
    if (typeof debugInfo === 'string' && debugInfo.startsWith('SSAP, AD')) {
      const progress = playerData('getProgressState');
      if (Number.isFinite(progress?.duration) && Number.isFinite(progress.current) &&
          progress.duration > 0 && progress.duration < 600 && progress.current < progress.duration) {
        try { player.seekTo?.(progress.duration); } catch {}
      }
      return;
    }
    if (!modernAd && !hasVisible('.ytp-ad-preview-container, .ytp-ad-text, .ytp-ad-player-overlay')) return;
    const video = player.querySelector('video');
    const id = new URLSearchParams(location.search).get('v') ||
      /^\/(?:embed|shorts)\/([^/]+)/.exec(location.pathname)?.[1];
    const current = playerData('getPlayerResponse')?.videoDetails;
    const content = current?.videoId === id ? current : globalThis.ytInitialPlayerResponse?.videoDetails;
    const contentLength = Number(content?.lengthSeconds);
    if (video && Number.isFinite(video.duration) && video.duration > 0 && video.duration < 600 &&
        id && content?.videoId === id && !content.isLiveContent && Number.isFinite(contentLength) && contentLength > 0 &&
        Math.abs(video.duration - contentLength) > 1 && video.currentTime < video.duration) {
      try { video.currentTime = video.duration; } catch {}
    }
  }
  function schedule() {
    if (active && !pending) pending = setTimeout(update, 80);
  }
  const playerObserver = new MutationObserver(schedule);
  const observer = new MutationObserver(() => {
    if (!player?.isConnected || !document.getElementById(styleId)) schedule();
  });
  const stop = () => {
    active = false;
    clearTimeout(pending);
    clearInterval(interval);
    observer.disconnect();
    playerObserver.disconnect();
    document.removeEventListener('yt-navigate-finish', schedule);
    document.removeEventListener('DOMContentLoaded', schedule);
    document.getElementById(styleId)?.remove();
    for (const restore of restores.reverse()) { try { restore(); } catch {} }
    if (globalThis[stateKey]?.stop === stop) delete globalThis[stateKey];
  };
  Object.defineProperty(globalThis, stateKey, { value: { stop }, configurable: true });
  observer.observe(document, { childList: true, subtree: true });
  document.addEventListener('yt-navigate-finish', schedule);
  document.addEventListener('DOMContentLoaded', schedule);
  update();
})
