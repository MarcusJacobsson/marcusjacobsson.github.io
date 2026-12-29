// The page behind a Room link, shared by all games. It only reads its own address:
// it never checks whether the Room exists, and it stores and sends nothing.
(() => {
  'use strict';

  const SITE = 'marcusjacobsson.github.io';

  // The same reading as the app: any letter case, O means 0, I and L mean 1. Returns null if it is
  // not a Room Code, so nothing else from the address ever reaches the page or its links.
  function readRoomCode(text) {
    const code = (text ?? '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    return /^[0-9A-HJKMNP-TV-Z]{6}$/.test(code) ? code : null;
  }

  function device() {
    const agent = navigator.userAgent;
    const touch = navigator.maxTouchPoints > 0;
    if (/Android/.test(agent)) return 'android';
    if (/iPhone|iPad|iPod/.test(agent)) return 'apple';
    // An iPad says it is a Mac, but no Mac has a touch screen.
    if (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1) return 'apple';
    // Android tablets ask for desktop sites by saying they are Linux. A Linux laptop has a pointer that can hover.
    if (/Linux/.test(agent) && touch && matchMedia('(hover: none)').matches) return 'android';
    return 'computer';
  }

  const main = document.querySelector('main');
  const { path, package: app } = main.dataset;
  const code = readRoomCode(new URLSearchParams(location.search).get('code'));

  if (code) {
    const link = `${SITE}${path}?code=${code}`;
    // Play hands the decoded referrer, "code=K7M4QX", to the app when it first runs.
    const store = `https://play.google.com/store/apps/details?id=${app}&referrer=${encodeURIComponent(`code=${code}`)}`;

    document.getElementById('code').textContent = `${code.slice(0, 3)}-${code.slice(3)}`;
    document.getElementById('get-app').href = store;
    // Names the app, so the link opens there and not in this browser again. Without the app, it opens the store.
    document.getElementById('open-app').href =
      `intent://${link}#Intent;scheme=https;package=${app};S.browser_fallback_url=${encodeURIComponent(store)};end`;
    document.getElementById('qr').append(qrCode(`https://${link}`));
  }

  const applies = new Set([device(), code ? 'code' : 'no-code']);
  for (const element of document.querySelectorAll('[data-show]')) {
    element.hidden = !element.dataset.show.split(' ').every((word) => applies.has(word));
  }
})();
