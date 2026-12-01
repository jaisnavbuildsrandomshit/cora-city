import * as THREE from 'three';

function make(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content) element.textContent = content;
  return element;
}

export function createMiniatureGlass(camera, stations, { lastSlide = 10 } = {}) {
  const root = make('div', 'cityglass');
  const card = make('section', 'cityglass-card');
  const kicker = make('p', 'cityglass-kicker');
  const title = make('h1', 'cityglass-title');
  const copy = make('div', 'cityglass-copy');
  const shots = make('figure', 'cityglass-shots');
  const shotRow = make('div', 'cityglass-shot-row');
  const shotNote = make('figcaption', 'cityglass-shot-note');
  shots.append(shotRow, shotNote);
  title.id = 'cityglass-title';
  card.setAttribute('aria-labelledby', title.id);
  card.append(kicker, title, copy, shots);
  const tags = stations.map(({ id, landmark }) => {
    const element = make('span', 'cityglass-landmark', landmark.label);
    element.setAttribute('aria-hidden', 'true');
    element.hidden = true;
    root.append(element);
    return { id, element, anchor: new THREE.Vector3(...landmark.position) };
  });
  root.append(card);
  document.body.append(root);
  const projected = new THREE.Vector3();
  const viewPoint = new THREE.Vector3();
  let activeStation;
  let aerial = false;

  // `hasVisual` is true when the stop shows a diagram board or product display on the right;
  // otherwise the card is widened over the empty space.
  function show(slide, stop, hasVisual, chapterNumber) {
    card.classList.toggle('cityglass-final', slide.n === lastSlide);
    activeStation = stop.billboard;
    kicker.textContent = `${String(chapterNumber).padStart(2, '0')} · ${slide.section}`;
    title.textContent = slide.title;
    card.classList.toggle('cityglass-wide', !hasVisual);
    copy.replaceChildren(...slide.body.map((line, i) => {
      const para = make('p', '', line);
      if (slide.n === 1 && i === 0) para.className = 'cityglass-tagline';
      if (slide.n === lastSlide && i === slide.body.length - 1) para.className = 'cityglass-closing';
      return para;
    }));
    // Product images are optional: one that fails to load is dropped, and the strip hides itself
    // when none remain.
    const hideIfEmpty = () => { shots.hidden = !shotRow.children.length; };
    shotRow.replaceChildren(...(slide.images ?? []).map((src) => {
      const image = make('img', 'cityglass-shot');
      image.src = new URL(`./${src}`, import.meta.url).href;
      image.alt = src.endsWith('.svg') ? 'Cora logo' : '';
      if (src.endsWith('.svg')) image.classList.add('cityglass-logo');
      image.decoding = 'async';
      image.addEventListener('error', () => { image.remove(); hideIfEmpty(); }, { once: true });
      return image;
    }));
    hideIfEmpty();
    shotNote.textContent = slide.imageCaption ?? '';
  }

  function setFlyover(enabled) {
    if (aerial === enabled) return;
    aerial = enabled;
    card.classList.toggle('cityglass-in-flight', enabled);
    card.inert = enabled;
  }

  function update(night = 0) {
    root.classList.toggle('cityglass-night', night > .47);
    for (const { id, element, anchor } of tags) {
      if (!aerial && id !== activeStation) {
        element.hidden = true;
        continue;
      }
      viewPoint.copy(anchor).applyMatrix4(camera.matrixWorldInverse);
      projected.copy(anchor).project(camera);
      const x = (projected.x + 1) * 50;
      const y = (1 - projected.y) * 50;
      element.hidden = viewPoint.z > -3 || x < 9 || x > 91 || y < 6 || y > (aerial ? 86 : 26);
      if (!element.hidden) {
        element.style.left = `${x}%`;
        element.style.top = `${y}%`;
      }
    }
  }

  return { show, setFlyover, update, dispose: () => root.remove() };
}
