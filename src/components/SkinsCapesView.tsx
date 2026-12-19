import React, { useState } from 'react';
import { Check, RotateCw, Shirt, Trash2, Upload } from 'lucide-react';
import { CAPE_PRESETS, SKIN_PRESETS } from '../data/launcherCatalog';
import { Account, SkinModelType } from '../types/launcher';
import { MinecraftCharacterCanvas } from './MinecraftCharacterCanvas';

interface SkinsCapesViewProps {
  account: Account;
  onUpdateAccount: (updated: Account) => void;
}

export const SkinsCapesView: React.FC<SkinsCapesViewProps> = ({ account, onUpdateAccount }) => {
  const [viewAngle, setViewAngle] = useState<'front' | 'back' | 'threeQuarter'>('threeQuarter');
  const [uploadError, setUploadError] = useState('');

  const handleUploadSkin = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.includes('png')) {
      setUploadError('Envie um arquivo PNG de skin do Minecraft (64x64 ou 64x32).');
      return;
    }
    setUploadError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateAccount({
          ...account,
          customSkinDataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadCape = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.includes('png')) {
      setUploadError('Envie um arquivo PNG de capa do Minecraft (64x32).');
      return;
    }
    setUploadError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateAccount({
          ...account,
          customCapeDataUrl: reader.result,
          capePresetId: 'custom',
        });
        setViewAngle('back');
      }
    };
    reader.readAsDataURL(file);
  };

  const setModel = (model: SkinModelType) => {
    onUpdateAccount({ ...account, skinModel: model });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">Personalização</h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Personalize a skin e capa de{' '}
            <span className="text-[var(--text-primary)] font-semibold">{account.username}</span> no launcher e dentro do jogo
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setModel('classic')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              account.skinModel === 'classic'
                ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Clássico (Steve)
          </button>
          <button
            type="button"
            onClick={() => setModel('slim')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              account.skinModel === 'slim'
                ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Fino (Alex)
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
          {uploadError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Character 3D/Interactive Preview */}
        <div className="lg:col-span-5 bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-4">
            <span className="text-xs font-medium text-[var(--text-muted)]">Arraste para girar</span>
            <div className="flex items-center gap-1 p-1 bg-[var(--bg-elevated)] rounded-xl border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setViewAngle('front')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  viewAngle === 'front'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Frente
              </button>
              <button
                type="button"
                onClick={() => setViewAngle('threeQuarter')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  viewAngle === 'threeQuarter'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                3D
              </button>
              <button
                type="button"
                onClick={() => setViewAngle('back')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  viewAngle === 'back'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Costas
              </button>
            </div>
          </div>

          <div className="w-full h-80 bg-[var(--bg-canvas)]/70 border border-[var(--border-hairline)] rounded-xl flex items-center justify-center relative overflow-hidden">
            <MinecraftCharacterCanvas
              skinPresetId={account.skinPresetId}
              customSkinDataUrl={account.customSkinDataUrl}
              skinModel={account.skinModel}
              capePresetId={account.capePresetId}
              customCapeDataUrl={account.customCapeDataUrl}
              mode="body"
              viewAngle={viewAngle}
              size={260}
              interactive
            />
            <div className="absolute bottom-3 left-3 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <RotateCw className="w-3.5 h-3.5" />
              <span>Gire para ver a capa nas costas</span>
            </div>
          </div>

          <div className="w-full grid grid-cols-2 gap-3 mt-4">
            <label className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              Enviar Skin (.png)
              <input type="file" accept="image/png" onChange={handleUploadSkin} className="hidden" />
            </label>

            <label className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-semibold rounded-xl border border-[var(--border-hairline)] cursor-pointer transition-colors">
              <Shirt className="w-4 h-4 text-[var(--accent)]" />
              Enviar Capa (.png)
              <input type="file" accept="image/png" onChange={handleUploadCape} className="hidden" />
            </label>
          </div>

          {(account.customSkinDataUrl || account.customCapeDataUrl) && (
            <div className="w-full flex items-center justify-end gap-4 mt-3">
              {account.customSkinDataUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateAccount({ ...account, customSkinDataUrl: undefined })}
                  className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remover skin enviada
                </button>
              )}
              {account.customCapeDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAccount({ ...account, customCapeDataUrl: undefined, capePresetId: 'none' })
                  }
                  className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remover capa enviada
                </button>
              )}
            </div>
          )}
        </div>

        {/* Presets Grid */}
        <div className="lg:col-span-7 space-y-5">
          {/* Skins */}
          <div className="bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-2xl p-5">
            <h2 className="text-sm font-bold text-[var(--text-primary)] mb-1">Skins prontas</h2>
            <p className="text-xs text-[var(--text-muted)] mb-4">Escolha um visual rápido ou envie sua própria skin PNG</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {SKIN_PRESETS.map((preset) => {
                const selected = !account.customSkinDataUrl && account.skinPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateAccount({
                        ...account,
                        skinPresetId: preset.id,
                        skinModel: preset.model,
                        customSkinDataUrl: undefined,
                      })
                    }
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                        : 'bg-[var(--bg-elevated)]/60 border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <MinecraftCharacterCanvas
                      skinPresetId={preset.id}
                      skinModel={preset.model}
                      capePresetId="none"
                      mode="head"
                      size={40}
                      className="rounded shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{preset.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {preset.model === 'slim' ? 'Alex (Fino)' : 'Steve (Clássico)'}
                      </div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Capes */}
          <div className="bg-[var(--bg-input)] border border-[var(--border-hairline)] rounded-2xl p-5">
            <h2 className="text-sm font-bold text-[var(--text-primary)] mb-1">Capas do Personagem</h2>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Selecione uma capa exclusiva do TnTxk ou envie um arquivo PNG personalizado
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {CAPE_PRESETS.map((cape) => {
                const selected = !account.customCapeDataUrl && account.capePresetId === cape.id;
                return (
                  <button
                    key={cape.id}
                    type="button"
                    onClick={() => {
                      onUpdateAccount({
                        ...account,
                        capePresetId: cape.id,
                        customCapeDataUrl: undefined,
                      });
                      if (cape.id !== 'none') setViewAngle('back');
                    }}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                        : 'bg-[var(--bg-elevated)]/60 border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-6 h-9 rounded border border-white/15 shrink-0 flex items-center justify-center"
                        style={{
                          backgroundColor: cape.id === 'none' ? '#0F172A' : cape.bgHex,
                        }}
                      >
                        {cape.id !== 'none' && (
                          <div
                            className="w-2.5 h-4 rounded-xs"
                            style={{ backgroundColor: cape.accentHex }}
                          />
                        )}
                      </div>
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{cape.name}</span>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
