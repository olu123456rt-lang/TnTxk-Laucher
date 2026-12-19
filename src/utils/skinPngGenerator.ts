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

export function buildPresetCapeCanvas(capeId: string): HTMLCanvasElement | null {
  const cape = CAPE_PRESETS.find((c) => c.id === capeId);
  if (!cape || cape.pattern === 'none') return null;

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = cape.bgHex;
  ctx.fillRect(0, 0, 22, 17);

  ctx.fillStyle = cape.accentHex;
  if (cape.pattern === 'tnt') {
    ctx.fillRect(1, 6, 10, 4);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(2, 7, 2, 2);
    ctx.fillRect(5, 7, 2, 2);
    ctx.fillRect(8, 7, 2, 2);
  } else if (cape.pattern === 'creeper') {
    ctx.fillRect(3, 4, 2, 2);
    ctx.fillRect(7, 4, 2, 2);
    ctx.fillRect(5, 6, 2, 3);
    ctx.fillRect(4, 8, 1, 3);
    ctx.fillRect(7, 8, 1, 3);
  } else if (cape.pattern === 'migrator') {
    ctx.fillRect(2, 2, 8, 1);
    ctx.fillRect(4, 4, 4, 8);
    ctx.fillRect(2, 13, 8, 1);
  } else if (cape.pattern === 'cherry') {
    ctx.fillRect(3, 3, 2, 2);
    ctx.fillRect(7, 5, 2, 2);
    ctx.fillRect(4, 9, 2, 2);
    ctx.fillRect(8, 12, 2, 2);
  } else if (cape.pattern === 'pickaxe') {
    ctx.fillRect(3, 3, 5, 2);
    ctx.fillRect(7, 4, 2, 4);
    ctx.fillRect(5, 6, 2, 2);
    ctx.fillRect(3, 8, 2, 4);
  } else if (cape.pattern === 'stars') {
    ctx.fillRect(3, 3, 2, 2);
    ctx.fillRect(7, 6, 2, 2);
    ctx.fillRect(4, 11, 2, 2);
  }
  return c;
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
