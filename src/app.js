import { loadTextures, paintSwatch, renderArtwork } from './designs.js';
import { patterns, patternCategories, layouts, fonts, baseColors } from './catalog.js';
import { encodeLetter, decodeLetter } from './sharing.js';
import { skinPalettes, skinBackgrounds, skinImageUrl, normalizeSkin, applySkin } from './skins.js';

const $ = id => document.getElementById(id);
const draftKey = 'pattern-post.draft.v1';
const templates = new Map(layouts.map(choice => [choice.id, choice]));
const lettering = new Map(fonts.map(choice => [choice.id, choice]));
const materials = new Map(patterns.map(choice => [choice.id, choice]));
const defaults = {
  envelope: { pattern: 'paper-lace', color: '#ecdace', scale: 95 },
  paper: { pattern: 'leaves', color: '#dce6d4', scale: 100, layout: 'frame', font: 'soft' },
  to: '', from: '', body: ''
};
const textures = loadTextures(updateTexture);
const textureUrls = new Map([...textures].map(([id, tile]) => [id, tile.toDataURL('image/png')]));

function cleanText(text, length) {
  return typeof text === 'string' ? text.slice(0, length) : '';
}

function normalizeSurface(value, fallback) {
  const available = materials.has(value?.pattern);
  return {
    pattern: available ? value.pattern : fallback.pattern,
    color: typeof value?.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : fallback.color,
    scale: Number.isInteger(value?.scale) && value.scale >= 60 && value.scale <= 175 ? value.scale : fallback.scale
  };
}

function normalizeDraft(value) {
  return {
    envelope: normalizeSurface(value?.envelope, defaults.envelope),
    paper: {
      ...normalizeSurface(value?.paper, defaults.paper),
      layout: templates.has(value?.paper?.layout) ? value.paper.layout : defaults.paper.layout,
      font: lettering.has(value?.paper?.font) ? value.paper.font : defaults.paper.font
    },
    skin: normalizeSkin(value?.skin),
    to: cleanText(value?.to, 35),
    from: cleanText(value?.from, 35),
    body: cleanText(value?.body, 1800)
  };
}

function loadDraft() {
  try {
    return normalizeDraft(JSON.parse(localStorage.getItem(draftKey) || '{}'));
  } catch {
    return normalizeDraft(defaults);
  }
}

function addButton(container, id, label, className, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.option = id;
  button.className = className;
  if (label) button.textContent = label;
  button.addEventListener('click', onClick);
  container.append(button);
  return button;
}

function setPressed(container, value) {
  for (const option of container.querySelectorAll('[data-option]')) {
    option.setAttribute('aria-pressed', String(option.dataset.option === value));
  }
}

function paintEnvelope(canvas, surface) {
  renderArtwork(canvas, { ...surface, template: 'envelope' }, textures);
}

function paperPattern(article, surface) {
  const tile = textures.get(surface.pattern);
  if (tile) {
    article.style.setProperty('--pattern', 'url("' + textureUrls.get(surface.pattern) + '")');
    const scale = surface.scale / 100;
    article.style.setProperty('--tile-size', tile.width * scale + 'px ' + tile.height * scale + 'px');
  } else {
    article.style.setProperty('--pattern', 'none');
  }
}

function paperElement(letter, editing) {
  const article = document.createElement('article');
  article.className = 'paper';
  article.dataset.layout = letter.paper.layout;
  article.dataset.font = letter.paper.font;
  article.style.setProperty('--ground', letter.paper.color);
  article.style.setProperty('--writing-ground', 'color-mix(in srgb, ' + letter.paper.color + ' 43%, #fffdf3)');
  article.style.setProperty('--letter-font', '"' + lettering.get(letter.paper.font).family + '"');
  paperPattern(article, letter.paper);
  const inner = document.createElement('div');
  inner.className = 'paper-inner';
  if (letter.to.trim()) {
    const name = document.createElement('p');
    name.className = 'letter-to';
    name.textContent = letter.to;
    inner.append(name);
  }
  const body = document.createElement('p');
  body.className = 'letter-body';
  body.textContent = letter.body.trim() ? letter.body : editing ? '写下想寄出去的话。' : '';
  if (!letter.body.trim()) body.classList.add('empty-copy');
  inner.append(body);
  if (letter.from.trim()) {
    const signature = document.createElement('p');
    signature.className = 'letter-from';
    signature.textContent = letter.from;
    inner.append(signature);
  }
  article.append(inner);
  return article;
}

