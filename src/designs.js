const WIDTH = 1000;
const HEIGHT = 780;

export const artworkTemplates = [
  { id: 'envelope', label: '信封', crop: [113, 157, 774, 478] },
  { id: 'stationery', label: '信纸', crop: [238, 49, 524, 682] },
  { id: 'scarf', label: '围巾', crop: [77, 180, 846, 420] },
  { id: 'skirt', label: '裙子', crop: [181, 71, 638, 663] }
];

export const patterns = [
  { id: 'garden', label: '小花枝', ground: '#ecdace', size: [165, 148], draw: garden },
  { id: 'paper-lace', label: '粉底纸蕾丝', ground: '#f2d3d9', size: [440, 147], image: './assets/rose-paper-lace.jpg' },
  { id: 'woven-lace', label: '奶油黄织花', ground: '#f4e8b9', size: [370, 208], image: './assets/butter-woven-lace.jpg' },
  { id: 'gingham', label: '莓果格纹', ground: '#faecdf', size: [66, 66], draw: gingham },
  { id: 'stars', label: '星星', ground: '#dfdbeb', size: [130, 113], draw: stars },
  { id: 'stripes', label: '细条纹', ground: '#e5ebd9', size: [42, 42], draw: stripes },
  { id: 'dots', label: '小圆点', ground: '#e6ebee', size: [72, 68], draw: dots },
  { id: 'solid', label: '纯色', ground: '#ead8c9' }
];

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function flower(ctx, x, y, size, petal) {
  ctx.save();
  ctx.translate(x, y);
  for (let petalIndex = 0; petalIndex < 5; petalIndex++) {
    ctx.rotate(2 * Math.PI / 5);
    ctx.beginPath();
    ctx.ellipse(size * .52, 0, size * .54, size * .31, 0, 0, 2 * Math.PI);
    ctx.fillStyle = petal;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, size * .25, 0, 2 * Math.PI);
  ctx.fillStyle = '#d0a66b';
  ctx.fill();
  ctx.restore();
}

function sprig(ctx, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = '#677956';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M 0 42 C 4 26, 14 10, 3 -8 M 9 20 Q 20 13 29 8 M 6 31 Q -7 27 -17 19'));
  ctx.fillStyle = '#8b9b72';
  ctx.fill(new Path2D('M 11 25 Q 21 13 30 17 Q 24 28 11 25 M 5 34 Q -7 23 -17 29 Q -6 36 5 34 M 9 5 Q 18 -6 24 -3 Q 20 8 9 5'));
  flower(ctx, 2, -10, 10, color);
  flower(ctx, 30, 7, 7, '#b98c95');
  flower(ctx, -17, 19, 5, '#e5bdab');
  ctx.restore();
}

function garden(ctx) {
  sprig(ctx, 41, 41, -.55, '#b66f79');
  sprig(ctx, 118, 91, 2.5, '#bd808a');
  flower(ctx, 109, 30, 5, '#c98d8b');
  flower(ctx, 58, 116, 6, '#d2a695');
}

function gingham(ctx) {
  ctx.fillStyle = '#a2476261';
  ctx.fillRect(0, 0, 33, 66);
  ctx.fillRect(0, 0, 66, 33);
  ctx.fillStyle = '#fbf2dc57';
  for (let line = 1; line < 66; line += 4) {
    ctx.fillRect(line, 0, 1, 66);
    ctx.fillRect(0, line, 66, 1);
  }
}

