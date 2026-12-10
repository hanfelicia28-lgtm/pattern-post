import { loadTextures, paintSwatch, renderArtwork } from './designs.js';
import { patterns, patternCategories, layouts, fonts, baseColors } from './catalog.js';
import { encodeLetter, decodeLetter } from './sharing.js';
import { skinPalettes, skinBackgrounds, skinImageUrl, normalizeSkin, applySkin } from './skins.js';

import { safeSwatch, setupInspiration } from './inspiration.js';

const $ = id => document.getElementById(id);
const draftKey = 'pattern-post.draft.v1';
const collectionKey = 'pattern-post.collection.v1';
const replyPrefix = 'pattern-post.reply.v1.';
const templates = new Map(layouts.map(choice => [choice.id, choice]));
const lettering = new Map(fonts.map(choice => [choice.id, choice]));
const materials = new Map(patterns.map(choice => [choice.id, choice]));
const customMaterial = { id: 'inspiration', label: '我的灵感花纹', ground: '#f5eddb' };
materials.set(customMaterial.id, customMaterial);
const uploadedTiles = new Map();
const postageStamps = [
  { id: 'none', label: '素信封', symbol: '', color: '#efe6d5', ink: '#63574c' },
  { id: 'flower', label: '小花来信', symbol: '✿', color: '#ecd0d8', ink: '#8b475e' },
  { id: 'moon', label: '月亮邮差', symbol: '☾', color: '#dad6ed', ink: '#60527d' },
  { id: 'star', label: '星星捎话', symbol: '✶', color: '#f4e5b7', ink: '#8a6338' }
];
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
  const image = safeSwatch(value?.image);
  const available = materials.has(value?.pattern) && (value.pattern !== 'inspiration' || image);
  return {
    ...(image ? { image } : {}),
    pattern: available ? value.pattern : fallback.pattern,
    color: typeof value?.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : fallback.color,
    scale: Number.isInteger(value?.scale) && value.scale >= 60 && value.scale <= 175 ? value.scale : fallback.scale
  };
}

function normalizeDesign(value) {
  return {
    envelope: {
      ...normalizeSurface(value?.envelope, defaults.envelope),
      stamp: postageStamps.some(stamp => stamp.id === value?.envelope?.stamp) ? value.envelope.stamp : 'none',
      postmarked: value?.envelope?.postmarked === true
    },
    paper: {
      ...normalizeSurface(value?.paper, defaults.paper),
      layout: templates.has(value?.paper?.layout) ? value.paper.layout : defaults.paper.layout,
      font: lettering.has(value?.paper?.font) ? value.paper.font : defaults.paper.font
    },
    skin: normalizeSkin(value?.skin)
  };
}