const draft = loadDraft();
let activePanel = 'paper';
let activeCategory = 'all';
let frame = 0;
let readerLetter = null;
let studioEnvelopeKey = '';

function paintStudioEnvelope() {
  const { pattern, color, scale } = draft.envelope;
  const nextKey = [pattern, color, scale, textures.has(pattern)].join('|');
  if (nextKey === studioEnvelopeKey) return;
  studioEnvelopeKey = nextKey;
  paintEnvelope($('studio-envelope'), draft.envelope);
}

function updateTexture(id, tile) {
  textureUrls.set(id, tile.toDataURL('image/png'));
  const swatch = $('patterns').querySelector('[data-option="' + id + '"] canvas');
  if (swatch) paintSwatch(swatch, materials.get(id), textures);
  if (!$('studio').hidden) {
    if (draft.envelope.pattern === id) paintStudioEnvelope();
    const paper = $('studio-paper').firstElementChild;
    if (activePanel !== 'envelope' && draft.paper.pattern === id && paper) paperPattern(paper, draft.paper);
  }
  if (!$('reader').hidden && readerLetter) {
    if (readerLetter.envelope.pattern === id) paintEnvelope($('reader-envelope'), readerLetter.envelope);
    if (readerLetter.paper.pattern === id) paperPattern($('reader-paper').firstElementChild, readerLetter.paper);
  }
}

function commit() {
  try { localStorage.setItem(draftKey, JSON.stringify(draft)); } catch {}
  $('studio-status').textContent = '';
  if (!frame) frame = requestAnimationFrame(render);
}

function activeSurface() {
  return activePanel === 'envelope' ? draft.envelope : draft.paper;
}

function chooseSurface(key, value) {
  activeSurface()[key] = value;
  commit();
}

function render() {
  frame = 0;
  const envelope = activePanel === 'envelope';
  const writing = activePanel === 'write';
  const styling = activePanel === 'skin';
  const surface = activeSurface();
  $('appearance').hidden = writing || styling;
  $('writing').hidden = !writing;
  $('skin-settings').hidden = !styling;
  $('paper-options').hidden = envelope;
  $('preview-board').dataset.arrangement = envelope ? 'envelope' : 'paper';
  $('studio-envelope').hidden = false;
  $('studio-envelope').setAttribute('aria-hidden', String(!envelope));
  $('studio-paper').hidden = envelope;
  $('preview-title').textContent = envelope ? '信封预览' : '信纸预览';
  const material = materials.get(surface.pattern).label;
  $('preview-caption').textContent = envelope ? material : material + ' · ' + templates.get(draft.paper.layout).label;
  paintStudioEnvelope();
  if (!envelope) $('studio-paper').replaceChildren(paperElement(draft, true));
  for (const button of document.querySelectorAll('[data-panel]')) {
    button.setAttribute('aria-pressed', String(button.dataset.panel === activePanel));
  }
  setPressed($('patterns'), surface.pattern);
  setPressed($('categories'), activeCategory);
  setPressed($('layouts'), draft.paper.layout);
  setPressed($('fonts'), draft.paper.font);
  setPressed($('colors'), surface.color);
  setPressed($('skin-palettes'), draft.skin.palette);
  setPressed($('skin-backgrounds'), draft.skin.background);
  $('custom-skin').hidden = draft.skin.palette !== 'custom';
  $('skin-image-form').hidden = draft.skin.background !== 'image';
  $('skin-ground').value = draft.skin.ground;
  $('skin-accent').value = draft.skin.accent;
  const customSample = $('skin-palettes').querySelector('[data-option="custom"] .palette-sample');
  customSample.style.setProperty('--palette-ground', draft.skin.ground);
  customSample.style.setProperty('--palette-accent', draft.skin.accent);
  applySkin($('studio'), $('preview-board'), draft.skin);
  $('scale').value = surface.scale;
  $('scale').disabled = surface.pattern === 'solid';
  $('scale-value').textContent = surface.pattern === 'solid' ? '—' : surface.scale + '%';
  $('letter-length').textContent = draft.body.length + ' / 1800';
}

