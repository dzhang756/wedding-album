'use strict';

// Numbers are zero-based photo indices. Fin. fills an unpaired right page.
const FIN = 'fin';
const TURN_MS = 1130;

// Fixed calligraphy for the facing leaf. All colours and sizing follow viewer.css.
const FIN_LETTERING = `<svg class="signature" xmlns="http://www.w3.org/2000/svg"
  viewBox="113 210 438 240" aria-hidden="true" focusable="false" fill="currentColor">
  <title>Fin.</title>
  <g stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
    <path d="M154 259C175 231 205 215 232 215C267 214 286 235 286 267
      C286 315 239 369 198 369C179 369 169 357 169 341C169 296 227 246 275 235
      L277 240C232 247 172 297 172 341C172 356 181 365 196 365
      C232 365 280 305 280 263C280 235 262 218 232 218C205 218 176 234 156 261Z"/>
    <path fill="none" stroke-width="3.4" d="M383 256C413 243 443 235 472 235
      C493 235 510 240 510 248C510 257 491 262 469 262"/>
    <path d="M267 237C340 214 421 266 486 258C502 257 510 252 510 248
      C510 260 488 267 458 267C385 267 326 231 268 242Z"/>
    <path d="M389 257C357 273 332 302 308 348C281 405 229 445 177 445
      C139 445 118 429 118 409C118 398 124 388 135 388
      C149 388 149 411 135 411C128 411 124 406 125 399
      C115 415 132 441 174 441C223 441 249 415 276 369
      C308 316 341 276 386 255Z"/>
    <path d="M259 361C272 331 318 347 335 349C351 351 362 346 362 337
      C362 332 358 329 353 329C333 329 334 377 301 384L301 382
      C323 374 321 327 353 327C360 327 365 331 365 337
      C365 347 353 353 334 352C311 350 273 335 261 362Z"/>
    <ellipse cx="391.4" cy="323.5" rx="9.2" ry="13.6" transform="rotate(44 391.4 323.5)"/>
    <path d="M368 351H389L349 417C340 432 343 440 351 440
      C374 440 417 349 440 349L440 351C419 351 376 442 350 442
      C332 442 326 425 338 403Z"/>
    <path d="M437 349C451 348 458 360 449 376L416 440H396L435 375
      C445 358 445 350 437 351Z"/>
    <path d="M420 425C459 364 480 349 493 349C506 349 513 365 498 389
      L480 419C472 433 476 439 482 439C494 439 520 405 534 385L536 387
      C518 414 495 441 481 441C464 441 459 423 470 404L490 371
      C499 355 498 351 492 351C477 351 453 381 420 430Z"/>
    <ellipse cx="535" cy="431" rx="9.6" ry="11.7" transform="rotate(42 535 431)"/>
  </g>
</svg>`;

function spreadList(count) {
  if (!count) return [];
  const pages = [[0]];
  for (let i = 1; i < count; i += 2) {
    pages.push([i, i + 1 < count ? i + 1 : FIN]);
  }
  return pages;
}