function star(ctx, x, y, size, color, angle) {
  ctx.beginPath();
  for (let index = 0; index < 10; index++) {
    const bearing = angle + index * Math.PI / 5;
    const radius = index % 2 === 0 ? size : size * .43;
    const pointX = x + Math.cos(bearing) * radius;
    const pointY = y + Math.sin(bearing) * radius;
    if (index === 0) ctx.moveTo(pointX, pointY);
    else ctx.lineTo(pointX, pointY);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function stars(ctx) {
  star(ctx, 33, 31, 13, '#5b527c', -1.6);
  star(ctx, 96, 80, 15, '#625581', -1.9);
  star(ctx, 102, 23, 6, '#a78764', -1.1);
  star(ctx, 31, 86, 6, '#a78764', -.9);
}

function stripes(ctx) {
  ctx.fillStyle = '#59715a72';
  ctx.fillRect(0, 0, 8, 42);
  ctx.fillStyle = '#63765a4a';
  ctx.fillRect(12, 0, 2, 42);
  ctx.fillRect(36, 0, 2, 42);
}

function dots(ctx) {
  ctx.fillStyle = '#4f66758c';
  ctx.beginPath();
  ctx.arc(18, 17, 3.9, 0, 2 * Math.PI);
  ctx.arc(54, 51, 3.9, 0, 2 * Math.PI);
  ctx.fill();
}

export function loadTextures(onImage) {
  const textures = new Map();
  for (const pattern of patterns) {
    if (!pattern.size) continue;
    const tile = makeCanvas(...pattern.size);
    const ctx = tile.getContext('2d');
    if (pattern.image) {
      const image = new Image();
      image.src = pattern.image;
      image.decode().then(() => {
        ctx.drawImage(image, 0, 0, tile.width, tile.height);
        textures.set(pattern.id, tile);
        onImage(pattern.id, tile);
      }).catch(() => {});
    } else {
      pattern.draw(ctx);
      textures.set(pattern.id, tile);
    }
  }
  return textures;
}

function mix(color, target, ratio) {
  const channel = index => {
    const start = parseInt(color.slice(index, index + 2), 16);
    const end = parseInt(target.slice(index, index + 2), 16);
    return Math.round(start * (1 - ratio) + end * ratio).toString(16).padStart(2, '0');
  };
  return '#' + channel(1) + channel(3) + channel(5);
}

function fillMaterial(ctx, state, textures, width, height, x = 0, y = 0) {
  ctx.fillStyle = state.color;
  ctx.fillRect(x, y, width, height);
  const tile = textures.get(state.pattern);
  if (!tile) return;
  const pattern = ctx.createPattern(tile, 'repeat');
  pattern.setTransform(new DOMMatrix().translateSelf(x, y).scaleSelf(state.scale / 100));
  ctx.save();
  if (state.pattern.endsWith('-lace')) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = .78;
  }
  ctx.fillStyle = pattern;
  ctx.fillRect(x, y, width, height);
  ctx.restore();
}

export function paintSwatch(canvas, pattern, textures) {
  const ctx = canvas.getContext('2d');
  const scale = pattern.image ? 47 : 58;
  fillMaterial(ctx, { pattern: pattern.id, color: pattern.ground, scale }, textures, canvas.width, canvas.height);
}

function surface(ctx, path, state, textures, box, shadow) {
  if (shadow) {
    ctx.save();
    ctx.shadowColor = '#3f463761';
    ctx.shadowOffsetY = 14;
    ctx.shadowBlur = 24;
    ctx.fillStyle = state.color;
    ctx.fill(path);
    ctx.restore();
  }
  ctx.save();
  ctx.clip(path);
  fillMaterial(ctx, state, textures, box[2], box[3], box[0], box[1]);
  ctx.restore();
}

function line(ctx, path, color, width = 1.5) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(new Path2D(path));
}

function envelope(ctx, state, textures, shadow) {
  const outline = new Path2D();
  outline.roundRect(150, 194, 700, 405, 15);
  surface(ctx, outline, state, textures, [150, 194, 700, 405], shadow);
  const ink = mix(state.color, '#4c4037', .48);
  ctx.save();
  ctx.clip(outline);
  const front = new Path2D('M150 599 L390 359 Q500 432 610 359 L850 599 Z');
  ctx.fillStyle = '#fff8ef26';
  ctx.fill(front);
  line(ctx, 'M150 599 L390 359 M850 599 L610 359', ink, 2);
  const flap = new Path2D('M150 194 H850 L543 408 Q500 441 457 408 Z');
  const foldLight = ctx.createLinearGradient(0, 194, 0, 430);
  foldLight.addColorStop(0, '#fffdf44f');
  foldLight.addColorStop(1, '#5b423119');
  ctx.fillStyle = foldLight;
  ctx.fill(flap);
  line(ctx, 'M150 194 L457 408 Q500 441 543 408 L850 194', ink, 2.2);
  ctx.restore();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.stroke(outline);
  ctx.save();
  ctx.translate(500, 420);
  ctx.shadowColor = '#43342750';
  ctx.shadowOffsetY = 3;
  ctx.shadowBlur = 5;
  const seal = new Path2D();
  seal.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fillStyle = '#a15860';
  ctx.fill(seal);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(500, 420, 25, 0, Math.PI * 2);
  ctx.strokeStyle = '#d39797';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  flower(ctx, 500, 420, 14, '#d8a5a0');
}