function renderPatterns() {
  const container = $('patterns');
  container.replaceChildren();
  const category = patternCategories.find(item => item.id === activeCategory);
  const available = category ? category.patterns.map(id => materials.get(id)) : patterns;
  for (const pattern of available) {
    const button = addButton(container, pattern.id, '', 'pattern-choice', () => chooseSurface('pattern', pattern.id));
    const canvas = document.createElement('canvas');
    canvas.width = 166;
    canvas.height = 67;
    canvas.setAttribute('aria-hidden', 'true');
    paintSwatch(canvas, pattern, textures);
    const label = document.createElement('span');
    label.textContent = pattern.label;
    button.append(canvas, label);
  }
}

function setPanel(panel) {
  activePanel = panel;
  render();
}

for (const button of document.querySelectorAll('[data-panel]')) {
  button.addEventListener('click', () => setPanel(button.dataset.panel));
}
for (const layout of layouts) {
  addButton($('layouts'), layout.id, layout.label, 'choice', () => {
    draft.paper.layout = layout.id;
    commit();
  });
}
for (const font of fonts) {
  const button = addButton($('fonts'), font.id, '', 'font-choice', () => {
    draft.paper.font = font.id;
    commit();
  });
  const sample = document.createElement('strong');
  sample.textContent = '寄一封信';
  sample.setAttribute('aria-hidden', 'true');
  button.style.setProperty('--sample-font', '"' + font.family + '"');
  const label = document.createElement('small');
  label.textContent = font.label;
  button.append(sample, label);
}
for (const category of [{ id: 'all', label: '全部' }, ...patternCategories]) {
  addButton($('categories'), category.id, category.label, 'category', () => {
    activeCategory = category.id;
    renderPatterns();
    render();
  });
}
for (const color of baseColors) {
  const button = addButton($('colors'), color.value, '', 'color-choice', () => chooseSurface('color', color.value));
  button.style.setProperty('--color', color.value);
  button.title = color.label;
  button.setAttribute('aria-label', color.label);
}
for (const palette of skinPalettes) {
  const button = addButton($('skin-palettes'), palette.id, '', 'skin-option', () => {
    draft.skin.palette = palette.id;
    commit();
  });
  const sample = document.createElement('span');
  sample.className = 'skin-sample palette-sample';
  sample.style.setProperty('--palette-ground', palette.ground);
  sample.style.setProperty('--palette-accent', palette.accent);
  sample.setAttribute('aria-hidden', 'true');
  button.append(sample, palette.label);
}
for (const background of skinBackgrounds) {
  const button = addButton($('skin-backgrounds'), background.id, '', 'skin-option', () => {
    draft.skin.background = background.id;
    $('skin-image-status').textContent = '';
    commit();
  });
  const sample = document.createElement('span');
  sample.className = 'skin-sample scene';
  sample.dataset.background = background.id;
  sample.setAttribute('aria-hidden', 'true');
  button.append(sample, background.label);
}
for (const key of ['ground', 'accent']) {
  $('skin-' + key).addEventListener('input', event => {
    draft.skin[key] = event.target.value;
    commit();
  });
}
$('skin-image-url').value = draft.skin.image;
$('skin-image-form').addEventListener('submit', async event => {
  event.preventDefault();
  const input = $('skin-image-url');
  const status = $('skin-image-status');
  const submit = event.currentTarget.querySelector('button[type="submit"]');
  const entered = input.value.trim();
  const image = skinImageUrl(entered);
  if (entered && !image) {
    status.textContent = '请输入有效的 HTTPS 图片网址。';
    return;
  }
  if (image) {
    const preview = new Image();
    preview.referrerPolicy = 'no-referrer';
    preview.src = image;
    submit.disabled = true;
    status.textContent = '正在载入图片…';
    let timer;
    try {
      await Promise.race([
        preview.decode(),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Image load timed out.')), 10000); })
      ]);
    } catch {
      status.textContent = '这张图片没能打开。请检查网址，或换一张公开可访问的图片。';
      return;
    } finally {
      clearTimeout(timer);
      submit.disabled = false;
    }
  }
  draft.skin.image = image;
  if (input.value.trim() === entered) input.value = image;
  status.textContent = image ? '已应用背景图片。' : '已清除背景图片。';
  commit();
});
$('scale').addEventListener('input', event => chooseSurface('scale', event.target.valueAsNumber));
for (const field of ['to', 'body', 'from']) {
  $(field).value = draft[field];
  $(field).addEventListener('input', event => {
    draft[field] = event.target.value;
    commit();
  });
}
$('writing').addEventListener('submit', event => event.preventDefault());

