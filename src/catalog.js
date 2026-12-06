import { patterns } from './designs.js';

function shapes(ctx, points, color) {
  ctx.fillStyle = color;
  for (const [x, y, rx, ry, angle] of points) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function leaves(ctx) {
  ctx.strokeStyle = '#46634a86';
  ctx.lineWidth = 2;
  ctx.stroke(new Path2D('M5 124 C44 84 29 51 84 12 M115 136 Q127 109 153 90'));
  shapes(ctx, [[19, 101, 10, 4, .15], [37, 80, 15, 5, -.57], [40, 64, 12, 5, .86], [58, 38, 15, 5, -.2], [74, 20, 11, 4, -.9], [126, 115, 10, 5, .3], [145, 96, 12, 4, -.62]], '#678160ad');
}

function lemons(ctx) {
  shapes(ctx, [[38, 38, 16, 11, -.43], [116, 107, 18, 11, .39], [111, 24, 12, 8, -.34]], '#d8ac63');
  shapes(ctx, [[50, 23, 10, 4, -.5], [103, 92, 10, 4, .12], [122, 14, 8, 3, -.33]], '#73835b');
  shapes(ctx, [[33, 37, 6, 2, -.4], [116, 104, 8, 2, .4]], '#f9dfa8');
}

function violets(ctx) {
  for (const [x,y] of [[29,30],[98,60],[48,105]]) {
    ctx.strokeStyle = '#687b59';
    ctx.stroke(new Path2D('M'+x+' '+(y+28)+' Q'+(x+14)+' '+(y+18)+' '+x+' '+y));
    shapes(ctx, [[x-4,y,6,4,.3],[x+4,y,6,4,-.4],[x,y-6,4,5,0]], '#8576a5d0');
    shapes(ctx, [[x+7,y+13,7,3,-.57]], '#88996e');
  }
}

function sea(ctx) {
  ctx.strokeStyle = '#4d789789';
  ctx.lineWidth = 2.5;
  for (const y of [17, 36, 55]) {
    ctx.stroke(new Path2D('M -25 '+y+' Q 0 '+(y-12)+' 25 '+y+' T 75 '+y+' T 125 '+y));
  }
}

function tiles(ctx) {
  ctx.fillStyle = '#52788698';
  ctx.fillRect(0, 0, 23, 23);
  ctx.fillRect(23, 23, 23, 23);
  ctx.fillStyle = '#d7b87771';
  ctx.fillRect(0, 23, 23, 23);
  ctx.fillRect(23, 0, 23, 23);
}

function confetti(ctx) {
  for (const [x, y, color] of [[16,15,'#a65265'],[62,51,'#697c97'],[31,73,'#819465'],[81,18,'#c4a762'],[11,49,'#9682b0'],[69,86,'#b77e5e']]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((x % 7) / 3);
    ctx.fillStyle = color;
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }
}

function fibers(ctx) {
  ctx.lineWidth = 1;
  for (let index = 0; index < 130; index++) {
    const x = (index * 31) % 120;
    const y = (index * 47) % 117;
    ctx.strokeStyle = index % 3 ? '#6f5b4333' : '#fffeeb75';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 1 + index % 4, y + (index % 3) - 1);
    ctx.stroke();
  }
}

function speckle(ctx) {
  for (let i = 1; i <= 66; i++) {
    const x = (i * 37 + i * i) % 99;
    const y = (i * 29 + i * i * 7) % 101;
    ctx.fillStyle = i % 3 ? '#b0827250' : '#728b7062';
    ctx.fillRect(x, y, i % 4 ? 1 : 2, i % 6 ? 1 : 2);
  }
}

patterns.push(
  { id: 'leaves', label: '鼠尾草藤', ground: '#e1e9d6', size: [159, 139], draw: leaves },
  { id: 'lemons', label: '柠檬枝', ground: '#f4ebcf', size: [154, 132], draw: lemons },
  { id: 'violets', label: '野紫罗兰', ground: '#e6dfeb', size: [128, 133], draw: violets },
  { id: 'sea', label: '潮汐波纹', ground: '#e4ebef', size: [100, 62], draw: sea },
  { id: 'tiles', label: '蓝黄棋盘', ground: '#f6ecd0', size: [46, 46], draw: tiles },
  { id: 'confetti', label: '彩纸碎屑', ground: '#f4e9e1', size: [94, 99], draw: confetti },
  { id: 'fibers', label: '麻纤维纸', ground: '#e9ddc5', size: [120, 117], draw: fibers },
  { id: 'speckle', label: '再生纸点', ground: '#eae5d7', size: [99, 101], draw: speckle }
);

export const patternCategories = [
  { id: 'plants', label: '植物', patterns: ['garden', 'leaves', 'lemons', 'violets'] },
  { id: 'lace', label: '蕾丝', patterns: ['paper-lace', 'woven-lace'] },
  { id: 'geometry', label: '几何', patterns: ['gingham', 'stars', 'stripes', 'dots', 'sea', 'tiles', 'confetti'] },
  { id: 'plain', label: '纸纹', patterns: ['solid', 'fibers', 'speckle'] }
];

export const layouts = [
  { id: 'plain', label: '留白' }, { id: 'ruled', label: '横线' }, { id: 'dotted', label: '点格' },
  { id: 'frame', label: '宽花边' }, { id: 'airmail', label: '航空笺' },
  { id: 'postcard', label: '明信片' }, { id: 'folded', label: '折痕手札' }
];

export const fonts = [
  { id: 'serif', label: '宋体', family: 'Post Serif' },
  { id: 'soft', label: '小薇体', family: 'Post Soft Serif' },
  { id: 'ink', label: '毛笔楷书', family: 'Post Brush' },
  { id: 'playful', label: '快乐体', family: 'Post Playful' },
  { id: 'sans', label: '黑体', family: 'Post Sans' }
];

export const baseColors = [
  { label: '暖白', value: '#f5eddb' }, { label: '藕粉', value: '#ecdace' },
  { label: '浅草绿', value: '#dce6d4' }, { label: '淡紫', value: '#e4dced' },
  { label: '雾蓝', value: '#dbe7ec' }, { label: '奶杏', value: '#f3e1b7' },
  { label: '灰玫瑰', value: '#dfccd0' }, { label: '松石蓝', value: '#d0e3db' }
];

export { patterns };
