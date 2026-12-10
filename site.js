const dialog = document.querySelector('#enquiry');
const form = dialog.querySelector('form');
const review = dialog.querySelector('.review');
const heading = dialog.querySelector('h2');

for (const field of form.querySelectorAll('[data-required-message]')) {
  function clearMessage() {
    field.setCustomValidity('');
  }
  field.addEventListener('invalid', () => {
    clearMessage();
    if (field.validity.valueMissing) field.setCustomValidity(field.dataset.requiredMessage);
    else if (field.validity.typeMismatch) field.setCustomValidity(field.dataset.formatMessage);
  });
  field.addEventListener('input', clearMessage);
  form.addEventListener('reset', clearMessage);
}

function showForm() {
  heading.textContent = 'Make an enquiry';
  review.hidden = true;
  form.hidden = false;
}

document.querySelectorAll('[data-enquiry]').forEach(button => {
  button.addEventListener('click', () => {
    form.reset();
    showForm();
    form.elements.type.value = button.dataset.enquiry || 'General enquiry';
    dialog.showModal();
    form.elements.type.focus();
  });
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const list = review.querySelector('dl');
  list.replaceChildren();
  for (const field of form.querySelectorAll('[name]')) {
    const label = document.createElement('dt');
    label.textContent = field.labels[0].firstChild.textContent;
    const value = document.createElement('dd');
    value.textContent = field.value;
    list.append(label, value);
  }
  heading.textContent = 'Review your enquiry';
  form.hidden = true;
  review.hidden = false;
  document.querySelector('#edit').focus();
});

document.querySelector('#edit').addEventListener('click', () => {
  showForm();
  form.elements.type.focus();
});

dialog.querySelectorAll('.close, .finish').forEach(button => {
  button.addEventListener('click', () => dialog.close());
});
dialog.addEventListener('close', () => {
  form.reset();
  review.querySelector('dl').replaceChildren();
});

const sequence = document.querySelector('.journey-sequence');
const frame = sequence.querySelector('.arrival');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const siteMenu = document.querySelector('#site-menu');
const menuTrigger = document.querySelector('.menu-trigger');
const previewWidth = matchMedia('(min-width: 700px)');
const menuLinks = siteMenu.querySelectorAll('[data-menu-preview]');
const menuMedia = siteMenu.querySelectorAll('[data-preview]');
const skipLink = document.querySelector('.skip');
const backToTop = document.querySelector('footer a');
const homeTitle = document.title;
let activeMenuLink = null;

function setMenuPreview(link) {
  if (!previewWidth.matches || !siteMenu.open) link = null;
  if (link === activeMenuLink) return;
  activeMenuLink = link;
  siteMenu.classList.toggle('has-preview', Boolean(link));
  for (const item of menuLinks) item.classList.toggle('is-current', item === link);
  for (const media of menuMedia) {
    const selected = media.dataset.preview === link?.dataset.menuPreview;
    media.classList.toggle('is-current', selected);
    if (!(media instanceof HTMLVideoElement)) continue;
    if (!selected || motionPreference.matches) {
      media.pause();
      continue;
    }
    if (!media.hasAttribute('src')) media.src = media.dataset.src;
    media.currentTime = 0;
    media.play().catch(() => {}); // The poster remains if the browser declines playback.
  }
}

function closeMenu() {
  setMenuPreview(null);
  siteMenu.close();
  menuTrigger.setAttribute('aria-expanded', 'false');
}

if (typeof siteMenu.showModal === 'function') {
  menuTrigger.hidden = false;
  document.body.classList.add('menu-enabled');
}
menuTrigger.addEventListener('click', () => {
  siteMenu.showModal();
  menuTrigger.setAttribute('aria-expanded', 'true');
});
siteMenu.querySelector('.menu-close').addEventListener('click', closeMenu);
siteMenu.addEventListener('cancel', event => {
  event.preventDefault();
  closeMenu();
});
siteMenu.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    closeMenu();
    return; // The link's default action updates the hash and scrolls to the destination.
  }
  if (event.target !== siteMenu) return;
  const rect = siteMenu.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) closeMenu();
});
siteMenu.addEventListener('pointerover', event => {
  if (event.pointerType === 'touch' || event.target.closest('.menu-media')) return;
  setMenuPreview(event.target.closest('[data-menu-preview]'));
});
siteMenu.addEventListener('pointerleave', () => {
  setMenuPreview(siteMenu.querySelector('[data-menu-preview]:focus-visible'));
});
siteMenu.addEventListener('focusin', event => setMenuPreview(event.target.closest('[data-menu-preview]')));
previewWidth.addEventListener('change', () => setMenuPreview(null));
motionPreference.addEventListener('change', () => {
  if (motionPreference.matches) siteMenu.querySelectorAll('video').forEach(film => film.pause());
});

