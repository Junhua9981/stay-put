export interface StayPutOptions {
  /** Only block browser gestures inside this element. Default: the whole page, when the page itself does not scroll. */
  surface?: Element | string;
  /** Cancel touchmove so a swipe never turns into a scroll or fling. Default: true. */
  block?: boolean;
  /** Warn in the console when the protection is not in effect. Default: false. */
  debug?: boolean;
}

export interface StayPutGuard {
  /** True when the page is off the top, which is what stops Threads from taking the drag. */
  check(): boolean;
  /** Remove every listener and style. */
  release(): void;
}

const FORM = 'input,textarea,select,[contenteditable]';

/** Can this element still scroll natively in the direction the finger is moving? */
function canScroll(el: Element, dx: number, dy: number): boolean {
  const vertical = Math.abs(dy) >= Math.abs(dx);
  const style = getComputedStyle(el);
  if (!/auto|scroll/.test(vertical ? style.overflowY : style.overflowX)) return false;
  const pos = vertical ? el.scrollTop : el.scrollLeft;
  const max = vertical ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
  if (max < 1) return false;
  if (!vertical && style.direction === 'rtl') return true;
  return (vertical ? dy : dx) > 0 ? pos > 0 : pos < max - 1;
}

export function stayPut(options: StayPutOptions = {}): StayPutGuard {
  // Server rendering, or a device whose main pointer is not a finger: nothing to protect.
  if (typeof document === 'undefined' || !matchMedia('(pointer: coarse)').matches) {
    return { check: () => true, release() {} };
  }

  const { surface, block = true, debug = false } = options;
  const root = document.documentElement;
  const abort = new AbortController();
  const on = (target: EventTarget, type: string, fn: (e: any) => void, opts: AddEventListenerOptions = {}) =>
    target.addEventListener(type, fn, { passive: true, signal: abort.signal, ...opts });

  // Give the page 2px to scroll, then rest at 1px. Threads closes its sheet only when the page is at the very top.
  const style = document.createElement('style');
  style.textContent = 'html{min-height:calc(100% + 2px)!important}html,body{overscroll-behavior:none!important}';
  (document.head || root).append(style);

  // Compare with 0, not 1: on some pixel ratios the browser rounds 1px to a fraction.
  const keep = () => {
    if (scrollY <= 0) scrollTo({ left: scrollX, top: 1, behavior: 'instant' as ScrollBehavior });
  };
  const check = () => scrollY > 0;
  keep();
  for (const type of ['load', 'resize', 'pageshow', 'scroll']) on(window, type, keep);
  for (const type of ['DOMContentLoaded', 'visibilitychange']) on(document, type, keep);
  on(document, 'touchstart', keep, { capture: true });

  if (block) {
    let x = 0;
    let y = 0;
    on(document, 'touchstart', (e: TouchEvent) => {
      x = e.touches[0].clientX;
      y = e.touches[0].clientY;
    }, { capture: true });

    /** A page that scrolls as a document must keep scrolling. */
    const pageScrolls = () => {
      if (root.scrollHeight - innerHeight <= 4) return false;
      const own = getComputedStyle(root).overflowY;
      return !/hidden|clip/.test(own === 'visible' && document.body ? getComputedStyle(document.body).overflowY : own);
    };

    on(document, 'touchmove', (e: TouchEvent) => {
      if (!e.cancelable) return;
      const path = e.composedPath().filter((n): n is Element => n instanceof Element);
      const area = typeof surface === 'string' ? path.find(el => el.matches(surface)) : surface;
      if (surface ? !area || !path.includes(area) : pageScrolls()) return;
      const dx = e.touches[0].clientX - x;
      const dy = e.touches[0].clientY - y;
      for (const el of path) {
        if (el === document.body || el === root) break;
        if (el.matches(FORM) || canScroll(el, dx, dy)) return;
      }
      e.preventDefault();
    }, { passive: false });
  }

  if (debug) {
    const report = () => {
      if (self !== top) console.warn('[stay-put] Running in an iframe. The top page needs stay-put too.');
      if (!check()) console.warn('[stay-put] Not protected: the page is still at the very top.');
    };
    const later = () => setTimeout(() => abort.signal.aborted || report(), 300);
    if (document.readyState === 'complete') later();
    else on(window, 'load', later);
  }

  return {
    check,
    release() {
      abort.abort();
      style.remove();
    },
  };
}
