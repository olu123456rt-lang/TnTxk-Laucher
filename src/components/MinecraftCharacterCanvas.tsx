import React, { useEffect, useRef, useState } from 'react';
import { SkinModelType } from '../types/launcher';
import { buildPresetCapeCanvas, buildPresetSkinCanvas } from '../utils/skinPngGenerator';

interface MinecraftCharacterCanvasProps {
  skinPresetId: string;
  customSkinDataUrl?: string;
  skinModel: SkinModelType;
  capePresetId: string;
  customCapeDataUrl?: string;
  mode: 'head' | 'body';
  viewAngle?: 'front' | 'back' | 'threeQuarter';
  size?: number;
  interactive?: boolean;
  className?: string;
}

export const MinecraftCharacterCanvas: React.FC<MinecraftCharacterCanvasProps> = ({
  skinPresetId,
  customSkinDataUrl,
  skinModel,
  capePresetId,
  customCapeDataUrl,
  mode,
  viewAngle = 'threeQuarter',
  size = 180,
  interactive = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [yaw, setYaw] = useState<number>(
    viewAngle === 'back' ? Math.PI : viewAngle === 'front' ? 0 : -0.42
  );
  const draggingRef = useRef<{ active: boolean; startX: number; startYaw: number }>({
    active: false,
    startX: 0,
    startYaw: -0.42,
  });

  useEffect(() => {
    if (viewAngle === 'front') setYaw(0);
    else if (viewAngle === 'back') setYaw(Math.PI);
    else setYaw(-0.42);
  }, [viewAngle]);

  useEffect(() => {
    let cancelled = false;

    const loadImage = (src: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    const render = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let skinSource: CanvasImageSource;
      try {
        if (customSkinDataUrl) {
          skinSource = await loadImage(customSkinDataUrl);
        } else {
          skinSource = buildPresetSkinCanvas(skinPresetId);
        }
      } catch {
        skinSource = buildPresetSkinCanvas(skinPresetId);
      }

      let capeSource: CanvasImageSource | null = null;
      let capeScaleX = 1;
      let capeScaleY = 1;
      let capeIsHd = false;
      try {
        if (customCapeDataUrl) {
          const loaded = await loadImage(customCapeDataUrl);
          capeSource = loaded;
          capeScaleX = loaded.naturalWidth / 64 || 1;
          capeScaleY = loaded.naturalHeight / 32 || 1;
          capeIsHd = loaded.naturalWidth > 64;
        } else if (capePresetId === 'tntxk') {
          let logoImg: HTMLImageElement | null = null;
          try {
            logoImg = await loadImage('/src/assets/images/tntxk_tnt_logo_1797602250208.jpg');
          } catch {
            logoImg = null;
          }
          const built = buildPresetCapeCanvas('tntxk', logoImg);
          if (built) {
            capeSource = built;
            capeScaleX = built.width / 64;
            capeScaleY = built.height / 32;
            capeIsHd = true;
          }
        } else {
          const built = buildPresetCapeCanvas(capePresetId);
          if (built) {
            capeSource = built;
            capeScaleX = built.width / 64;
            capeScaleY = built.height / 32;
            capeIsHd = built.width > 64;
          }
        }
      } catch {
        const built = buildPresetCapeCanvas(capePresetId);
        if (built) {
          capeSource = built;
          capeScaleX = built.width / 64;
          capeScaleY = built.height / 32;
          capeIsHd = built.width > 64;
        }
      }

      if (cancelled) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;

      if (mode === 'head') {
        const pad = 2;
        const s = canvas.width - pad * 2;
        // Base face (8,8,8,8)
        ctx.drawImage(skinSource, 8, 8, 8, 8, pad, pad, s, s);
        // Hat overlay (40,8,8,8)
        ctx.drawImage(skinSource, 40, 8, 8, 8, pad - 1, pad - 1, s + 2, s + 2);
        return;
      }

      // Full body isometric/pseudo-3D yaw renderer
      const w = canvas.width;
      const h = canvas.height;
      const unit = w / 28; // 1 Minecraft pixel in canvas pixels
      const cx = w / 2;
      const topY = h * 0.1;

      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const facingBack = cos < 0;
      const armW = skinModel === 'slim' ? 3 : 4;

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(cx, topY + 32.5 * unit, 6.5 * unit, 2 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      // Helper to draw a rotated box face-by-face (simple painter's order on Y-axis yaw)
      const drawPart = (
        centerX3d: number,
        topPxY: number,
        centerZ3d: number,
        pw: number,
        ph: number,
        pd: number,
        uvFront: [number, number, number, number],
        uvBack: [number, number, number, number],
        uvLeft: [number, number, number, number],
        uvRight: [number, number, number, number],
        source: CanvasImageSource,
        shade = true,
        smooth = false
      ) => {
        const projX = (x: number, z: number) => cx + (x * cos - z * sin) * unit;
        const projY = (y: number, z: number) => topY + y * unit + (z * cos + xTilt(z)) * 0;
        const xTilt = (_z: number) => 0;

        // Depth of front/back/left/right faces
        const faces: {
          depth: number;
          x1: number;
          x2: number;
          y1: number;
          y2: number;
          uv: [number, number, number, number];
          darkness: number;
        }[] = [];

        const hx = pw / 2;
        const hz = pd / 2;

        // Front (+Z)
        const fz = centerZ3d + hz;
        if (cos > -0.15) {
          faces.push({
            depth: centerX3d * sin + fz * cos,
            x1: projX(centerX3d - hx, fz),
            x2: projX(centerX3d + hx, fz),
            y1: projY(topPxY, fz),
            y2: projY(topPxY + ph, fz),
            uv: uvFront,
            darkness: 0,
          });
        }
        // Back (-Z)
        const bz = centerZ3d - hz;
        if (cos < 0.15) {
          faces.push({
            depth: centerX3d * sin + bz * cos,
            x1: projX(centerX3d + hx, bz),
            x2: projX(centerX3d - hx, bz),
            y1: projY(topPxY, bz),
            y2: projY(topPxY + ph, bz),
            uv: uvBack,
            darkness: 0.08,
          });
        }
        // Right (+X)
        const rx = centerX3d + hx;
        if (sin < 0.99 && sin > -0.99 ? sin < 0 : true) {
          // visible when rotated
        }
        if (-sin > -0.15) {
          faces.push({
            depth: rx * sin + centerZ3d * cos,
            x1: projX(rx, centerZ3d + hz),
            x2: projX(rx, centerZ3d - hz),
            y1: projY(topPxY, centerZ3d),
            y2: projY(topPxY + ph, centerZ3d),
            uv: uvRight,
            darkness: 0.16,
          });
        }
        // Left (-X)
        const lx = centerX3d - hx;
        if (sin > -0.15) {
          faces.push({
            depth: lx * sin + centerZ3d * cos,
            x1: projX(lx, centerZ3d - hz),
            x2: projX(lx, centerZ3d + hz),
            y1: projY(topPxY, centerZ3d),
            y2: projY(topPxY + ph, centerZ3d),
            uv: uvLeft,
            darkness: 0.16,
          });
        }

        faces.sort((a, b) => a.depth - b.depth);
        for (const f of faces) {
          const width = f.x2 - f.x1;
          if (Math.abs(width) < 0.5) continue;
          const drawX = Math.min(f.x1, f.x2);
          const drawW = Math.abs(width);
          const drawH = f.y2 - f.y1;

          ctx.save();
          ctx.imageSmoothingEnabled = smooth;
          if (smooth) {
            ctx.imageSmoothingQuality = 'high';
          }
          if (width < 0) {
            ctx.translate(drawX + drawW, f.y1);
            ctx.scale(-1, 1);
            ctx.drawImage(source, f.uv[0], f.uv[1], f.uv[2], f.uv[3], 0, 0, drawW, drawH);
          } else {
            ctx.drawImage(source, f.uv[0], f.uv[1], f.uv[2], f.uv[3], drawX, f.y1, drawW, drawH);
          }
          if (shade && f.darkness > 0) {
            ctx.fillStyle = `rgba(0,0,0,${f.darkness})`;
            ctx.fillRect(width < 0 ? 0 : drawX, width < 0 ? 0 : f.y1, drawW, drawH);
          }
          ctx.restore();
        }
      };

      const parts: { zOrder: number; renderFn: () => void }[] = [];

      const queuePart = (cx3: number, cz3: number, renderFn: () => void) => {
        const zOrder = cx3 * sin + cz3 * cos;
        parts.push({ zOrder, renderFn });
      };

      // Cape (behind torso at Z = -3.0)
      if (capeSource) {
        const sUv = (u: number, v: number, uw: number, vh: number): [number, number, number, number] => [
          u * capeScaleX,
          v * capeScaleY,
          uw * capeScaleX,
          vh * capeScaleY,
        ];
        queuePart(0, -3.2, () => {
          drawPart(
            0,
            8.2,
            -3.0,
            10,
            16,
            0.8,
            sUv(12, 1, 10, 16), // front/inner side of cape
            sUv(1, 1, 10, 16),  // outer back of cape
            sUv(0, 1, 1, 16),
            sUv(11, 1, 1, 16),
            capeSource!,
            true,
            capeIsHd
          );
        });
      }

      // Head (0, 0, 0)
      queuePart(0, 0, () => {
        drawPart(0, 0, 0, 8, 8, 8, [8, 8, 8, 8], [24, 8, 8, 8], [0, 8, 8, 8], [16, 8, 8, 8], skinSource);
        // Hat layer
        drawPart(0, -0.3, 0, 8.6, 8.6, 8.6, [40, 8, 8, 8], [56, 8, 8, 8], [32, 8, 8, 8], [48, 8, 8, 8], skinSource, false);
      });

      // Torso (0, 8, 0)
      queuePart(0, 0, () => {
        drawPart(0, 8, 0, 8, 12, 4, [20, 20, 8, 12], [32, 20, 8, 12], [16, 20, 4, 12], [28, 20, 4, 12], skinSource);
      });

      // Right Arm (-4 - armW/2, 8, 0)
      queuePart(-4 - armW / 2, 0, () => {
        drawPart(
          -4 - armW / 2,
          8,
          0,
          armW,
          12,
          4,
          [44, 20, armW, 12],
          [44 + armW + 4, 20, armW, 12],
          [40, 20, 4, 12],
          [44 + armW, 20, 4, 12],
          skinSource
        );
      });

      // Left Arm (+4 + armW/2, 8, 0)
      queuePart(4 + armW / 2, 0, () => {
        drawPart(
          4 + armW / 2,
          8,
          0,
          armW,
          12,
          4,
          [36, 52, armW, 12],
          [36 + armW + 4, 52, armW, 12],
          [32, 52, 4, 12],
          [36 + armW, 52, 4, 12],
          skinSource
        );
      });

      // Right Leg (-2, 20, 0)
      queuePart(-2, 0, () => {
        drawPart(-2, 20, 0, 4, 12, 4, [4, 20, 4, 12], [12, 20, 4, 12], [0, 20, 4, 12], [8, 20, 4, 12], skinSource);
      });

      // Left Leg (+2, 20, 0)
      queuePart(2, 0, () => {
        drawPart(2, 20, 0, 4, 12, 4, [20, 52, 4, 12], [28, 52, 4, 12], [16, 52, 4, 12], [24, 52, 4, 12], skinSource);
      });

      // Sort back to front
      parts.sort((a, b) => a.zOrder - b.zOrder);
      // Adjust cape vs torso ordering when facing front vs back
      if (facingBack) {
        // When facing back, cape is closest to viewer
        const capeIdx = parts.findIndex((p) => p.zOrder < -3);
        if (capeIdx !== -1) {
          const [capePart] = parts.splice(capeIdx, 1);
          parts.push(capePart);
        }
      }
      parts.forEach((p) => p.renderFn());
    };

    render();
    return () => {
      cancelled = true;
    };
  }, [skinPresetId, customSkinDataUrl, skinModel, capePresetId, customCapeDataUrl, mode, yaw]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    draggingRef.current = { active: true, startX: e.clientX, startYaw: yaw };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || !draggingRef.current.active) return;
    const dx = e.clientX - draggingRef.current.startX;
    setYaw(draggingRef.current.startYaw + dx * 0.015);
  };

  const handlePointerUp = () => {
    draggingRef.current.active = false;
  };

  return (
    <canvas
      ref={canvasRef}
      width={mode === 'head' ? size : Math.round(size * 0.85)}
      height={size}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`pixelated select-none ${interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
    />
  );
};