function syncMenuLocation() {
  const target = document.getElementById(location.hash.slice(1));
  const page = target?.matches('.page-view') ? target : null;
  const destination = page ? '#' + page.id : '#main';
  for (const link of menuLinks) {
    if (link.hash === destination) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  skipLink.hash = page ? page.id : 'journeys';
  backToTop.hash = destination;
  document.title = page ? page.querySelector('h1').textContent + ' | Clydach Mini Travel' : homeTitle;
}
window.addEventListener('hashchange', syncMenuLocation);
syncMenuLocation();

let pendingFrame = 0;
let previousProgress = -1;
const aisleFilm = frame.querySelector('.aisle-film');
const portraitJourney = matchMedia('(max-aspect-ratio: 3/4)');
let targetFilmTime = 0;
let filmRequest = null;

// The atlas contains 37 rendered views of the same mesh, seven cells per row.
const cameraRig = frame.querySelector('.camera-rig');
const turnCanvas = cameraRig.querySelector('.turn-view');
const turnContext = turnCanvas.getContext('2d');
const turnAtlas = new Image();
const replayButton = frame.querySelector('.replay-intro');
let lastView = -1;
let entranceStart = null;
let entrance = 0;

turnAtlas.addEventListener('load', () => {
  previousProgress = -1;
  queueJourneyPaint();
});

function showCameraView(index) {
  const loaded = turnContext && turnAtlas.naturalWidth === 7 * turnCanvas.width;
  const useAtlas = loaded && index !== 5 && index < 36;
  cameraRig.classList.toggle('show-turn', Boolean(useAtlas));
  if (!useAtlas || lastView === index) return;

  const size = turnCanvas.width;
  const x = (index % 7) * size;
  const y = Math.floor(index / 7) * size;
  turnContext.clearRect(0, 0, size, size);
  turnContext.drawImage(turnAtlas, x, y, size, size, 0, 0, size, size);
  lastView = index;
}

replayButton.addEventListener('click', () => {
  entranceStart = performance.now();
  entrance = 0;
  previousProgress = -1;
  queueJourneyPaint();
});

async function loadJourneyFilm() {
  if (filmRequest || !aisleFilm.canPlayType('video/mp4')) return;
  filmRequest = new AbortController();
  const { signal } = filmRequest;
  const source = portraitJourney.matches ? aisleFilm.dataset.portraitSrc : aisleFilm.dataset.src;
  aisleFilm.preload = 'auto';
  if (/^https?:/.test(new URL(source, document.baseURI).protocol)) {
    try {
      // Let the browser stream the required frames when the host supports byte ranges.
      const response = await fetch(source, { signal, headers: { Range: 'bytes=0-1' } });
      if (response.status === 200) {
        // This host sent the whole movie. A local blob makes it seekable in both directions.
        const blob = await response.blob();
        if (!signal.aborted) aisleFilm.src = URL.createObjectURL(blob);
        return;
      }
    } catch {
      if (signal.aborted) return;
      // Let the media element try the original URL if fetch is unavailable.
    }
  }
  if (!signal.aborted) aisleFilm.src = source;
}

portraitJourney.addEventListener('change', () => {
  if (filmRequest) {
    filmRequest.abort();
    filmRequest = null;
    const oldSource = aisleFilm.getAttribute('src');
    aisleFilm.classList.remove('is-ready');
    aisleFilm.removeAttribute('src');
    aisleFilm.load();
    if (oldSource?.startsWith('blob:')) URL.revokeObjectURL(oldSource);
  }
  previousProgress = -1;
  queueJourneyPaint();
});

// Seek only to the newest scroll position when rapid input outruns decoding.
function seekAisleFilm() {
  if (!Number.isFinite(aisleFilm.duration) || aisleFilm.seeking || motionPreference.matches) return;
  const time = Math.min(targetFilmTime, aisleFilm.duration - 1 / 24);
  const gap = Math.abs(aisleFilm.currentTime - time);
  if (gap >= 1 / 48) {
    // Keep the last decoded frame on screen until the browser presents the next one.
    aisleFilm.currentTime = time;
  } else if (aisleFilm.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    aisleFilm.classList.add('is-ready');
  }
}
aisleFilm.addEventListener('loadedmetadata', seekAisleFilm);
aisleFilm.addEventListener('loadeddata', seekAisleFilm);
aisleFilm.addEventListener('seeked', seekAisleFilm);
aisleFilm.addEventListener('error', () => aisleFilm.classList.remove('is-ready'));

function smoothStep(start, end, value) {
  const amount = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return amount * amount * (3 - 2 * amount);
}

function paintJourney() {
  pendingFrame = 0;
  if (motionPreference.matches) return;

  const bounds = sequence.getBoundingClientRect();
  const distance = Math.max(1, bounds.height - frame.offsetHeight);
  // Continue scrubbing while the services heading rises over the unpinned film.
  const progress = Math.max(0, Math.min(1 + frame.offsetHeight / distance, -bounds.top / distance));
  const ticking = entrance < 1 && entranceStart !== null;
  if (progress === previousProgress && !ticking) return;
  if (ticking) {
    const elapsed = (performance.now() - entranceStart) / 2600;
    entrance = Math.max(entrance, Math.min(1, elapsed), smoothStep(0, .045, progress));
  }
  previousProgress = progress;

  // Finish the roof sequence first so all the seat rows are visible before entering.
  const busProgress = Math.min(progress / .675, 1);
  const overhead = Math.min(busProgress / .38, 1);
  const windscreenAt = .675 * .93;
  const roadProgress = Math.min(1, Math.max(0, (progress - windscreenAt) / (1.1 - windscreenAt)));
  // Give the tracking shot room to show the whole minibus before services enter.
  const alongRoad = roadProgress + .55 * roadProgress * (1 - roadProgress);
  const alongAisle = smoothStep(.53, .93, busProgress);
  const enterAisle = smoothStep(.40, .54, busProgress);
  const lookForward = smoothStep(.43, .55, busProgress);
  const orbit = smoothStep(.002, .112, progress);
  const approach = smoothStep(.1, .5, overhead);
  const crossing = smoothStep(.45, .73, overhead);
  const descend = smoothStep(.8, 1, overhead);

  // Drive into the overhead pool of light, then swing down to the near front wheel.
  // The first scroll lifts the camera back over the parked bus for the cutaway.
  const driveIn = smoothStep(0, .82, entrance);
  const cameraDrop = smoothStep(.23, .96, entrance);
  const sideView = cameraDrop * (1 - orbit);
  const view = Math.round(36 - 31 * sideView);
  showCameraView(view);
  cameraRig.classList.toggle('show-roof', view === 36);
  frame.style.setProperty('--fallback-turn', smoothStep(15, 35, view));
  frame.style.setProperty('--arrival-distance', 1 - driveIn);
  frame.style.setProperty('--travel-x', (5 * sideView) + 'vw');
  frame.style.setProperty('--travel-y', (2 * orbit) + 'svh');
  frame.style.setProperty('--vehicle-scale', 1 + .05 * (1 - cameraDrop) + .1 * approach + .88 * descend + 1.36 * enterAisle);
  frame.style.setProperty('--beam-angle', (-30 * sideView) + 'deg');
  frame.style.setProperty('--beam-scale', .83 + .17 * sideView + .42 * approach);
  frame.style.setProperty('--vehicle-light', .75 + .25 * driveIn);
  frame.style.setProperty('--ground-shadow', .53 * sideView);
  replayButton.hidden = progress > .012 || entrance < 1;
  frame.style.setProperty('--opening', (-21 + 175 * crossing) + '%');
  frame.style.setProperty('--roof-scale', 1 + .09 * crossing);
  frame.style.setProperty('--roof-opacity', 1 - smoothStep(.59, .75, overhead));
  frame.style.setProperty('--caption', smoothStep(.61, .76, overhead) * (1 - smoothStep(.35, .43, busProgress)));
  frame.style.setProperty('--outside-copy', 1 - smoothStep(.23, .39, overhead));
  frame.style.setProperty('--aisle-opacity', enterAisle);
  frame.style.setProperty('--aisle-scale', 1.08 - .08 * lookForward + .10 * alongAisle);
  frame.style.setProperty('--aisle-tilt', (9 * (1 - lookForward)) + 'deg');
  frame.style.setProperty('--film-opacity', lookForward);
  frame.style.setProperty('--glass-fallback', smoothStep(.48, .90, alongAisle));
  frame.style.setProperty('--glass-scale', 1 + .12 * smoothStep(0, .26, alongRoad));
  frame.style.setProperty('--road-fallback', smoothStep(.05, .23, alongRoad));
  frame.style.setProperty('--road-scale', 1.1 - .1 * alongRoad);
  frame.style.setProperty('--cabin-copy', smoothStep(.44, .53, busProgress) * (1 - smoothStep(.40, .78, alongAisle)));
  sequence.classList.toggle('near-services', progress > .94);
  // A shared windscreen frame joins the two five-second camera moves.
  targetFilmTime = Math.round((alongAisle + alongRoad) * 120) / 24;
  if (progress > .015 && !filmRequest) loadJourneyFilm();
  seekAisleFilm();
  if (ticking && entrance < 1) queueJourneyPaint();
}

function queueJourneyPaint() {
  if (!pendingFrame && !motionPreference.matches) {
    pendingFrame = requestAnimationFrame(paintJourney);
  }
}

function configureJourney() {
  sequence.classList.toggle('scroll-ready', !motionPreference.matches);
  if (motionPreference.matches) {
    replayButton.hidden = true;
    entrance = 1;
  } else {
    if (!turnAtlas.src && turnContext) turnAtlas.src = turnCanvas.dataset.atlas;
    if (entranceStart === null) {
      // Give the vehicle artwork a first paint before it starts moving.
      frame.querySelector('.hero-view').decode().catch(() => {}).then(() => {
        if (entranceStart !== null || motionPreference.matches) return;
        entranceStart = performance.now();
        if (window.scrollY > frame.clientHeight * .1) entrance = 1;
        previousProgress = -1;
        queueJourneyPaint();
      });
    }
  }
  previousProgress = -1;
  queueJourneyPaint();
}

window.addEventListener('scroll', queueJourneyPaint, { passive: true });
window.addEventListener('resize', queueJourneyPaint);
window.addEventListener('pageshow', configureJourney);
motionPreference.addEventListener('change', configureJourney);
configureJourney();