function openReader(letter, preview) {
  readerLetter = letter;
  applySkin($('reader'), $('reader'), letter.skin);
  $('studio').hidden = true;
  $('reader').hidden = false;
  $('return-to-edit').hidden = !preview;
  $('make-new').hidden = preview;
  $('invalid-link').hidden = true;
  $('sealed').hidden = false;
  $('opened').hidden = true;
  $('delivery-caption').textContent = letter.to.trim() ? '给 ' + letter.to : '有一封信给你';
  paintEnvelope($('reader-envelope'), letter.envelope);
  $('reader-paper').replaceChildren(paperElement(letter, preview));
  window.scrollTo(0, 0);
  $('open-letter').focus({ preventScroll: true });
}

$('show-reader').addEventListener('click', () => openReader(draft, true));
$('return-to-edit').addEventListener('click', () => {
  $('reader').hidden = true;
  $('studio').hidden = false;
  $('show-reader').focus();
});
$('open-letter').addEventListener('click', () => {
  $('sealed').hidden = true;
  $('opened').hidden = false;
  const article = $('reader-paper').firstElementChild;
  article.tabIndex = -1;
  article.focus({ preventScroll: true });
  window.scrollTo(0, 0);
});
$('replay').addEventListener('click', () => {
  $('opened').hidden = true;
  $('sealed').hidden = false;
  window.scrollTo(0, 0);
  $('open-letter').focus({ preventScroll: true });
});

$('share').addEventListener('click', async () => {
  if (!draft.body.trim()) {
    setPanel('write');
    $('body').focus();
    $('body').reportValidity();
    return;
  }
  $('share').disabled = true;
  try {
    const skin = { ...draft.skin, image: draft.skin.background === 'image' ? draft.skin.image : '' };
    const payload = await encodeLetter({ version: 1, ...draft, skin });
    const url = new URL(location.href);
    url.hash = 'letter=' + payload;
    $('share-url').value = url.href;
    $('copy-status').textContent = '';
    $('share-dialog').showModal();
    $('share-url').select();
  } catch {
    $('studio-status').textContent = '暂时无法生成链接，请重试。';
  } finally {
    $('share').disabled = false;
  }
});
$('copy').addEventListener('click', async () => {
  const input = $('share-url');
  try {
    await navigator.clipboard.writeText(input.value);
    $('copy-status').textContent = '已复制链接。';
  } catch {
    input.focus();
    input.select();
    const copied = document.execCommand('copy');
    $('copy-status').textContent = copied ? '已复制链接。' : '链接已选中，可以手动复制。';
  }
});

if (location.hash.startsWith('#letter=')) {
  try {
    const raw = await decodeLetter(location.hash.slice('#letter='.length));
    if (raw?.version !== 1 || typeof raw.body !== 'string' || !raw.body.trim()) throw new Error('Invalid letter.');
    openReader(normalizeDraft(raw), false);
  } catch {
    $('studio').hidden = true;
    $('reader').hidden = false;
    $('sealed').hidden = true;
    $('invalid-link').hidden = false;
  }
} else {
  renderPatterns();
  render();
}
