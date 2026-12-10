// Uploaded images stay in the browser. Only a small chosen swatch is saved/shared.
export function safeSwatch(value) {
  return typeof value === 'string' && value.length <= 4500 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : '';
}

function inspirationCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function imagePalette(canvas) {
  const small = inspirationCanvas(80, 80);
  const ctx = small.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, 80, 80);
  const pixels = ctx.getImageData(0, 0, 80, 80).data;
  const bins = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const key = rgb.map(v => v >> 5).join(',');
    const bin = bins.get(key) || { n: 0, rgb: [0, 0, 0] };
    bin.n++;
    rgb.forEach((v, j) => bin.rgb[j] += v);
    bins.set(key, bin);
  }
  const colors = [];
  for (const bin of [...bins.values()].sort((a, b) => b.n - a.n)) {
    const rgb = bin.rgb.map(v => Math.round(v / bin.n));
    if (colors.every(other => rgb.reduce((s, v, i) => s + (v - other[i]) ** 2, 0) > 1800)) colors.push(rgb);
    if (colors.length === 5) break;
  }
  return colors.map(rgb => '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join(''));
}

function packSwatch(source) {
  for (const edge of [240, 180, 128, 96, 64, 32]) {
    const ratio = Math.min(1, edge / Math.max(source.width, source.height));
    const tile = inspirationCanvas(source.width * ratio, source.height * ratio);
    tile.getContext('2d').drawImage(source, 0, 0, tile.width, tile.height);
    for (const quality of [.82, .64, .42]) {
      const data = tile.toDataURL('image/jpeg', quality);
      if (safeSwatch(data)) return data;
    }
  }
  throw new Error('这块花纹暂时无法保存，请缩小选区后重试。');
}

// Otsu threshold, foreground isolation and normalized ink mask for comparing letterforms.
function inkSignature(source) {
  const ratio = Math.min(1, 1200 / Math.max(source.width, source.height));
  const canvas = inspirationCanvas(source.width * ratio, source.height * ratio);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { width: w, height: h } = canvas;
  const pixels = ctx.getImageData(0, 0, w, h);
  const gray = new Uint8Array(w * h), hist = new Uint32Array(256);
  let sum = 0;
  for (let i = 0; i < gray.length; i++) {
    const j = i * 4;
    gray[i] = Math.round(pixels.data[j] * .299 + pixels.data[j + 1] * .587 + pixels.data[j + 2] * .114);
    hist[gray[i]]++; sum += gray[i];
  }
  let count = 0, subtotal = 0, best = 0, threshold = 128;
  for (let t = 0; t < 255; t++) {
    count += hist[t]; subtotal += hist[t] * t;
    if (!count || count === gray.length) continue;
    const variance = count * (gray.length - count) * (subtotal / count - (sum - subtotal) / (gray.length - count)) ** 2;
    if (variance > best) { best = variance; threshold = t; }
  }
  if (!best) throw new Error('选区里没有清晰字迹，请框住一行文字。');
  let darkBorder = 0, border = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) { border++; if (gray[y * w + x] <= threshold) darkBorder++; }
  }
  const invert = darkBorder > border / 2;
  let left = w, right = 0, top = h, bottom = 0, ink = 0;
  for (let i = 0; i < gray.length; i++) {
    const on = invert ? gray[i] > threshold : gray[i] <= threshold;
    const j = i * 4;
    pixels.data[j] = pixels.data[j + 1] = pixels.data[j + 2] = on ? 0 : 255;
    pixels.data[j + 3] = 255;
    if (on) { const x = i % w, y = Math.floor(i / w); left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); ink++; }
  }
  if (ink < 8 || right <= left || bottom <= top) throw new Error('字迹太小，请选取更清晰的文字。');
  ctx.putImageData(pixels, 0, 0);
  const normalized = inspirationCanvas(256, 64), nc = normalized.getContext('2d');
  nc.drawImage(canvas, left, top, right - left + 1, bottom - top + 1, 0, 0, 256, 64);
  const result = nc.getImageData(0, 0, 256, 64).data;
  return { data: Float32Array.from({ length: 256 * 64 }, (_, i) => 1 - result[i * 4] / 255), aspect: (right - left + 1) / (bottom - top + 1), bitmap: canvas, bounds: [left, top, right - left + 1, bottom - top + 1] };
}

