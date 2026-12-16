// 蟹黄堡餐厅 Web 版 — 立体完整角色绘制（Round 2 强化厚涂冷暖光影与环境反光）
// 主厨海绵宝宝 + 三位顾客（派大星 / 蟹老板 / 章鱼哥），具备冷暖环境光、次表面暖光、立体投影与精致服装细节。

import { drawSoftShadow } from './paint.js';

const INK = '#3b1c0c';

// =========================================================================
// 1. 主厨：海绵宝宝（厚涂暖金主光 + 海底青蓝边缘反光 + 立体煎铲 + 水手帽）
// =========================================================================
export function drawChefSpongeBob(ctx, cx, cy, scale = 1, mood = 'idle', animT = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const bob = Math.sin(animT * 2.8) * 2.5;
  const spatWave = mood === 'cooking' ? Math.sin(animT * 10) * 0.22 : Math.sin(animT * 2.4) * 0.08;
  ctx.translate(0, bob);

  drawSoftShadow(ctx, 4, 96, 86, 18, 0.36);

  // ---- 左臂（握着拉丝金属孔洞煎铲，调整角度让铲头清朗醒目） ----
  ctx.save();
  ctx.translate(-56, 34);
  ctx.rotate(-0.18 + spatWave);

  const sleeveLG = ctx.createLinearGradient(-16, -12, 10, 16);
  sleeveLG.addColorStop(0, '#ffffff');
  sleeveLG.addColorStop(0.55, '#e2edf7');
  sleeveLG.addColorStop(1, '#9eb7cf');
  ctx.fillStyle = sleeveLG;
  ctx.beginPath();
  ctx.ellipse(-6, 0, 16, 12, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const armG = ctx.createLinearGradient(-34, -26, -6, 6);
  armG.addColorStop(0, '#fff58a');
  armG.addColorStop(0.55, '#f6d232');
  armG.addColorStop(1, '#c48d10');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.quadraticCurveTo(-28, -10, -34, -36);
  ctx.stroke();
  ctx.strokeStyle = armG;
  ctx.lineWidth = 10;
  ctx.stroke();

  // 标志性不锈钢孔洞煎铲（木柄 + 黄铜护圈 + 金属高光铲头）
  ctx.save();
  ctx.translate(-36, -42);
  ctx.rotate(-0.26);
  const handleG = ctx.createLinearGradient(-5, 16, 5, -24);
  handleG.addColorStop(0, '#6e3814');
  handleG.addColorStop(0.5, '#c47436');
  handleG.addColorStop(1, '#4f240a');
  ctx.fillStyle = handleG;
  ctx.beginPath();
  ctx.roundRect(-4.8, -18, 9.6, 44, 4);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#f2c152';
  ctx.fillRect(-5.2, -20, 10.4, 5);

  ctx.fillStyle = '#d3dce6';
  ctx.fillRect(-3, -36, 6, 17);
  ctx.strokeRect(-3, -36, 6, 17);

  const bladeG = ctx.createLinearGradient(-18, -74, 18, -32);
  bladeG.addColorStop(0, '#ffffff');
  bladeG.addColorStop(0.35, '#c5d8ea');
  bladeG.addColorStop(0.7, '#6f879e');
  bladeG.addColorStop(1, '#dce9f5');
  ctx.fillStyle = bladeG;
  ctx.beginPath();
  ctx.moveTo(-17, -72);
  ctx.lineTo(17, -72);
  ctx.lineTo(13, -34);
  ctx.lineTo(-13, -34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2d3b4a';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = '#405366';
  for (let s = -1; s <= 1; s++) {
    ctx.beginPath();
    ctx.roundRect(s * 8 - 2, -65, 4, 22, 2);
    ctx.fill();
  }
  ctx.restore();

  // 左手
  const handLG = ctx.createRadialGradient(-36, -40, 2, -34, -38, 12);
  handLG.addColorStop(0, '#fff799');
  handLG.addColorStop(0.65, '#f5ce2c');
  handLG.addColorStop(1, '#b88310');
  ctx.fillStyle = handLG;
  ctx.beginPath();
  ctx.arc(-35, -39, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();

  // ---- 右臂（朝向组装台招呼） ----
  ctx.save();
  ctx.translate(60, 38);
  const rWave = mood === 'happy' ? -0.45 : Math.sin(animT * 3.1 + 1) * 0.08;
  ctx.rotate(rWave);
  const sleeveRG = ctx.createLinearGradient(-8, -10, 16, 14);
  sleeveRG.addColorStop(0, '#ffffff');
  sleeveRG.addColorStop(0.55, '#d8e8f5');
  sleeveRG.addColorStop(1, '#94b0c9');
  ctx.fillStyle = sleeveRG;
  ctx.beginPath();
  ctx.ellipse(8, 0, 15, 11, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14.5;
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.quadraticCurveTo(32, 8, 36, mood === 'happy' ? -24 : 22);
  ctx.stroke();
  ctx.strokeStyle = '#f5d02c';
  ctx.lineWidth = 9.5;
  ctx.stroke();

  const hy = mood === 'happy' ? -26 : 24;
  const handRG = ctx.createRadialGradient(34, hy - 2, 2, 36, hy, 10);
  handRG.addColorStop(0, '#fff79e');
  handRG.addColorStop(1, '#c99314');
  ctx.fillStyle = handRG;
  ctx.beginPath();
  ctx.arc(36, hy, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.stroke();
  ctx.restore();

  // ---- 海绵宝宝身体 3D 侧面厚度（带海底青绿冷环境反光，增加色彩层次与厚涂立体感） ----
  ctx.save();
  const sideG = ctx.createLinearGradient(44, -66, 74, 56);
  sideG.addColorStop(0, '#e6b822');
  sideG.addColorStop(0.45, '#bd8914');
  sideG.addColorStop(0.78, '#8a6b24');
  sideG.addColorStop(1, '#5c6b54'); // 冷环境反射暗面
  ctx.fillStyle = sideG;
  ctx.beginPath();
  ctx.moveTo(46, -66);
  ctx.bezierCurveTo(66, -64, 72, -40, 68, -14);
  ctx.bezierCurveTo(72, 10, 68, 34, 62, 56);
  ctx.lineTo(44, 58);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.restore();

  // ---- 海绵宝宝正面波浪轮廓 ----
  function traceSpongeBody() {
    ctx.beginPath();
    ctx.moveTo(-54, -64);
    ctx.quadraticCurveTo(-36, -73, -18, -66);
    ctx.quadraticCurveTo(0, -74, 18, -66);
    ctx.quadraticCurveTo(36, -72, 52, -64);
    ctx.quadraticCurveTo(60, -40, 54, -18);
    ctx.quadraticCurveTo(60, 8, 52, 32);
    ctx.quadraticCurveTo(56, 46, 50, 54);
    ctx.lineTo(-52, 54);
    ctx.quadraticCurveTo(-58, 36, -54, 14);
    ctx.quadraticCurveTo(-61, -12, -55, -36);
    ctx.quadraticCurveTo(-60, -52, -54, -64);
    ctx.closePath();
  }

  traceSpongeBody();
  const bodyG = ctx.createRadialGradient(-24, -46, 10, 4, -4, 98);
  bodyG.addColorStop(0, '#fff9a8');
  bodyG.addColorStop(0.4, '#ffe13e');
  bodyG.addColorStop(0.78, '#e3ad19');
  bodyG.addColorStop(1, '#bd7e0e');
  ctx.fillStyle = bodyG;
  ctx.fill();

  ctx.save();
  traceSpongeBody();
  ctx.clip();

  // 暖橙次表面光 + 右下冷青微反光（厚涂绘画级体积光影）
  const rimG = ctx.createLinearGradient(-56, -72, 56, 56);
  rimG.addColorStop(0, 'rgba(255, 255, 232, 0.58)');
  rimG.addColorStop(0.32, 'rgba(255, 224, 150, 0.08)');
  rimG.addColorStop(0.72, 'rgba(186, 98, 22, 0.16)');
  rimG.addColorStop(1, 'rgba(42, 122, 134, 0.28)');
  ctx.fillStyle = rimG;
  ctx.fillRect(-70, -80, 140, 145);

  // 柔和海绵体肌理笔触
  const spongeDabs = [
    [-34, -28, 16, 12, 'rgba(255,252,210,0.35)'],
    [22, -40, 14, 10, 'rgba(214,142,20,0.22)'],
    [-20, 26, 18, 11, 'rgba(232,144,32,0.22)'],
    [28, 26, 16, 12, 'rgba(126,112,34,0.22)'],
  ];
  for (const [dx, dy, rx, ry, col] of spongeDabs) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(dx, dy, rx, ry, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 立体海绵气孔（深橄榄凹陷 + 暖金下唇高光）
  const pores = [
    [-40, -48, 8.8, 7.2],
    [36, -46, 7.8, 6.8],
    [-42, 24, 7.8, 7.2],
    [39, 18, 8.8, 7.8],
    [-26, 36, 5.8, 5.2],
    [26, -24, 5.2, 4.8],
    [42, -16, 4.8, 5.2],
    [-43, -12, 5.8, 5.2],
    [0, -56, 5.5, 4.2],
  ];
  for (const [px, py, rx, ry] of pores) {
    const pg = ctx.createLinearGradient(px, py - ry, px, py + ry);
    pg.addColorStop(0, '#856e12');
    pg.addColorStop(0.55, '#b8941c');
    pg.addColorStop(1, '#edd046');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 250, 198, 0.62)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(px, py, rx * 0.85, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.restore();

  traceSpongeBody();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  // ---- 服装：白衬衫（冷青影折）+ 鲜红丝绒领带 + 棕短裤腰带 ----
  const shirtG = ctx.createLinearGradient(-52, 50, 56, 76);
  shirtG.addColorStop(0, '#ffffff');
  shirtG.addColorStop(0.58, '#e3edf7');
  shirtG.addColorStop(1, '#a6bfd6');
  ctx.fillStyle = shirtG;
  ctx.beginPath();
  ctx.roundRect(-52, 50, 108, 24, [2, 2, 4, 4]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const pantsG = ctx.createLinearGradient(-52, 72, 56, 102);
  pantsG.addColorStop(0, '#a66229');
  pantsG.addColorStop(0.55, '#733e15');
  pantsG.addColorStop(1, '#472208');
  ctx.fillStyle = pantsG;
  ctx.beginPath();
  ctx.roundRect(-52, 72, 108, 28, [0, 0, 8, 8]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = '#24140a';
  for (let bx = -44; bx <= 34; bx += 26) {
    ctx.fillRect(bx, 76, 16, 6);
  }

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-26, 50);
  ctx.lineTo(-10, 66);
  ctx.lineTo(-2, 50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(26, 50);
  ctx.lineTo(10, 66);
  ctx.lineTo(2, 50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const tieG = ctx.createLinearGradient(-8, 52, 10, 84);
  tieG.addColorStop(0, '#ff685e');
  tieG.addColorStop(0.5, '#d92121');
  tieG.addColorStop(1, '#820d14');
  ctx.fillStyle = tieG;
  ctx.beginPath();
  ctx.moveTo(-7, 51);
  ctx.lineTo(7, 51);
  ctx.lineTo(5, 61);
  ctx.lineTo(11, 76);
  ctx.lineTo(0, 88);
  ctx.lineTo(-11, 76);
  ctx.lineTo(-5, 61);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 224, 214, 0.5)';
  ctx.beginPath();
  ctx.ellipse(-2, 70, 2.6, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // ---- 立体五官（宝石蓝多层虹膜 + 温润脸颊红晕 + 翘鼻 + 大门牙） ----
  const eyePositions = [-19, 18];
  for (let i = 0; i < 2; i++) {
    const ex = eyePositions[i];
    const ey = -19;
    ctx.strokeStyle = '#241208';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    for (let l = -1; l <= 1; l++) {
      const ang = -Math.PI * 0.5 + l * 0.34;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(ang) * 18, ey + Math.sin(ang) * 19);
      ctx.lineTo(ex + Math.cos(ang) * 26, ey + Math.sin(ang) * 27);
      ctx.stroke();
    }

    const sclG = ctx.createRadialGradient(ex - 5, ey - 6, 3, ex, ey, 21);
    sclG.addColorStop(0, '#ffffff');
    sclG.addColorStop(0.72, '#e8f3fc');
    sclG.addColorStop(1, '#b2cbe0');
    ctx.fillStyle = sclG;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 19, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    const irisX = ex + (i === 0 ? 2 : -2);
    const irisG = ctx.createRadialGradient(irisX - 2, ey - 2, 1, irisX, ey, 10.5);
    irisG.addColorStop(0, '#8ff0ff');
    irisG.addColorStop(0.45, '#1ca6e8');
    irisG.addColorStop(0.85, '#1062a3');
    irisG.addColorStop(1, '#1d3c78');
    ctx.fillStyle = irisG;
    ctx.beginPath();
    ctx.arc(irisX, ey + 1, 9.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0a3a63';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#14171c';
    ctx.beginPath();
    ctx.arc(irisX, ey + 1, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(irisX - 3.2, ey - 2.6, 2.9, 0, Math.PI * 2);
    ctx.arc(irisX + 2.8, ey + 3.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const cxPos of [-34, 33]) {
    const cg = ctx.createRadialGradient(cxPos, 3, 2, cxPos, 3, 14);
    cg.addColorStop(0, 'rgba(255, 108, 86, 0.85)');
    cg.addColorStop(0.6, 'rgba(255, 134, 98, 0.42)');
    cg.addColorStop(1, 'rgba(255, 134, 98, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cxPos, 3, 14, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bd4e22';
    ctx.beginPath();
    ctx.arc(cxPos - 4, 2, 1.4, 0, Math.PI * 2);
    ctx.arc(cxPos + 1, 0, 1.4, 0, Math.PI * 2);
    ctx.arc(cxPos + 4, 3, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSoftShadow(ctx, 2, 2, 10, 6, 0.25);
  const noseG = ctx.createRadialGradient(-2, -6, 2, 1, -3, 11);
  noseG.addColorStop(0, '#fff9a6');
  noseG.addColorStop(0.55, '#f8d22e');
  noseG.addColorStop(1, '#c2860e');
  ctx.fillStyle = noseG;
  ctx.beginPath();
  ctx.ellipse(0, -3, 8.5, 7, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.stroke();

  if (mood === 'oops') {
    ctx.fillStyle = '#7c1a24';
    ctx.beginPath();
    ctx.ellipse(0, 21, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#7ce2ff';
    ctx.beginPath();
    ctx.moveTo(46, -42);
    ctx.quadraticCurveTo(54, -26, 46, -24);
    ctx.quadraticCurveTo(38, -26, 46, -42);
    ctx.fill();
    ctx.strokeStyle = '#1f7ba3';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    const mouthG = ctx.createLinearGradient(0, 8, 0, 32);
    mouthG.addColorStop(0, '#66111c');
    mouthG.addColorStop(1, '#ad2336');
    ctx.fillStyle = mouthG;
    ctx.beginPath();
    ctx.moveTo(-30, 8);
    ctx.quadraticCurveTo(0, 17, 30, 8);
    ctx.quadraticCurveTo(22, 34, 0, 34);
    ctx.quadraticCurveTo(-22, 34, -30, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#ff809a';
    ctx.beginPath();
    ctx.ellipse(0, 29, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const tx of [-9, 2]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(tx, 11, 8.5, 11.5, [1, 1, 3, 3]);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.1;
      ctx.stroke();
    }
  }

  // ---- 蟹堡王水手厨师帽（带蓝紫阴影褶皱+深海蓝条纹帽带+船锚徽章） ----
  ctx.save();
  ctx.translate(-2, -68);
  ctx.rotate(-0.04);
  const hatG = ctx.createLinearGradient(-34, -34, 34, 6);
  hatG.addColorStop(0, '#ffffff');
  hatG.addColorStop(0.5, '#e6f3fc');
  hatG.addColorStop(0.85, '#b8d1e8');
  hatG.addColorStop(1, '#8da8c7');
  ctx.fillStyle = hatG;
  ctx.beginPath();
  ctx.moveTo(-34, 4);
  ctx.quadraticCurveTo(-40, -24, -18, -32);
  ctx.quadraticCurveTo(0, -37, 18, -32);
  ctx.quadraticCurveTo(40, -24, 34, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const brimG = ctx.createLinearGradient(0, -6, 0, 10);
  brimG.addColorStop(0, '#f7fbff');
  brimG.addColorStop(0.55, '#cfe3f5');
  brimG.addColorStop(1, '#98b6d4');
  ctx.fillStyle = brimG;
  ctx.beginPath();
  ctx.roundRect(-38, -5, 76, 14, 7);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 海军蓝帽檐装饰丝带
  ctx.strokeStyle = '#2672c2';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-34, 2);
  ctx.quadraticCurveTo(0, 5, 34, 2);
  ctx.stroke();

  ctx.strokeStyle = '#1966b8';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(0, -9);
  ctx.moveTo(-6, -19);
  ctx.lineTo(6, -19);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -14, 7.5, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// =========================================================================
// 2. 顾客一：派大星
// =========================================================================
export function drawCustomerPatrick(ctx, cx, cy, scale = 1, mood = 'waiting', animT = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(0, Math.sin(animT * 2.3) * 2.2);

  drawSoftShadow(ctx, 0, 118, 92, 18, 0.36);

  const armG = ctx.createLinearGradient(-84, 30, 84, 96);
  armG.addColorStop(0, '#ffb0bc');
  armG.addColorStop(0.55, '#f77f93');
  armG.addColorStop(1, '#c44b66');

  ctx.fillStyle = armG;
  ctx.beginPath();
  ctx.moveTo(-48, 30);
  ctx.bezierCurveTo(-96, 40, -104, 86, -68, 98);
  ctx.bezierCurveTo(-48, 102, -38, 80, -40, 62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.save();
  if (mood === 'happy') ctx.rotate(-0.14);
  ctx.fillStyle = armG;
  ctx.beginPath();
  ctx.moveTo(48, 30);
  ctx.bezierCurveTo(96, 36, 104, 84, 70, 96);
  ctx.bezierCurveTo(50, 102, 38, 82, 40, 62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  function tracePatrickBody() {
    ctx.beginPath();
    ctx.moveTo(0, -104);
    ctx.bezierCurveTo(28, -98, 44, -40, 56, 20);
    ctx.bezierCurveTo(68, 66, 66, 102, 54, 118);
    ctx.lineTo(-54, 118);
    ctx.bezierCurveTo(-66, 102, -68, 66, -56, 20);
    ctx.bezierCurveTo(-44, -40, -28, -98, 0, -104);
    ctx.closePath();
  }

  tracePatrickBody();
  const bodyG = ctx.createRadialGradient(-22, -36, 14, 4, 14, 132);
  bodyG.addColorStop(0, '#ffd8df');
  bodyG.addColorStop(0.35, '#ff9aa9');
  bodyG.addColorStop(0.75, '#ee6d82');
  bodyG.addColorStop(1, '#b8405a');
  ctx.fillStyle = bodyG;
  ctx.fill();

  ctx.save();
  tracePatrickBody();
  ctx.clip();

  const shadeG = ctx.createLinearGradient(-64, 0, 68, 0);
  shadeG.addColorStop(0, 'rgba(255, 240, 235, 0.34)');
  shadeG.addColorStop(0.55, 'rgba(255, 180, 190, 0)');
  shadeG.addColorStop(1, 'rgba(116, 28, 72, 0.36)');
  ctx.fillStyle = shadeG;
  ctx.fillRect(-75, -110, 150, 240);

  ctx.fillStyle = 'rgba(186, 56, 86, 0.36)';
  const spots = [[-14, -68, 4.5], [16, -52, 3.8], [-34, 46, 5.2], [32, 38, 4.5], [-22, 74, 4], [24, 68, 5]];
  for (const [sx, sy, sr] of spots) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, sr, sr * 0.8, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(145, 42, 68, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 68, 5, 0.3, Math.PI - 0.3);
  ctx.stroke();

  const shortG = ctx.createLinearGradient(0, 88, 0, 122);
  shortG.addColorStop(0, '#c6ef46');
  shortG.addColorStop(0.55, '#8bc82b');
  shortG.addColorStop(1, '#548714');
  ctx.fillStyle = shortG;
  ctx.fillRect(-70, 92, 140, 32);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-66, 92);
  ctx.quadraticCurveTo(0, 98, 66, 92);
  ctx.stroke();

  ctx.fillStyle = '#8b4bc9';
  for (const fx of [-36, -6, 28]) {
    ctx.beginPath();
    ctx.arc(fx, 108, 8, 0, Math.PI * 2);
    ctx.arc(fx + 8, 104, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  tracePatrickBody();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.strokeStyle = '#2e1612';
  ctx.lineWidth = 5.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-30, -40);
  ctx.lineTo(-10, -44);
  ctx.moveTo(10, -44);
  ctx.lineTo(30, -40);
  ctx.stroke();

  for (const ex of [-13, 13]) {
    const eg = ctx.createRadialGradient(ex - 3, -24, 2, ex, -20, 15);
    eg.addColorStop(0, '#ffffff');
    eg.addColorStop(0.75, '#f2f5fa');
    eg.addColorStop(1, '#c8d2de');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.ellipse(ex, -20, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.ellipse(ex + (ex < 0 ? 2 : -2), -19, 4.2, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + (ex < 0 ? 0.5 : -3.5), -22, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const mg = ctx.createLinearGradient(0, 2, 0, 32);
  mg.addColorStop(0, '#691224');
  mg.addColorStop(1, '#a8223d');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.moveTo(-28, 8);
  ctx.quadraticCurveTo(0, 14, 28, 8);
  ctx.quadraticCurveTo(20, 32, 0, 32);
  ctx.quadraticCurveTo(-20, 32, -28, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ff87a3';
  ctx.beginPath();
  ctx.ellipse(0, 26, 14, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// =========================================================================
// 3. 顾客二：蟹老板
// =========================================================================
export function drawCustomerMrKrabs(ctx, cx, cy, scale = 1, mood = 'waiting', animT = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(0, Math.sin(animT * 2.5) * 2.2);

  drawSoftShadow(ctx, 0, 118, 96, 18, 0.36);

  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    const wave = mood === 'happy' ? -0.18 : Math.sin(animT * 2.8 + dir) * 0.05;
    ctx.rotate(wave);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(48, 34);
    ctx.quadraticCurveTo(72, 24, 78, 2);
    ctx.stroke();
    ctx.strokeStyle = '#d92626';
    ctx.lineWidth = 9;
    ctx.stroke();

    const clawG = ctx.createRadialGradient(72, -16, 4, 78, -6, 34);
    clawG.addColorStop(0, '#ff8a73');
    clawG.addColorStop(0.42, '#e82e25');
    clawG.addColorStop(0.85, '#ab1515');
    clawG.addColorStop(1, '#6e0a0e');
    ctx.fillStyle = clawG;
    ctx.beginPath();
    ctx.moveTo(64, 4);
    ctx.bezierCurveTo(50, -18, 62, -46, 86, -42);
    ctx.lineTo(79, -18);
    ctx.lineTo(96, -24);
    ctx.bezierCurveTo(106, -4, 92, 16, 64, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 224, 200, 0.58)';
    ctx.beginPath();
    ctx.ellipse(68, -22, 8, 4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const shirtG = ctx.createLinearGradient(-56, 36, 56, 118);
  shirtG.addColorStop(0, '#ddf5ff');
  shirtG.addColorStop(0.5, '#8ecff0');
  shirtG.addColorStop(1, '#4f92ba');
  ctx.fillStyle = shirtG;
  ctx.beginPath();
  ctx.moveTo(-54, 38);
  ctx.quadraticCurveTo(0, 26, 54, 38);
  ctx.lineTo(62, 118);
  ctx.lineTo(-62, 118);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.strokeStyle = '#3c7399';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 44);
  ctx.lineTo(0, 92);
  ctx.stroke();
  ctx.fillStyle = '#eefaff';
  ctx.beginPath();
  ctx.moveTo(-26, 36);
  ctx.lineTo(-8, 56);
  ctx.lineTo(0, 44);
  ctx.lineTo(8, 56);
  ctx.lineTo(26, 36);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#231610';
  ctx.fillRect(-60, 88, 120, 18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-60, 88, 120, 18);
  const buckleG = ctx.createLinearGradient(-16, 85, 16, 108);
  buckleG.addColorStop(0, '#fff4a3');
  buckleG.addColorStop(0.5, '#f2b724');
  buckleG.addColorStop(1, '#9e670b');
  ctx.fillStyle = buckleG;
  ctx.beginPath();
  ctx.roundRect(-16, 85, 32, 24, 5);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#231610';
  ctx.fillRect(-8, 91, 16, 12);

  const headG = ctx.createRadialGradient(-18, -14, 10, 0, 2, 64);
  headG.addColorStop(0, '#ff856b');
  headG.addColorStop(0.42, '#e62d24');
  headG.addColorStop(0.84, '#ad1414');
  headG.addColorStop(1, '#730a0e');
  ctx.fillStyle = headG;
  ctx.beginPath();
  ctx.ellipse(0, 4, 56, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  for (const ex of [-22, 22]) {
    const stalkG = ctx.createLinearGradient(ex - 12, -88, ex + 12, -26);
    stalkG.addColorStop(0, '#ff7860');
    stalkG.addColorStop(0.6, '#dc2622');
    stalkG.addColorStop(1, '#991111');
    ctx.fillStyle = stalkG;
    ctx.beginPath();
    ctx.roundRect(ex - 12, -88, 24, 62, 12);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    const eyeG = ctx.createRadialGradient(ex - 3, -64, 2, ex, -56, 18);
    eyeG.addColorStop(0, '#ffffdf');
    eyeG.addColorStop(0.75, '#f2ec9e');
    eyeG.addColorStop(1, '#c7bc63');
    ctx.fillStyle = eyeG;
    ctx.beginPath();
    ctx.roundRect(ex - 9.5, -78, 19, 36, 9);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.ellipse(ex, -56, 4.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2, -60, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d4201c';
    ctx.beginPath();
    ctx.moveTo(ex - 12, -78);
    ctx.lineTo(ex - 6, -96);
    ctx.lineTo(ex, -84);
    ctx.lineTo(ex + 6, -96);
    ctx.lineTo(ex + 12, -78);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  ctx.fillStyle = '#e02820';
  ctx.beginPath();
  ctx.moveTo(-7, -18);
  ctx.lineTo(0, -40);
  ctx.lineTo(7, -18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-34, 6, 68, 20, 9);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = '#6b221a';
  ctx.lineWidth = 1.8;
  for (let tx = -20; tx <= 20; tx += 13) {
    ctx.beginPath();
    ctx.moveTo(tx, 7);
    ctx.lineTo(tx, 25);
    ctx.stroke();
  }

  ctx.restore();
}

// =========================================================================
// 4. 顾客三：章鱼哥
// =========================================================================
export function drawCustomerSquidward(ctx, cx, cy, scale = 1, mood = 'waiting', animT = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(0, Math.sin(animT * 2.1) * 1.8);

  drawSoftShadow(ctx, 0, 118, 86, 18, 0.34);

  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    const tG = ctx.createLinearGradient(34, 42, 84, 100);
    tG.addColorStop(0, '#9be0d4');
    tG.addColorStop(0.55, '#66b5a7');
    tG.addColorStop(1, '#3d7d74');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(38, 48);
    ctx.bezierCurveTo(72, 54, 82, 86, 60, 102);
    ctx.stroke();
    ctx.strokeStyle = tG;
    ctx.lineWidth = 12;
    ctx.stroke();

    ctx.fillStyle = '#c49cb8';
    ctx.strokeStyle = '#5c3c52';
    ctx.lineWidth = 1.3;
    for (const [sx, sy] of [[68, 72], [70, 86], [62, 98]]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 4.5, 3.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  const neckG = ctx.createLinearGradient(-12, 22, 12, 52);
  neckG.addColorStop(0, '#8dd6c8');
  neckG.addColorStop(1, '#4c8f83');
  ctx.fillStyle = neckG;
  ctx.fillRect(-13, 20, 26, 32);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(-13, 20, 26, 32);

  const poloG = ctx.createLinearGradient(-48, 44, 52, 118);
  poloG.addColorStop(0, '#cf7d46');
  poloG.addColorStop(0.52, '#a35424');
  poloG.addColorStop(1, '#6b3211');
  ctx.fillStyle = poloG;
  ctx.beginPath();
  ctx.moveTo(-44, 46);
  ctx.quadraticCurveTo(0, 38, 44, 46);
  ctx.lineTo(54, 118);
  ctx.lineTo(-54, 118);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#733814';
  ctx.beginPath();
  ctx.moveTo(-18, 44);
  ctx.lineTo(0, 62);
  ctx.lineTo(18, 44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const headG = ctx.createRadialGradient(-20, -56, 12, 0, -34, 72);
  headG.addColorStop(0, '#c2f5ea');
  headG.addColorStop(0.4, '#84cfc1');
  headG.addColorStop(0.8, '#539e91');
  headG.addColorStop(1, '#326b62');
  ctx.fillStyle = headG;
  ctx.beginPath();
  ctx.moveTo(-36, 18);
  ctx.bezierCurveTo(-50, 12, -56, -16, -54, -42);
  ctx.bezierCurveTo(-54, -84, -26, -98, 0, -98);
  ctx.bezierCurveTo(26, -98, 54, -84, 54, -42);
  ctx.bezierCurveTo(56, -16, 50, 12, 36, 18);
  ctx.quadraticCurveTo(0, 28, -36, 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(46, 102, 92, 0.34)';
  for (const [sx, sy, sr] of [[-26, -72, 5], [24, -70, 5.5], [0, -82, 4], [30, -52, 4]]) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, sr, sr * 0.72, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(42, 86, 78, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, -64);
  ctx.quadraticCurveTo(0, -60, 20, -64);
  ctx.stroke();

  for (const ex of [-15, 15]) {
    const eg = ctx.createRadialGradient(ex - 2, -26, 2, ex, -24, 15);
    eg.addColorStop(0, '#fffcd1');
    eg.addColorStop(0.75, '#ebe08a');
    eg.addColorStop(1, '#baa954');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.ellipse(ex, -24, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#6e1d1d';
    ctx.fillRect(ex - 3.5, -24, 7, 8);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2, -22, 1.8, 0, Math.PI * 2);
    ctx.fill();

    const lidY = mood === 'happy' ? -30 : -25;
    const lidG = ctx.createLinearGradient(ex, -42, ex, lidY);
    lidG.addColorStop(0, '#72bdb0');
    lidG.addColorStop(1, '#4c8f83');
    ctx.fillStyle = lidG;
    ctx.beginPath();
    ctx.ellipse(ex, -24, 13.5, 17.5, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(ex + 13.5, lidY);
    ctx.lineTo(ex - 13.5, lidY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'happy') {
    ctx.moveTo(-22, 8);
    ctx.quadraticCurveTo(0, 18, 22, 8);
  } else {
    ctx.moveTo(-24, 13);
    ctx.quadraticCurveTo(0, 5, 24, 13);
  }
  ctx.stroke();

  drawSoftShadow(ctx, 2, 14, 16, 10, 0.28);
  const noseG = ctx.createRadialGradient(-4, -8, 3, 0, 0, 22);
  noseG.addColorStop(0, '#bdf0e4');
  noseG.addColorStop(0.5, '#7bc4b6');
  noseG.addColorStop(1, '#417d72');
  ctx.fillStyle = noseG;
  ctx.beginPath();
  ctx.moveTo(-6, -20);
  ctx.bezierCurveTo(-16, -6, -18, 16, 0, 18);
  ctx.bezierCurveTo(18, 16, 16, -6, 6, -20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-4, 2, 3.5, 7, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawCustomerByKind(ctx, kind, cx, cy, scale, mood, animT) {
  if (kind === 'patrick') return drawCustomerPatrick(ctx, cx, cy, scale, mood, animT);
  if (kind === 'mr_krabs') return drawCustomerMrKrabs(ctx, cx, cy, scale, mood, animT);
  return drawCustomerSquidward(ctx, cx, cy, scale, mood, animT);
}

export function createCharacterCache() {
  const cache = new Map();

  function getSprite(key, w, h, drawFn) {
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    drawFn(g, w / 2, h / 2);
    cache.set(key, c);
    return c;
  }

  return {
    getChef(mood) {
      return getSprite(`chef_${mood}`, 320, 320, (g, cx, cy) => {
        drawChefSpongeBob(g, cx, cy + 20, 1.38, mood, 0);
      });
    },
    getCustomer(kind, mood) {
      return getSprite(`cust_${kind}_${mood}`, 320, 340, (g, cx, cy) => {
        drawCustomerByKind(g, kind, cx, cy + 12, 1.24, mood, 0);
      });
    },
  };
}