function stationery(ctx, state, textures, shadow) {
  const outline = new Path2D();
  outline.roundRect(274, 81, 452, 618, 7);
  surface(ctx, outline, state, textures, [274, 81, 452, 618], shadow);
  ctx.strokeStyle = mix(state.color, '#645a4b', .44);
  ctx.lineWidth = 1.5;
  ctx.stroke(outline);
  const paper = new Path2D();
  paper.roundRect(310, 117, 380, 546, 4);
  ctx.fillStyle = mix(state.color, '#fffef4', .71);
  ctx.fill(paper);
  ctx.strokeStyle = mix(state.color, '#746c54', .24);
  ctx.lineWidth = 1;
  ctx.stroke(paper);
  ctx.strokeStyle = mix(state.color, '#645d47', .31);
  ctx.beginPath();
  for (let y = 196; y <= 605; y += 33) {
    ctx.moveTo(339, y);
    ctx.lineTo(661, y);
  }
  ctx.stroke();
}

function scarf(ctx, state, textures, shadow) {
  ctx.save();
  ctx.translate(500, 390);
  ctx.rotate(-.13);
  const outline = new Path2D();
  outline.roundRect(-344, -127, 688, 254, 11);
  surface(ctx, outline, state, textures, [-344, -127, 688, 254], shadow);
  const ink = mix(state.color, '#4e4438', .48);
  ctx.save();
  ctx.clip(outline);
  const folds = ctx.createLinearGradient(0, -127, 0, 127);
  for (const [position, color] of [[0, '#2e2c2517'], [.18, '#fff9dc39'], [.40, '#4e45361e'], [.50, '#fff9ef49'], [.76, '#67534022'], [1, '#302a291b']]) {
    folds.addColorStop(position, color);
  }
  ctx.fillStyle = folds;
  ctx.fillRect(-344, -127, 688, 254);
  ctx.fillStyle = mix(state.color, '#514235', .19);
  ctx.fillRect(-344, -127, 24, 254);
  ctx.fillRect(320, -127, 24, 254);
  ctx.restore();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.stroke(outline);
  line(ctx, 'M -319 -121 V 121 M 319 -121 V 121', ink, 1.3);
  ctx.strokeStyle = mix(state.color, '#534634', .22);
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const side of [-1, 1]) {
    for (let y = -111; y <= 111; y += 9) {
      const offset = Math.sin(y) * 4;
      ctx.moveTo(344 * side, y);
      ctx.quadraticCurveTo(359 * side, y + offset, (377 + offset) * side, y + 3);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function skirt(ctx, state, textures, shadow) {
  const outline = new Path2D('M 375 106 Q 500 121 625 106 C 643 265 701 450 785 646 Q 752 680 693 679 Q 639 706 563 687 Q 501 707 432 690 Q 371 703 307 680 Q 237 676 215 646 C 304 441 353 272 375 106 Z');
  surface(ctx, outline, state, textures, [215, 106, 570, 601], shadow);
  const ink = mix(state.color, '#4d4339', .45);
  ctx.save();
  ctx.clip(outline);
  const drape = ctx.createLinearGradient(214, 0, 787, 0);
  for (const [position, color] of [[0, '#46342840'], [.10, '#fff8eb3b'], [.25, '#4d40372e'], [.39, '#fff7e955'], [.50, '#503d2c24'], [.63, '#fff8e43d'], [.76, '#4b3a302e'], [.89, '#fff8eb2b'], [1, '#533d333d']]) {
    drape.addColorStop(position, color);
  }
  ctx.fillStyle = drape;
  ctx.fillRect(212, 105, 581, 605);
  ctx.fillStyle = mix(state.color, '#554838', .11);
  ctx.fill(new Path2D('M 371 104 Q 501 119 629 104 L 633 153 Q 503 175 368 154 Z'));
  line(ctx, 'M 368 153 Q 501 175 632 153', ink, 2);
  line(ctx, 'M 409 158 Q 392 345 305 677 M 467 163 Q 466 354 433 688 M 537 164 Q 538 354 563 686 M 596 158 Q 612 345 690 677', '#67514047', 2);
  line(ctx, 'M 221 630 Q 269 660 309 659 Q 374 680 432 672 Q 503 687 563 670 Q 635 683 688 659 Q 740 660 780 630', '#67514067', 2);
  ctx.restore();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.stroke(outline);
}

const renderers = { envelope, stationery, scarf, skirt };

export function renderArtwork(canvas, state, textures, shadow = true) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
  renderers[state.template](ctx, state, textures, shadow);
  ctx.restore();
}

export function exportArtwork(state, textures) {
  const preview = makeCanvas(WIDTH * 2, HEIGHT * 2);
  renderArtwork(preview, state, textures, false);
  const template = artworkTemplates.find(item => item.id === state.template);
  const [x, y, width, height] = template.crop.map(value => value * 2);
  const image = makeCanvas(width, height);
  image.getContext('2d').drawImage(preview, x, y, width, height, 0, 0, width, height);
  return image;
}
