import { CAPE_PRESETS, SKIN_PRESETS } from '../data/launcherCatalog';

export function buildPresetSkinCanvas(presetId: string): HTMLCanvasElement {
  const preset = SKIN_PRESETS.find((s) => s.id === presetId) || SKIN_PRESETS[0];
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  // Head base (8x8x8)
  fill(0, 0, 32, 16, preset.hairHex);
  // Face (front: 8,8 -> 16,16)
  fill(8, 8, 8, 8, preset.skinTone);
  // Hair bangs
  fill(8, 8, 8, 2, preset.hairHex);
  fill(8, 10, 1, 1, preset.hairHex);
  fill(15, 10, 1, 1, preset.hairHex);
  // Eyes
  fill(9, 11, 1, 1, '#FFFFFF');
  fill(10, 11, 1, 1, preset.eyeHex);
  fill(14, 11, 1, 1, '#FFFFFF');
  fill(13, 11, 1, 1, preset.eyeHex);
  // Mouth
  fill(11, 14, 2, 1, '#7C2D12');

  if (preset.id === 'tnt_knight') {
    fill(8, 8, 8, 2, '#DC2626');
    fill(9, 8, 6, 1, '#F8FAFC');
    fill(10, 8, 1, 1, '#0F172A');
    fill(13, 8, 1, 1, '#0F172A');
  } else if (preset.id === 'creeper_hoodie') {
    fill(9, 10, 2, 2, '#052E16');
    fill(13, 10, 2, 2, '#052E16');
    fill(11, 12, 2, 2, '#052E16');
    fill(10, 13, 1, 2, '#052E16');
    fill(13, 13, 1, 2, '#052E16');
  }

  // Torso
  fill(16, 16, 24, 16, preset.primaryHex);
  fill(22, 22, 4, 4, preset.secondaryHex);
  fill(34, 22, 4, 4, preset.secondaryHex);
  if (preset.id === 'tnt_knight') {
    fill(20, 23, 8, 3, '#F8FAFC');
    fill(21, 24, 1, 1, '#0F172A');
    fill(23, 24, 2, 1, '#0F172A');
    fill(26, 24, 1, 1, '#0F172A');
  }

  // Right & Left Legs
  fill(0, 16, 16, 16, preset.secondaryHex);
  fill(16, 48, 16, 16, preset.secondaryHex);
  fill(4, 29, 4, 3, '#0F172A');
  fill(12, 29, 4, 3, '#0F172A');
  fill(20, 61, 4, 3, '#0F172A');
  fill(28, 61, 4, 3, '#0F172A');

  // Arms (Right: 40,16, Left: 32,48)
  fill(40, 16, 16, 16, preset.primaryHex);
  fill(32, 48, 16, 16, preset.primaryHex);
  // Hands
  fill(44, 28, 4, 4, preset.skinTone);
  fill(52, 28, 4, 4, preset.skinTone);
  fill(36, 60, 4, 4, preset.skinTone);
  fill(44, 60, 4, 4, preset.skinTone);

  return c;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function buildDetailedTntxkCapeCanvas(logoImg?: HTMLImageElement | null): HTMLCanvasElement {
  // 4x HD standard Minecraft cape layout (256x128 = exact 4x ratio of 64x32)
  // Back face UV: (1,1,10,16) -> (4,4,40,64)
  // Front/Inner UV: (12,1,10,16) -> (48,4,40,64)
  // Left edge UV: (0,1,1,16) -> (0,4,4,64)
  // Right edge UV: (11,1,1,16) -> (44,4,4,64)
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const drawFabricBase = (x: number, y: number, w: number, h: number, inner = false) => {
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    if (inner) {
      grad.addColorStop(0, '#12131d');
      grad.addColorStop(0.55, '#1f1018');
      grad.addColorStop(1, '#3b0d14');
    } else {
      grad.addColorStop(0, '#111320');
      grad.addColorStop(0.32, '#22101b');
      grad.addColorStop(0.68, '#5a0e19');
      grad.addColorStop(1, '#8f151e');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Subtle vertical woven cloth shading
    for (let px = 0; px < w; px += 4) {
      ctx.fillStyle = px % 8 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(x + px, y, 2, h);
    }
  };

  // Top/bottom caps
  ctx.fillStyle = '#1f0d14';
  ctx.fillRect(0, 0, 88, 4);

  // Side edges with gold/crimson trim stripe
  drawFabricBase(0, 4, 4, 64, true);
  drawFabricBase(44, 4, 4, 64, true);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(1, 4, 2, 64);
  ctx.fillRect(45, 4, 2, 64);

  // Inner/front side of cape (clean dark obsidian lining with crimson border)
  drawFabricBase(48, 4, 40, 64, true);
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(50, 6, 36, 60);
  // Subtle X-crest lining inside
  ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
  ctx.fillRect(66, 20, 4, 24);
  ctx.fillRect(62, 30, 12, 4);

  // Outer back of cape (4, 4, 40, 64) — main hero surface
  const bx = 4;
  const by = 4;
  const bw = 40;
  const bh = 64;
  drawFabricBase(bx, by, bw, bh, false);

  // Diagonal ember glow behind the TNT logo
  const glow = ctx.createRadialGradient(bx + bw / 2, by + 27, 2, bx + bw / 2, by + 27, 22);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
  glow.addColorStop(0.42, 'rgba(239, 68, 68, 0.35)');
  glow.addColorStop(1, 'rgba(127, 29, 29, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(bx, by, bw, bh);

  // Outer dark-crimson and crisp gold double trim border
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 3;
  ctx.strokeRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(bx + 3.2, by + 3.2, bw - 6.4, bh - 6.4);

  // Top shoulder band with subtle chevron highlight
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(bx + 4, by + 4, bw - 8, 5);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(bx + 4, by + 9, bw - 8, 1);

  // Corner gold rivets
  const rivets = [
    [bx + 4.5, by + 4.5],
    [bx + bw - 6.5, by + 4.5],
    [bx + 4.5, by + bh - 6.5],
    [bx + bw - 6.5, by + bh - 6.5],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(rx, ry, 2, 2);
  }

  // Center crest badge frame (holds real TNT launcher logo!)
  const logoSize = 26;
  const lx = bx + (bw - logoSize) / 2;
  const ly = by + 14;

  // Drop shadow behind crest
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  drawRoundedRectPath(ctx, lx - 1, ly + 1, logoSize + 2, logoSize + 2, 5);
  ctx.fill();

  // Golden crest bezel
  ctx.fillStyle = '#fbbf24';
  drawRoundedRectPath(ctx, lx - 1.5, ly - 1.5, logoSize + 3, logoSize + 3, 5.5);
  ctx.fill();

  // Dark slate backing inside bezel
  ctx.save();
  drawRoundedRectPath(ctx, lx, ly, logoSize, logoSize, 4);
  ctx.clip();
  ctx.fillStyle = '#111622';
  ctx.fillRect(lx, ly, logoSize, logoSize);

  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    // Crop tightly onto the central 3D TNT cube of the launcher logo
    const sw = logoImg.naturalWidth;
    const sh = logoImg.naturalHeight;
    const cropMargin = 0.08;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      logoImg,
      sw * cropMargin,
      sh * cropMargin,
      sw * (1 - cropMargin * 2),
      sh * (1 - cropMargin * 2),
      lx,
      ly,
      logoSize,
      logoSize
    );
  } else {
    // High-detail fallback pixel TNT emblem matching launcher logo
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(lx + 4, ly + 7, 18, 15);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(lx + 4, ly + 19, 18, 3);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(lx + 8, ly + 7, 2, 15);
    ctx.fillRect(lx + 15, ly + 7, 2, 15);
    // White band
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(lx + 4, ly + 12, 18, 5);
    // TNT letters
    ctx.fillStyle = '#090b12';
    ctx.fillRect(lx + 6, ly + 13, 3, 1);
    ctx.fillRect(lx + 7, ly + 14, 1, 2);
    ctx.fillRect(lx + 11, ly + 13, 1, 3);
    ctx.fillRect(lx + 12, ly + 14, 1, 1);
    ctx.fillRect(lx + 13, ly + 13, 1, 3);
    ctx.fillRect(lx + 16, ly + 13, 3, 1);
    ctx.fillRect(lx + 17, ly + 14, 1, 2);
    // Fuse & glowing spark
    ctx.fillStyle = '#d6c19e';
    ctx.fillRect(lx + 12, ly + 3, 2, 4);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(lx + 13, ly + 2, 3, 2);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(lx + 16, ly + 1, 1, 1);
    ctx.fillRect(lx + 11, ly + 2, 1, 1);
  }
  ctx.restore();

  // Floating ember sparks above & around crest
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(bx + 9, by + 13, 1.5, 1.5);
  ctx.fillRect(bx + 30, by + 15, 1.5, 1.5);
  ctx.fillStyle = '#fb923c';
  ctx.fillRect(bx + 12, by + 44, 1.5, 1.5);
  ctx.fillRect(bx + 27, by + 43, 1.5, 1.5);
  ctx.fillRect(bx + 19, by + 46, 2, 2);

  // Decorative fiery bottom chevron + "TNTXK" micro crest
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(bx + 6, by + 51, bw - 12, 3);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(bx + 9, by + 50, bw - 18, 1);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 6px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TNTXK', bx + bw / 2, by + 56.5);

  // Bottom hem shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(bx, by + bh - 3, bw, 3);

  return c;
}

export function buildPresetCapeCanvas(
  capeId: string,
  tntxkLogoImg?: HTMLImageElement | null
): HTMLCanvasElement | null {
  const cape = CAPE_PRESETS.find((c) => c.id === capeId);
  if (!cape || cape.pattern === 'none') return null;

  if (cape.pattern === 'tnt') {
    return buildDetailedTntxkCapeCanvas(tntxkLogoImg);
  }
  return null;
}

export function renderPresetSkinDataUrl(presetId: string): string {
  if (typeof document === 'undefined') return '';
  try {
    return buildPresetSkinCanvas(presetId).toDataURL('image/png');
  } catch {
    return '';
  }
}

export function renderPresetCapeDataUrl(capeId: string): string {
  if (typeof document === 'undefined') return '';
  try {
    const c = buildPresetCapeCanvas(capeId);
    return c ? c.toDataURL('image/png') : '';
  } catch {
    return '';
  }
}