function prepareTextImage(source) {
  const ink = inkSignature(source);
  const [x, y, width, height] = ink.bounds;
  const scale = Math.min(3, 110 / height, 2200 / width);
  const canvas = inspirationCanvas(width * scale + 40, height * scale + 40);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(ink.bitmap, x, y, width, height, 20, 20, width * scale, height * scale);
  return canvas;
}

export async function matchLetterforms(source, text, choices) {
  const target = inkSignature(source);
  const results = [];
  for (const font of choices) {
    const loaded = await document.fonts.load('64px "' + font.family + '"', text);
    if (!loaded.length) continue;
    let best = Infinity;
    for (const variant of ['', 'italic ', 'bold ']) {
      const sample = inspirationCanvas(2400, 140), ctx = sample.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, sample.width, sample.height);
      ctx.font = variant + '64px "' + font.family + '"';
      ctx.fillStyle = '#000'; ctx.fillText(text, 8, 94);
      const candidate = inkSignature(sample);
      let error = 0;
      for (let i = 0; i < target.data.length; i++) error += (target.data[i] - candidate.data[i]) ** 2;
      error = error / target.data.length + .12 * Math.abs(Math.log(candidate.aspect / target.aspect));
      best = Math.min(best, error);
    }
    results.push({ ...font, distance: best });
  }
  return results.sort((a, b) => a.distance - b.distance);
}

let ocrLibrary;
function loadOcrLibrary() {
  if (globalThis.Tesseract) return Promise.resolve(globalThis.Tesseract);
  if (!ocrLibrary) ocrLibrary = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => fail(), 25000);
    const fail = () => { clearTimeout(timer); script.remove(); ocrLibrary = null; reject(new Error('识字工具没能下载。可以重试，或填写图中的文字再匹配。')); };
    script.src = new URL('./assets/ocr/tesseract.min.js', document.baseURI).href;
    script.onload = () => { clearTimeout(timer); resolve(globalThis.Tesseract); };
    script.onerror = fail;
    document.head.append(script);
  });
  return ocrLibrary;
}