// Accept only files inside the photos folder. Preserve extension case in each URL.
// Sort by number so that 10.jpg follows 9.jpg even if an upload was out of order.
function numberedPhotos(paths) {
  if (!Array.isArray(paths)) throw Error('Invalid photo list.');
  const items = [];
  for (const path of paths) {
    if (typeof path !== 'string') continue;
    const match = path.match(/^\/?photos\/([1-9]\d*)\.(jpe?g|png|webp)$/i);
    if (!match) continue;
    const n = Number(match[1]);
    if (!Number.isSafeInteger(n)) throw Error('Please check the photo numbers.');
    items.push({n, path: path.replace(/^\//, '')});
  }
  items.sort((a,b) => a.n - b.n);
  if (!items.length) throw Error('No numbered photos found. Start with photos/1.jpg.');
  for (let i = 0; i < items.length; i++) {
    if (i && items[i].n === items[i-1].n) throw Error('Photo number ' + items[i].n + ' occurs more than once.');
    if (items[i].n !== i + 1) throw Error('Photo ' + (i+1) + ' is missing. Use consecutive numbers from 1.');
  }
  return items.map(item => item.path);
}

function orderLocalFiles(files) {
  const paths = Array.from(files, file => 'photos/' + file.name);
  const sorted = numberedPhotos(paths);
  if (sorted.length !== paths.length) throw Error('Use only 1.jpg, 2.jpg, 3.jpg and so on. JPEG, PNG and WebP also work.');
  const filesByPath = new Map(paths.map((path,i) => [path,files[i]]));
  return sorted.map(path => filesByPath.get(path));
}

const albumViewer = (() => {
  const byId = id => document.getElementById(id);
  const book = byId('book'), board = byId('board'), stage = byId('stage');
  const prev = byId('previous'), next = byId('next');
  // Reuse the existing button, including its focus, colour and hover styles.
  const nextIcon = next.querySelector('svg');
  const nextLabel = next.getAttribute('aria-label');
  const resetIcon = nextIcon.cloneNode(false);
  resetIcon.innerHTML = `
    <path d="M27 16a11 11 0 1 1-2.9-7.45" fill="none" stroke="currentColor"
      stroke-width="1.65" stroke-linecap="round"/>
    <path d="M24.7 4.5 27 11h-7Z" fill="currentColor" stroke="currentColor"
      stroke-width="1.15" stroke-linejoin="round"/>`;
  const large = byId('enlarged'), full = byId('full-frame');
  const hint = byId('tap-tip');
  const language = navigator.language || 'en';
  const chinese = /^zh/i.test(language), vietnamese = /^vi/i.test(language);
  const traditional = /Hant|HK|TW|MO/i.test(language);
  const resetLabel = vietnamese ? 'Về trang bìa' : chinese ? '返回封面' : 'Return to cover';
  hint.lang = chinese || vietnamese ? language : 'en';
  hint.querySelector('span').textContent = vietnamese ? 'Chạm vào ảnh để phóng to' :
    chinese ? (traditional ? '輕觸照片即可放大' : '轻触照片即可放大') : 'Tap a photo to enlarge';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let data, views, index = 0, zoomIndex = 0;
  let motion = [], wanted = null, size;
  let warmed = [];
  const disabled = (el, value) => el.setAttribute('aria-disabled', String(value));

  function image(n) {
    const img = new Image();
    img.draggable = false;
    img.alt = data.descriptions?.[n] || 'Wedding photo ' + (n+1);
    img.addEventListener('error', () => {
      const notice = document.createElement('span');
      notice.className = 'load-error';
      notice.textContent = 'Photo ' + (n + 1) + ' could not load.';
      img.replaceWith(notice);
    }, {once:true});
    img.src = data.photos[n];
    return img;
  }

  // Only warm the immediate neighbours. The rest can wait on a mobile connection.
  function preload() {
    warmed = [...views[index+1] || [], ...views[index-1] || []].filter(Number.isInteger).map(n => {
      const img = new Image();
      img.fetchPriority = 'low';
      img.src = data.photos[n];
      return img;
    });
  }

  function leaf(n, side, clickable = false) {
    if (n === FIN) {
      const paper = document.createElement('div');
      paper.className = 'leaf ' + side + ' ending ' + n;
      // The page status announces the ending, including when the sheet is moving.
      paper.setAttribute('aria-hidden','true');
      paper.innerHTML = FIN_LETTERING;
      return paper;
    }
    const page = document.createElement(clickable ? 'button' : 'div');
    page.className = 'leaf ' + side + (n === 0 ? ' cover' : '');
    const print = document.createElement('span');
    print.className = 'print';
    print.append(image(n));
    page.append(print);
    if (clickable) {
      page.type = 'button';
      page.dataset.photo = n;
      page.setAttribute('aria-label', 'Enlarge photo ' + (n+1) + (data.descriptions?.[n] ? '. ' + data.descriptions[n] : ''));
      page.addEventListener('click', () => enlarge(n));
    } else page.setAttribute('aria-hidden','true');
    return page;
  }

  function layout(i) {
    // Keep the whole photograph visible, including the outer edges of landscape shots.
    const closed = i === 0;
    const ratio = Number(data.ratios?.[views[i][0]] || data.ratio) || .75;
    const pageRatio = closed ? 1 / (.862 / ratio + .112) : 1 / (.904 / ratio + .096);
    const h = Math.min(stage.clientHeight * .975, stage.clientWidth * .98 / ((closed ? 1 : 2) * pageRatio));
    const w = h * pageRatio;
    return {
      box: { width: 2 * w + 'px', height: h + 'px', fontSize: w / 100 + 'px' },
      height: h,
      offset: { transform: 'translateX(' + (closed ? -25 : 0) + '%)' }
    };
  }

  function setSize(s) {
    size = s;
    Object.assign(book.style, s.box);
    Object.assign(board.style, s.offset);
    const space = (stage.clientHeight - s.height)/2;
    hint.style.top = (stage.clientHeight-space+Math.min(38,space*.38))+'px';
    hint.classList.toggle('show',views[index].length===2 && space>57);
  }

  // Wait for the last turn to settle so a quick double-click can't skip the last spread.
  function canReset() {
    return index > 0 && index === views.length - 1 && !board.classList.contains('turning');
  }

  function status() {
    // Each turn advances the displayed number by exactly one.
    byId('current').textContent = String(index + 1);
    const end = views[index].at(-1);
    const detail = end === FIN ? '. Fin.' : '';
    byId('status').textContent = 'Page ' + (index + 1) + ' of ' + views.length + detail;
    disabled(prev,index === 0);
    const reset = canReset();
    const icon = reset ? resetIcon : nextIcon;
    if (next.firstElementChild !== icon) {
      next.replaceChildren(icon);
      next.setAttribute('aria-label', reset ? resetLabel : nextLabel);
      if (reset) next.title = resetLabel;
      else next.removeAttribute('title');
    }
    disabled(next,index === views.length - 1 && !reset);
  }

  function render(keepFocus = false) {
    const open = views[index];
    board.classList.remove('turning');
    board.replaceChildren(...open.map((n,k) => leaf(n, index === 0 || k === 1 ? 'right' : 'left',true)));
    setSize(layout(index));
    status();
    preload();
    if (keepFocus) (board.querySelector('button') || prev).focus({preventScroll:true});
  }

  function stop() {
    for (const item of motion) item.cancel();
    motion = [];
    wanted = null;
  }

  function go(to) {
    if (!views?.length || large.open || to < 0 || to >= views.length) return;
    if (motion.length) { wanted = to === index ? null : to; return; }
    if (to === index) return;
    const old = index, forward = to > old;
    const hasFocus = board.contains(document.activeElement);
    index = to;
    if (reduced.matches || !board.animate || Math.abs(to-old) !== 1) {
      render(hasFocus);
      return;
    }
    const from = views[old], dest = views[to];
    const front = forward ? from.at(-1) : from[0];
    const reverse = forward ? dest[0] : dest.at(-1);
    const stationaryLeft = forward ? from : dest;
    const stationaryRight = forward ? dest : from;
    const stack = document.createDocumentFragment();
    if (stationaryLeft.length === 2) stack.append(leaf(stationaryLeft[0],'left'));
    if (stationaryRight.length === 2) stack.append(leaf(stationaryRight[1],'right'));
    const turning = document.createElement('div');
    turning.className = 'sheet';
    turning.style.left = forward ? '50%' : '0';
    turning.style.transformOrigin = forward ? 'left center' : 'right center';
    const a = leaf(front,forward ? 'right' : 'left');
    const b = leaf(reverse,forward ? 'left' : 'right');
    b.classList.add('reverse');
    turning.append(a,b);
    stack.append(turning);
    board.classList.add('turning');
    board.replaceChildren(stack);
    status();
    const start = size, end = layout(to);
    setSize(end);
    hint.classList.remove('show');
    const opts = { duration: TURN_MS, easing: 'cubic-bezier(.37,.02,.2,1)', fill:'both' };
    const degrees = forward ? -180 : 180;
    motion = [
      book.animate([start.box,end.box],opts),
      board.animate([start.offset,end.offset],opts),
      turning.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(' + degrees + 'deg)'}],opts)
    ];
    const running = motion;
    Promise.all(running.map(a => a.finished)).then(() => {
      if (motion !== running) return;
      const queued = wanted;
      stop();
      render(hasFocus);
      if (queued !== null) go(queued);
    }).catch(() => {}); // Rotation, resizing or changing the album can cancel a turn.
  }

  function step(delta) { go((wanted ?? index) + delta); }
  function enlarge(n) {
    if (!Number.isInteger(n) || large.open || motion.length || !views[index]?.includes(n)) return;
    zoomIndex = n;
    full.replaceChildren(image(n));
    large.showModal();
  }

  function swipe(area, change) {
    let startPoint, blockTo = 0;
    area.addEventListener('touchstart', e => {
      startPoint = e.touches.length === 1 && (window.visualViewport?.scale || 1) <= 1.01 ? e.touches[0] : null;
    }, {passive:true});
    area.addEventListener('touchcancel',() => { startPoint = null; });
    area.addEventListener('touchend', e => {
      if (!startPoint) return;
      const dx = e.changedTouches[0].clientX - startPoint.clientX;
      const dy = e.changedTouches[0].clientY - startPoint.clientY;
      startPoint = null;
      if (Math.abs(dx) >= 36 && Math.abs(dx) > 1.4 * Math.abs(dy)) {
        blockTo = performance.now() + 360;
        change(dx < 0 ? 1 : -1);
      }
    }, {passive:true});
    area.addEventListener('click', e => {
      if (e.detail && performance.now() < blockTo) { e.stopPropagation(); e.preventDefault(); }
    },true);
  }

  prev.onclick = () => step(-1);
  next.onclick = () => canReset() ? go(0) : step(1);
  byId('dismiss').onclick = () => large.close();
  large.addEventListener('close', () => {
    full.replaceChildren();
    board.querySelector('[data-photo="' + zoomIndex + '"]')?.focus({preventScroll:true});
  });

  // The only swipe handler belongs to the book. The native modal makes the
  // rest of the document inert, and Escape invokes its normal close action.
  swipe(stage,step);
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !views?.length) return;
    if (large.open) {
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)) e.preventDefault();
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    switch (e.key) {
      case 'ArrowLeft': step(-1); break;
      case 'ArrowRight': step(1); break;
      case 'Home': go(0); break;
      case 'End': go(views.length-1); break;
      default: return;
    }
    e.preventDefault();
  });
  new ResizeObserver(() => {
    if (!views?.length) return;
    if (motion.length) { stop(); render(); }
    else setSize(layout(index));
  }).observe(stage);

  // Keep the explicit line break in the title. Measure the wider line at
  // the normal CSS size so turning the phone can restore that size too.
  const heading = byId('heading');
  function fitHeading() {
    const multiline = heading.textContent.includes('\n');
    heading.style.whiteSpace = multiline ? 'pre' : '';
    heading.style.width = multiline ? 'max-content' : '';
    heading.style.fontSize = '';
    if (!multiline) return;

    const available = stage.clientWidth - 4;
    const width = heading.scrollWidth;
    if (available > 0 && width > available) {
      const size = parseFloat(getComputedStyle(heading).fontSize);
      heading.style.fontSize = (size * available / width) + 'px';
    }
  }
  window.addEventListener('resize', fitHeading);
  document.fonts.ready.then(fitHeading);

  function load(config) {
    if (!config?.photos?.length) throw new Error('Include at least one photograph in the album.');
    stop();
    data = config;
    views = spreadList(config.photos.length);
    index = 0;
    heading.textContent = document.title = config.title || 'Our Wedding Album';
    byId('album').style.setProperty('--span', Math.max(143,Math.min(260,(config.ratio || 0.75)*192)) + 'vh');
    fitHeading();
    render();
  }
  // Only a locally opened source file needs the picker. The guest site builds its
  // file list once on GitHub and loads just that list before displaying the book.
  function initialise() {
    const start = byId('start'), message = byId('message');
    const controls = document.querySelector('.controls');
    function announce(text) {
      start.hidden = false;
      message.textContent = text;
      controls.style.visibility = 'hidden';
    }
    function ready(settings) {
      start.hidden = true;
      controls.style.visibility = '';
      load(settings);
    }

    if (ALBUM.photos) { ready(ALBUM); return; }
    if (location.protocol === 'file:') {
      announce('For a local preview, select all the numbered photos together. They stay on your device.');
      byId('pick-local').hidden = false;
      byId('local-files').onchange = event => {
        const files = event.target.files;
        if (!files.length) return;
        try {
          const sorted = orderLocalFiles(files);
          ready({...ALBUM, photos: sorted.map(file => URL.createObjectURL(file))});
        } catch (error) {
          announce(error.message);
        }
      };
      return;
    }

    announce('Opening album…');
    fetch('./photos.json', {cache:'no-cache'})
      .then(async response => {
        if (!response.ok) throw Error('Could not load the photo list. Please refresh the page.');
        let paths;
        try { paths = await response.json(); }
        catch { throw Error('The photo list needs a GitHub Pages build. Check that Jekyll is enabled.'); }
        return numberedPhotos(paths);
      })
      .then(photos => ready({...ALBUM, photos}))
      .catch(error => announce(error.message || 'Please refresh the album.'));
  }
  initialise();
  return {load};
})();
