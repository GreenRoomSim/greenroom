/* ==========================================================================
   GreenRoom Simulator - js/early-access.js
   The early access lock screen. While enabled, visitors see a locked page and
   must enter an early access code. A correct code plays the unlock animation
   (ring closes, lock opens, welcome text) and fades to the home screen. The
   browser remembers it, so the code is only needed once per browser.

   TO OPEN THE SITE TO EVERYONE: set enabled to false. Nothing else changes.
   TO ADD / REMOVE CODES: edit the codes list (not case sensitive).

   IMPORTANT: this runs in the visitor's browser, so it is a "velvet rope", not
   real security. Anyone who reads the page's code can find the codes. Fine for
   early access; not for anything secret.

   Plain script (NOT deferred, see index.html): EarlyAccess is global.
   ========================================================================== */

'use strict';

const EARLY_ACCESS = {
  enabled: true,                              // <-- false = no lock screen, site open to everyone
  codes: ['GREENROOM-EARLY', 'WERK-ROOM'],    // <-- the valid early access codes (change these!)
  storageKey: 'greenroom-early-access'
};

const EarlyAccess = (function () {

  function isUnlocked() {
    try { return localStorage.getItem(EARLY_ACCESS.storageKey) === '1'; } catch (e) { return false; }
  }
  function remember() {
    try { localStorage.setItem(EARLY_ACCESS.storageKey, '1'); } catch (e) { /* private mode: ask again next visit */ }
  }

  if (!EARLY_ACCESS.enabled || isUnlocked()) return { locked: false };

  // Hide the app straight away (css/early-access.css) so nothing flashes before the lock screen
  document.documentElement.classList.add('ea-locked');

  const LOCK_SVG =
    '<svg class="ea-lock" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path class="ea-shackle" d="M8 11V7.5a4 4 0 0 1 8 0V11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' +
      '<rect x="5" y="11" width="14" height="10.5" rx="2.4" fill="currentColor"/>' +
      '<circle cx="12" cy="15.4" r="1.5" class="ea-keyhole"/>' +
      '<rect x="11.2" y="15.8" width="1.6" height="3" rx="0.8" class="ea-keyhole"/>' +
    '</svg>';

  const RING_R = 112;
  const RING_LEN = 2 * Math.PI * RING_R;

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function build() {
    const root = make('div', 'ea');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'ea-title');

    // The lock: green circle, ring around it
    const stage = make('div', 'ea-stage');
    stage.innerHTML =
      '<svg class="ea-ring" viewBox="0 0 240 240" aria-hidden="true" focusable="false">' +
        '<circle class="ea-ring-track" cx="120" cy="120" r="' + RING_R + '"/>' +
        '<circle class="ea-ring-glow" cx="120" cy="120" r="' + RING_R + '" style="stroke-dasharray:' + RING_LEN.toFixed(1) + ';stroke-dashoffset:' + RING_LEN.toFixed(1) + '"/>' +
      '</svg>' +
      '<div class="ea-disc">' + LOCK_SVG + '</div>';
    root.appendChild(stage);

    const title = make('h2', 'ea-title', 'Early Access');
    title.id = 'ea-title';
    const sub = make('p', 'ea-sub', 'GreenRoom Simulator is locked for now. It is open to early access members only.');
    const welcome = make('p', 'ea-welcome', 'Welcome to GreenRoom \u2013 Early Access');
    welcome.setAttribute('aria-live', 'polite');

    // Step 1: the button. Step 2: the code box (shown when the button is clicked)
    const open = make('button', 'btn ea-btn', 'Enter Early Access Code');
    open.type = 'button';

    const form = make('form', 'ea-form');
    form.hidden = true;
    form.noValidate = true;
    const input = make('input', 'ea-input');
    input.type = 'text';
    input.placeholder = 'Early access code';
    input.autocomplete = 'off';
    input.autocapitalize = 'characters';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'Early access code');
    const go = make('button', 'btn ea-btn ea-go', 'Unlock');
    go.type = 'submit';
    const message = make('p', 'ea-message');
    message.setAttribute('role', 'status');
    form.appendChild(input);
    form.appendChild(go);
    form.appendChild(message);

    root.appendChild(title);
    root.appendChild(sub);
    root.appendChild(open);
    root.appendChild(form);
    root.appendChild(welcome);
    document.body.appendChild(root);

    // ---- behaviour ----
    let wrong = 0, lockedUntil = 0, busy = false;

    open.addEventListener('click', function () {
      open.hidden = true;
      form.hidden = false;
      input.focus();
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (busy) return;
      const now = Date.now();
      if (now < lockedUntil) {
        message.textContent = 'Too many tries. Wait ' + Math.ceil((lockedUntil - now) / 1000) + ' seconds.';
        return;
      }
      const code = input.value.trim().toUpperCase();
      const ok = code !== '' && EARLY_ACCESS.codes.some(function (c) { return c.trim().toUpperCase() === code; });
      if (ok) { busy = true; unlock(); return; }

      wrong++;
      if (wrong % 5 === 0) lockedUntil = now + 15000;
      message.textContent = code === '' ? 'Enter your early access code.' : 'That code isn\u2019t valid. Please try again.';
      form.classList.remove('is-shaking');
      void form.offsetWidth;                    // restart the shake
      form.classList.add('is-shaking');
      input.select();
    });

    // Closing ring -> lock opens -> welcome text -> fade to the home screen
    function unlock() {
      remember();
      input.disabled = true;
      go.disabled = true;
      message.textContent = '';
      root.classList.add('is-unlocking');                       // the ring draws and closes (about 1.8s)
      window.setTimeout(function () { root.classList.add('is-open'); }, 1900);       // the lock opens
      window.setTimeout(function () { root.classList.add('is-welcome'); }, 2700);    // text appears
      window.setTimeout(function () {                                                // fade to home
        root.classList.add('is-leaving');
        document.documentElement.classList.remove('ea-locked');
        window.setTimeout(function () { root.remove(); }, 900);
      }, 4400);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();

  return { locked: true };

})();