export function setupInspiration({ choices, apply }) {
  const el = id => document.getElementById(id);
  const dialog = el('inspiration-dialog'), canvas = el('inspiration-source');
  const status = message => { el('inspiration-status').textContent = message; };
  let source = null, selection = [0, 0, 1, 1], anchor = null, revision = 0;
  let tile = '', color = '', comparison = null, worker = null, busy = false, loadId = 0, abortRecognition = null;
  const stoppedWorkers = new WeakSet();
  async function stopWorker(value) {
    if (!value || stoppedWorkers.has(value)) return;
    stoppedWorkers.add(value);
    try { await value.terminate(); } catch {}
  }
  function crop() {
    const [x, y, w, h] = selection;
    const result = inspirationCanvas(w * source.width, h * source.height);
    const ctx = result.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, result.width, result.height);
    ctx.drawImage(source, x * source.width, y * source.height, w * source.width, h * source.height, 0, 0, result.width, result.height);
    return result;
  }
  function draw() {
    if (!source) return;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const [x, y, w, h] = selection.map((v, i) => v * (i % 2 ? canvas.height : canvas.width));
    ctx.fillStyle = '#172c2766';
    ctx.beginPath(); ctx.rect(0, 0, canvas.width, canvas.height); ctx.rect(x, y, w, h); ctx.fill('evenodd');
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
    ['x', 'y', 'w', 'h'].forEach((key, i) => el('crop-' + key).value = Math.round(selection[i] * 100));
    el('crop-size').textContent = Math.round(w) + ' × ' + Math.round(h) + ' 像素';
  }
  function changed() {
    revision++; comparison = null; el('font-results').replaceChildren(); el('inspiration-text').value = ''; draw();
  }
  function point(event) {
    const r = canvas.getBoundingClientRect();
    return [Math.max(0, Math.min(1, (event.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (event.clientY - r.top) / r.height))];
  }
  canvas.addEventListener('pointerdown', event => {
    if (!source || busy) return;
    anchor = point(event); canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!anchor) return;
    const p = point(event), x = Math.min(anchor[0], p[0]), y = Math.min(anchor[1], p[1]);
    selection = [x, y, Math.min(1 - x, Math.max(.01, Math.abs(p[0] - anchor[0]))), Math.min(1 - y, Math.max(.01, Math.abs(p[1] - anchor[1])))];
    changed();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, () => { anchor = null; });
  ['x', 'y', 'w', 'h'].forEach((key, i) => el('crop-' + key).addEventListener('input', event => {
    if (!source || busy) return;
    const value = event.target.valueAsNumber;
    if (!Number.isFinite(value)) return;
    selection[i] = Math.max(i < 2 ? 0 : .01, Math.min(i < 2 ? .99 : 1, value / 100));
    selection[2] = Math.min(selection[2], 1 - selection[0]); selection[3] = Math.min(selection[3], 1 - selection[1]); changed();
  }));
  el('crop-reset').addEventListener('click', () => { selection = [0, 0, 1, 1]; changed(); });
  el('open-inspiration').addEventListener('click', () => dialog.showModal());
  function setBusy(value) {
    busy = value;
    el('inspiration-work').disabled = value || !source;
    el('inspiration-file').disabled = value;
    el('inspiration-cancel').hidden = !value;
    el('inspiration-work').setAttribute('aria-busy', String(value));
  }
  function cancel() { revision++; abortRecognition?.(); abortRecognition = null; stopWorker(worker); worker = null; setBusy(false); }
  el('inspiration-cancel').addEventListener('click', () => { cancel(); status('已取消。可以调整选区后再试。'); });
  dialog.addEventListener('close', cancel);
  el('inspiration-file').addEventListener('change', async event => {
    const file = event.target.files[0]; if (!file) return;
    const current = ++loadId;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) { status('请选择 20 MB 以内的 JPG、PNG 或 WebP 图片。'); return; }
    const url = URL.createObjectURL(file), image = new Image();
    try {
      image.src = url; await image.decode();
      if (current !== loadId) return;
      const ratio = Math.min(1, 1800 / Math.max(image.width, image.height));
      source = inspirationCanvas(image.width * ratio, image.height * ratio);
      const ctx = source.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, source.width, source.height); ctx.drawImage(image, 0, 0, source.width, source.height);
      canvas.width = source.width; canvas.height = source.height;
      selection = [0, 0, 1, 1]; tile = ''; color = ''; changed();
      el('inspiration-empty').hidden = true; el('inspiration-editor').hidden = false;
      el('inspiration-swatch').removeAttribute('src'); el('inspiration-apply').disabled = true; el('inspiration-palette').replaceChildren(); setBusy(false);
      status('图片已打开。框住喜欢的花纹，或一行清晰文字。');
    } catch { status('这张图片没能打开，请换一张图片。'); }
    finally { URL.revokeObjectURL(url); event.target.value = ''; }
  });
  el('extract-pattern').addEventListener('click', () => {
    try {
      const selected = crop(); tile = packSwatch(selected);
      el('inspiration-swatch').src = tile;
      const colors = imagePalette(selected); color = colors[0];
      el('inspiration-palette').replaceChildren();
      for (const hex of colors) {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'color-choice';
        button.style.setProperty('--color', hex); button.setAttribute('aria-label', '使用底色 ' + hex); button.setAttribute('aria-pressed', String(hex === color));
        button.addEventListener('click', () => { color = hex; for (const b of el('inspiration-palette').children) b.setAttribute('aria-pressed', String(b === button)); });
        el('inspiration-palette').append(button);
      }
      el('inspiration-apply').disabled = false;
      status('花纹和配色已提取。选好用途后应用，也可以接着框选文字。');
    } catch (error) { status(error.message); }
  });
  el('inspiration-apply').addEventListener('click', () => {
    const targets = ['envelope', 'paper', 'background'].filter(key => el('inspiration-' + key).checked);
    if (!targets.length) { status('请至少选择信封、信纸或背景中的一项。'); return; }
    apply({ tile, color, targets }); dialog.close();
  });
  async function match(token) {
    const text = el('inspiration-text').value.trim();
    if (!text) throw new Error('请填写选区中的一行文字，再匹配字形。');
    if (!comparison) comparison = crop();
    status('正在比较字形…');
    const candidates = await matchLetterforms(comparison, text, choices);
    if (token !== revision) return;
    el('font-results').replaceChildren();
    if (!candidates.length) throw new Error('字体没能加载，请联网后重试。');
    candidates.forEach((font, index) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'font-match'; button.dataset.font = font.id;
      const sample = document.createElement('span'); sample.style.fontFamily = '"' + font.family + '"'; sample.textContent = text;
      const caption = document.createElement('small'); caption.textContent = font.label + (index === 0 ? ' · 最接近' : '') + ' — 应用字迹';
      button.append(sample, caption);
      button.addEventListener('click', () => { apply({ font: font.id }); status('已将字迹设为「' + font.label + '」。'); for (const b of el('font-results').children) b.setAttribute('aria-pressed', String(b === button)); });
      el('font-results').append(button);
    });
    status('已按字形相似度排序。这是本站字库中的近似匹配，不代表原图的准确字体名称。');
  }
  el('match-font').addEventListener('click', async () => {
    const token = ++revision; setBusy(true);
    try { await match(token); } catch (error) { if (token === revision) status(error.message); }
    finally { if (token === revision) setBusy(false); }
  });
  el('recognize-font').addEventListener('click', async () => {
    const token = ++revision; setBusy(true); el('font-results').replaceChildren();
    let currentWorker, timer, rejectRecognition;
    const failure = new Promise((_, reject) => { rejectRecognition = reject; });
    // Attach a handler immediately: cancellation can happen while the script loads.
    failure.catch(() => {});
    const abort = () => rejectRecognition(new Error('已取消识别。'));
    abortRecognition = abort;
    try {
      comparison = crop();
      const textImage = prepareTextImage(comparison);
      status('正在准备识字工具，首次使用需要下载…');
      const library = await Promise.race([loadOcrLibrary(), failure]); if (token !== revision) return;
      const task = (async () => {
        currentWorker = await library.createWorker(el('inspiration-language').value === 'eng' ? 'eng' : ['chi_sim', 'eng'], 1, {
          workerPath: new URL('./assets/ocr/worker.min.js', document.baseURI).href,
          corePath: new URL('./assets/ocr/', document.baseURI).href,
          langPath: new URL('./assets/ocr', document.baseURI).href,
          errorHandler: () => rejectRecognition(new Error('识字工具加载失败。可以重试，或填写图中文字后匹配。')),
          logger: message => { if (token === revision) status(message.status === 'recognizing text' ? '正在识别文字 ' + Math.round(message.progress * 100) + '%' : '正在载入识字工具…'); }
        });
        if (token !== revision) { await stopWorker(currentWorker); return null; }
        worker = currentWorker;
        await currentWorker.setParameters({ tessedit_pageseg_mode: '7' });
        let recognized = await currentWorker.recognize(textImage);
        if (token !== revision) return null;
        const cjk = /[\u3400-\u9fff]/;
        if (el('inspiration-language').value !== 'eng' && (!cjk.test(recognized.data.text) || recognized.data.confidence < 65)) {
          await currentWorker.setParameters({ tessedit_pageseg_mode: '13' });
          const retry = await currentWorker.recognize(textImage);
          if ((!cjk.test(recognized.data.text) && cjk.test(retry.data.text)) || retry.data.confidence > recognized.data.confidence) recognized = retry;
        }
        return recognized;
      })();
      const result = await Promise.race([task, failure, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('识别耗时较长，请重试，或填写图中文字后匹配。')), 90000); })]);
      if (token !== revision || !result) return;
      el('inspiration-text').value = result.data.text.replace(/\s+/g, ' ').replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1').trim().slice(0, 32);
      await match(token);
      if (token === revision) status('请先核对识别文字。' + el('inspiration-status').textContent);
    } catch (error) { if (token === revision) status(error.message.includes('字') || error.message.includes('识') ? error.message : '识别未完成。可以重试，或填写图中文字后匹配。'); }
    finally { clearTimeout(timer); if (abortRecognition === abort) abortRecognition = null; await stopWorker(currentWorker); if (worker === currentWorker) worker = null; if (token === revision) { revision++; setBusy(false); } }
  });
}
