import { safeSwatch } from './inspiration.js';

const skinBase = { palette: 'original', background: 'desk', ground: '#e1e8dc', accent: '#385549', image: '' };

export const skinPalettes = [
  { id: 'original', label: '原木工位', ground: '#e1e8dc', accent: '#385549' },
  { id: 'rose', label: '晒干的玫瑰', ground: '#ecd8d6', accent: '#8a4956' },
  { id: 'blue', label: '雾蓝窗边', ground: '#dce7ee', accent: '#345d71' },
  { id: 'yellow', label: '黄油信笺', ground: '#f4e8c4', accent: '#775838' },
  { id: 'night', label: '蓝紫夜色', ground: '#c5c3e2', accent: '#4a426c' },
  { id: 'custom', label: '自定义', ground: skinBase.ground, accent: skinBase.accent }
];

export const skinBackgrounds = [
  { id: 'desk', label: '纸纹' }, { id: 'solid', label: '纯色' }, { id: 'grid', label: '格线' },
  { id: 'dotted', label: '圆点' }, { id: 'linen', label: '细织纹' }, { id: 'lace', label: '奶油蕾丝' },
  { id: 'image', label: '自己的图片' }
];

const palettesById = new Map(skinPalettes.map(palette => [palette.id, palette]));
const backgroundIds = new Set(skinBackgrounds.map(background => background.id));

export function skinImageUrl(value) {
  try {
    if (typeof value !== 'string' || value.length > 650) return '';
    const url = new URL(value.trim());
    if (url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 650) return url.href;
  } catch {}
  return '';
}

function skinHex(value, fallback) {
  return typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value) ? value.toLowerCase() : fallback;
}

export function normalizeSkin(value) {
  return {
    palette: palettesById.has(value?.palette) ? value.palette : skinBase.palette,
    background: backgroundIds.has(value?.background) ? value.background : skinBase.background,
    ground: skinHex(value?.ground, skinBase.ground),
    accent: skinHex(value?.accent, skinBase.accent),
    image: safeSwatch(value?.image) || skinImageUrl(value?.image)
  };
}

function foregroundFor(hex) {
  const [r, g, b] = [1, 3, 5].map(index => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b > .179 ? '#090c0a' : '#ffffff';
}

export function applySkin(root, scene, skin) {
  const colors = skin.palette === 'custom' ? skin : palettesById.get(skin.palette);
  const photo = skin.background === 'image' && skin.image;
  root.style.setProperty('--skin-ground', colors.ground);
  root.style.setProperty('--skin-accent', colors.accent);
  root.style.setProperty('--skin-foreground', foregroundFor(colors.accent));
  scene.dataset.background = skin.background === 'image' && !photo ? 'solid' : skin.background;
  if (safeSwatch(photo)) scene.dataset.background = 'swatch';
  scene.style.setProperty('--skin-image', photo ? 'url(' + JSON.stringify(photo) + ')' : 'none');
}
