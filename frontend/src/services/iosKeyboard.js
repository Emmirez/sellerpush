/**
 * iPhone / iPad keyboard comfort:
 *  - when a field is focused, scroll it to the middle of the visible area once the keyboard has opened,
 *    so it is never hidden behind the keyboard or the bottom menu bar;
 *  - re-centre it if the keyboard changes height (e.g. the suggestions bar appears).
 * (The no-zoom part is done in index.css.) Only runs on iOS; other devices are untouched.
 */
const isIOS = typeof navigator !== 'undefined'
  && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

const isTypingField = (el) => el && (el.tagName === 'TEXTAREA' || el.isContentEditable
  || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'file', 'color'].includes(el.type)));

function centre(el) {
  if (!el || document.activeElement !== el) return;
  const vv = window.visualViewport;
  const rect = el.getBoundingClientRect();
  const visibleHeight = vv ? vv.height : window.innerHeight;
  // Only move if the field is outside the comfortable middle band of the visible area.
  if (rect.top < 80 || rect.bottom > visibleHeight - 24) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

export function setupIOSKeyboard() {
  if (!isIOS) return;
  document.documentElement.classList.add('is-ios');
  let timer;
  document.addEventListener('focusin', (e) => {
    if (!isTypingField(e.target)) return;
    clearTimeout(timer);
    timer = setTimeout(() => centre(e.target), 320); // wait for the keyboard to finish opening
  });
  window.visualViewport?.addEventListener('resize', () => {
    const el = document.activeElement;
    if (isTypingField(el)) { clearTimeout(timer); timer = setTimeout(() => centre(el), 120); }
  });
}