function normalizeDraft(value) {
  return {
    ...normalizeDesign(value),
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

function readReply(key) {
  try {
    const reply = JSON.parse(sessionStorage.getItem(key));
    return reply ? normalizeDraft(reply) : null;
  } catch {
    return null;
  }
}

function newKey() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');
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

function surfaceTextures(surface) {
  if (surface.pattern !== 'inspiration' || !safeSwatch(surface.image)) return textures;
  let tile = uploadedTiles.get(surface.image);
  if (!tile) {
    tile = document.createElement('canvas'); tile.width = 160; tile.height = 160;
    uploadedTiles.set(surface.image, tile);
    const image = new Image(); image.src = surface.image;
    image.decode().then(() => {
      if (image.width > 512 || image.height > 512) return;
      tile.width = image.width; tile.height = image.height;
      tile.getContext('2d').drawImage(image, 0, 0);
      studioEnvelopeKey = '';
      if (!$('studio').hidden) { renderPatterns(); render(); }
      if (!$('reader').hidden && readerLetter) {
        paintEnvelope($('reader-envelope'), readerLetter.envelope);
        paperPattern($('reader-paper').firstElementChild, readerLetter.paper);
      }
      for (const { design, envelope, paper } of collectionSamples) {
        paintEnvelope(envelope, design.envelope); paperPattern(paper, design.paper, .34);
      }
    }).catch(() => {});
  }
  const result = new Map(textures); result.set('inspiration', tile); return result;
}

function paintEnvelope(canvas, surface) {
  renderArtwork(canvas, { ...surface, template: 'envelope' }, surfaceTextures(surface));
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(canvas.width / 1000, canvas.height / 780);
  const stamp = postageStamps.find(item => item.id === surface.stamp);
  if (stamp && stamp.id !== 'none') {
    ctx.save();
    ctx.translate(755, 261);
    ctx.rotate(.06);
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(-43, -49, 86, 98);
    ctx.fillStyle = stamp.color;
    ctx.fillRect(-35, -41, 70, 82);
    ctx.strokeStyle = stamp.ink;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([2, 4]);
    ctx.strokeRect(-39, -45, 78, 90);
    ctx.fillStyle = stamp.ink;
    ctx.textAlign = 'center';
    ctx.font = '40px Georgia, serif';
    ctx.fillText(stamp.symbol, 0, 7);
    ctx.font = '11px SimSun, serif';
    ctx.fillText('花色邮局', 0, 30);
    ctx.restore();
  }
  if (surface.postmarked) {
    ctx.save();
    ctx.translate(683, 286);
    ctx.rotate(-.2);
    ctx.strokeStyle = ctx.fillStyle = '#4d5d63cc';
    ctx.lineWidth = 2.4;
    for (const radius of [45, 38]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = '15px SimSun, serif';
    ctx.fillText('花色邮局', 0, -5);
    ctx.font = '11px SimSun, serif';
    ctx.fillText('寄出心意', 0, 16);
    for (const y of [-13, 0, 13]) {
      ctx.beginPath();
      ctx.moveTo(45, y);
      ctx.bezierCurveTo(67, y - 13, 79, y + 13, 110, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function paperPattern(article, surface, ratio = 1) {
  const tile = surfaceTextures(surface).get(surface.pattern);
  if (tile) {
    article.style.setProperty('--pattern', 'url("' + (surface.pattern === 'inspiration' ? surface.image : textureUrls.get(surface.pattern)) + '")');
    const scale = surface.scale * ratio / 100;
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

const replyId = new URL(location.href).searchParams.get('reply');
const replyKey = /^[a-f0-9]{32}$/.test(replyId) ? replyPrefix + replyId : '';
const savedReply = replyKey ? readReply(replyKey) : null;
const draft = savedReply || loadDraft();
let draftStoreKey = savedReply ? replyKey : draftKey;
let activePanel = 'paper';
let activeCategory = 'all';
let frame = 0;
let readerLetter = null;
let studioEnvelopeKey = '';
let collectionSamples = [];
let openingAnimation = null;

function paintStudioEnvelope() {
  const { pattern, color, scale, stamp, postmarked } = draft.envelope;
  const nextKey = [pattern, color, scale, stamp, postmarked, draft.envelope.image, textures.has(pattern)].join('|');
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
  if ($('collection-dialog').open) {
    for (const { design, envelope, paper } of collectionSamples) {
      if (design.envelope.pattern === id) paintEnvelope(envelope, design.envelope);
      if (design.paper.pattern === id) paperPattern(paper, design.paper, .34);
    }
  }
}

function commit() {
  try {
    if (draftStoreKey === draftKey) localStorage.setItem(draftKey, JSON.stringify(draft));
    else if (draftStoreKey) sessionStorage.setItem(draftStoreKey, JSON.stringify(draft));
  } catch {}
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
  $('postage').hidden = !envelope;
  setPressed($('postage-stamps'), draft.envelope.stamp);
  $('clear-postmark').hidden = !draft.envelope.postmarked;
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
  for (const pattern of [...(activeSurface().image ? [customMaterial] : []), ...available]) {
    const button = addButton(container, pattern.id, '', 'pattern-choice', () => chooseSurface('pattern', pattern.id));
    const canvas = document.createElement('canvas');
    canvas.width = 166;
    canvas.height = 67;
    canvas.setAttribute('aria-hidden', 'true');
    paintSwatch(canvas, pattern, surfaceTextures({ ...activeSurface(), pattern: pattern.id }));
    const label = document.createElement('span');
    label.textContent = pattern.label;
    button.append(canvas, label);
  }
}

function setPanel(panel) {
  activePanel = panel;
  renderPatterns();
  render();
}

function applyDesign(design) {
  Object.assign(draft, normalizeDesign(design));
  renderPatterns();
  $('skin-image-url').value = skinImageUrl(draft.skin.image);
  $('skin-image-status').textContent = '';
  commit();
}

for (const stamp of postageStamps) {
  const button = addButton($('postage-stamps'), stamp.id, '', 'postage-choice', () => {
    draft.envelope.stamp = stamp.id;
    commit();
  });
  const symbol = document.createElement('span');
  symbol.className = 'postage-symbol';
  symbol.textContent = stamp.symbol || '—';
  symbol.setAttribute('aria-hidden', 'true');
  symbol.style.setProperty('--stamp-color', stamp.color);
  symbol.style.setProperty('--stamp-ink', stamp.ink);
  button.append(symbol, stamp.label);
}
$('postmark').addEventListener('click', () => {
  draft.envelope.postmarked = true;
  commit();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('postmark').animate([
      { transform: 'rotate(-6deg) translateY(-8px)' },
      { transform: 'rotate(-6deg) translateY(3px)', offset: .45 },
      { transform: 'rotate(-6deg) translateY(0)' }
    ], { duration: 360, easing: 'ease-out' });
    $('studio-envelope').animate([
      { translate: '0 0' }, { translate: '0 4px', offset: .4 }, { translate: '0 0' }
    ], { duration: 360, easing: 'ease-out' });
  }
  $('postage-status').textContent = '邮戳盖好了，随信寄出。';
});
$('clear-postmark').addEventListener('click', () => {
  draft.envelope.postmarked = false;
  commit();
  $('postage-status').textContent = '已清除邮戳。';
});

function readCollection() {
  try {
    const entries = JSON.parse(localStorage.getItem(collectionKey));
    if (Array.isArray(entries)) {
      return entries.filter(entry => typeof entry?.id === 'string' && typeof entry.name === 'string' && entry.design)
        .map(({ id, name, design }) => ({ id, name: cleanText(name, 32), design: normalizeDesign(design) }));
    }
  } catch {}
  return [];
}

function writeCollection(entries) {
  try {
    localStorage.setItem(collectionKey, JSON.stringify(entries));
  } catch {
    $('collection-status').textContent = '当前浏览器无法保存搭配，请检查浏览器的存储设置。';
    return false;
  }
  renderCollection(entries);
  return true;
}

function renderCollection(entries) {
  const list = $('collection-list');
  list.replaceChildren();
  collectionSamples = [];
  $('collection-empty').hidden = entries.length > 0;
  for (const { id, name, design } of entries) {
    const item = document.createElement('li');
    item.className = 'collection-item';
    const sample = document.createElement('div');
    sample.className = 'collection-sample scene';
    sample.setAttribute('aria-hidden', 'true');
    applySkin(sample, sample, { ...design.skin, image: '' });
    const envelope = document.createElement('canvas');
    envelope.width = 180;
    envelope.height = 112;
    paintEnvelope(envelope, design.envelope);
    const paper = document.createElement('span');
    paper.className = 'collection-paper';
    paper.style.setProperty('--ground', design.paper.color);
    paper.style.setProperty('--writing-ground', 'color-mix(in srgb, ' + design.paper.color + ' 43%, #fffdf3)');
    paperPattern(paper, design.paper, .34);
    sample.append(envelope, paper);
    collectionSamples.push({ design, envelope, paper });

    const text = document.createElement('div');
    const title = document.createElement('strong');
    title.className = 'collection-name';
    title.textContent = name;
    const details = document.createElement('small');
    details.className = 'collection-details';
    details.textContent = templates.get(design.paper.layout).label + ' · ' + lettering.get(design.paper.font).label;
    text.append(title, details);

    const actions = document.createElement('div');
    actions.className = 'collection-actions';
    const use = addButton(actions, id, '使用', 'quiet', () => {
      applyDesign(design);
      $('collection-dialog').close();
      $('studio-status').textContent = '已使用「' + name + '」。';
    });
    use.setAttribute('aria-label', '使用 ' + name);
    const remove = addButton(actions, id, '移除', 'quiet remove-design', () => {
      const entries = readCollection().filter(entry => entry.id !== id);
      if (writeCollection(entries)) {
        $('collection-status').textContent = '已移除「' + name + '」。';
        (list.querySelector('button') || $('design-name')).focus();
      }
    });
    remove.setAttribute('aria-label', '移除 ' + name);
    item.append(sample, text, actions);
    list.append(item);
  }
}

function openCollection(naming) {
  const input = $('design-name');
  $('collection-status').textContent = '';
  input.value = materials.get(draft.paper.pattern).label + ' · ' + templates.get(draft.paper.layout).label;
  renderCollection(readCollection());
  $('collection-dialog').showModal();
  if (naming) {
    input.focus();
    input.select();
  } else {
    ($('collection-list').querySelector('button') || input).focus();
  }
}

$('open-collection').addEventListener('click', () => openCollection(false));
$('save-design').addEventListener('click', () => openCollection(true));
$('collection-form').addEventListener('submit', event => {
  event.preventDefault();
  const input = $('design-name');
  const name = input.value.trim();
  if (!name) {
    $('collection-status').textContent = '请填写搭配名称。';
    input.focus();
    return;
  }
  const entry = { id: newKey(), name, design: normalizeDesign(draft) };
  if (writeCollection([entry, ...readCollection()])) {
    $('collection-status').textContent = '已保存「' + name + '」。';
  }
});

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
$('skin-image-url').value = skinImageUrl(draft.skin.image);
$('skin-image-form').addEventListener('submit', async event => {
  event.preventDefault();
  const input = $('skin-image-url');
  const status = $('skin-image-status');
  const submit = event.currentTarget.querySelector('button[type="submit"]');
  const skin = draft.skin;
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
      if (draft.skin === skin) status.textContent = '这张图片没能打开。请检查网址，或换一张公开可访问的图片。';
      return;
    } finally {
      clearTimeout(timer);
      submit.disabled = false;
    }
  }
  if (draft.skin !== skin) return;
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
  resetOpening();
  readerLetter = letter;
  applySkin($('reader'), $('reader'), letter.skin);
  $('studio').hidden = true;
  $('reader').hidden = false;
  $('return-to-edit').hidden = !preview;
  $('reply-in-style').hidden = preview;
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

function showReplyEditor() {
  resetOpening();
  $('reader').hidden = true;
  $('studio').hidden = false;
  renderPatterns();
  setPanel('write');
  $('body').focus();
}

$('show-reader').addEventListener('click', () => openReader(draft, true));
$('return-to-edit').addEventListener('click', () => {
  resetOpening();
  $('reader').hidden = true;
  $('studio').hidden = false;
  $('show-reader').focus();
});
function resetOpening() {
  openingAnimation?.cancel();
  openingAnimation = null;
  $('sealed').classList.remove('opening');
  $('open-letter').disabled = false;
}

$('open-letter').addEventListener('click', async () => {
  if (openingAnimation) return;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('open-letter').disabled = true;
    $('sealed').classList.add('opening');
    const animation = $('open-letter').querySelector('.envelope-scene').animate([
      { transform: 'rotate(-5deg)', opacity: 1 },
      { transform: 'rotate(-2deg) translateY(-9px)', opacity: 1, offset: .4 },
      { transform: 'rotate(3deg) translateY(50px) scale(.95)', opacity: 0 }
    ], { duration: 620, easing: 'cubic-bezier(.3,0,.25,1)', fill: 'forwards' });
    openingAnimation = animation;
    try { await animation.finished; } catch { return; }
    if (openingAnimation !== animation) return;
    resetOpening();
  }
  $('sealed').hidden = true;
  $('opened').hidden = false;
  const article = $('reader-paper').firstElementChild;
  article.tabIndex = -1;
  article.focus({ preventScroll: true });
  window.scrollTo(0, 0);
});
$('replay').addEventListener('click', () => {
  resetOpening();
  $('opened').hidden = true;
  $('sealed').hidden = false;
  window.scrollTo(0, 0);
  $('open-letter').focus({ preventScroll: true });
});

$('reply-in-style').addEventListener('click', () => {
  const reply = { ...normalizeDesign(readerLetter), to: '', from: '', body: '' };
  const id = newKey();
  const url = new URL(location.href);
  url.hash = '';
  url.searchParams.set('reply', id);
  try {
    sessionStorage.setItem(replyPrefix + id, JSON.stringify(reply));
  } catch {
    draftStoreKey = '';
    Object.assign(draft, reply);
    for (const field of ['to', 'body', 'from']) $(field).value = draft[field];
    $('skin-image-url').value = skinImageUrl(draft.skin.image);
    showReplyEditor();
    $('studio-status').textContent = '当前浏览器无法保留回信草稿，请在关闭页面前生成拆信链接。';
    return;
  }
  location.assign(url.href);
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
    url.searchParams.delete('reply');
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

async function openCurrentPage() {
  resetOpening();
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  const hash = location.hash;
  if (!hash.startsWith('#letter=')) {
    $('reader').hidden = true;
    $('studio').hidden = false;
    if (savedReply) showReplyEditor();
    else {
      renderPatterns();
      render();
    }
    return;
  }
  try {
    const raw = await decodeLetter(hash.slice('#letter='.length));
    if (location.hash !== hash) return;
    if (raw?.version !== 1 || typeof raw.body !== 'string' || !raw.body.trim()) throw new Error('Invalid letter.');
    openReader(normalizeDraft(raw), false);
  } catch {
    if (location.hash !== hash) return;
    readerLetter = null;
    $('studio').hidden = true;
    $('reader').hidden = false;
    $('return-to-edit').hidden = true;
    $('sealed').hidden = true;
    $('opened').hidden = true;
    $('invalid-link').hidden = false;
  }
}

setupInspiration({ choices: fonts, apply({ tile, color, targets, font }) {
  if (font) draft.paper.font = font;
  if (tile) {
    for (const target of targets) {
      if (target === 'background') {
        draft.skin.image = tile; draft.skin.background = 'image';
        draft.skin.palette = 'custom'; draft.skin.ground = color;
      } else Object.assign(draft[target], { pattern: 'inspiration', image: tile, color });
    }
  }
  activeCategory = 'all'; renderPatterns(); commit();
} });

window.addEventListener('hashchange', openCurrentPage);
await openCurrentPage();
