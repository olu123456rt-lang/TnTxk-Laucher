import React, { useState } from 'react';
import {
  Blocks,
  Box,
  ChevronRight,
  Compass,
  FolderOpen,
  Globe,
  Layers,
  Play,
  Plus,
  Settings,
  Shirt,
  Terminal,
} from 'lucide-react';
import { TnTxkLogo } from '../TnTxkLogo';

const CLASSIC_BG = '/src/assets/images/classic_launcher_bg_1797858639925.jpg';
const CHRISTMAS_PREVIEW_BG = '/src/assets/images/christmas_hero_bg_1798368075764.jpg';

interface LauncherPreviewFrameProps {
  version: string;
  onOpenModern?: () => void;
  onOpenClassic?: () => void;
}

export const LauncherPreviewFrame: React.FC<LauncherPreviewFrameProps> = ({
  version,
  onOpenModern,
  onOpenClassic,
}) => {
  const [previewMode, setPreviewMode] = useState<'modern' | 'classic'>('modern');
  const [classicBgFailed, setClassicBgFailed] = useState(false);

  return (
    <div className="w-full">
      {/* Edition Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div
          role="tablist"
          aria-label="Visualização das edições do TnTxk Launcher"
          className="inline-flex items-center p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={previewMode === 'modern'}
            onClick={() => setPreviewMode('modern')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              previewMode === 'modern'
                ? 'tntxk-btn-3d text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            TnTxk Novo (Moderno)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={previewMode === 'classic'}
            onClick={() => setPreviewMode('classic')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              previewMode === 'classic'
                ? 'tntxk-btn-3d-emerald text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            TnTxk Clássico (Leve)
          </button>
        </div>

        <div className="text-xs text-slate-300 flex items-center gap-3">
          <span>Prévia da interface v{version}</span>
          {previewMode === 'modern' && onOpenModern && (
            <button
              type="button"
              onClick={onOpenModern}
              className="text-[#f0c980] hover:text-white font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            >
              Abrir Novo
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
          {previewMode === 'classic' && onOpenClassic && (
            <button
              type="button"
              onClick={onOpenClassic}
              className="text-emerald-300 hover:text-white font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            >
              Abrir Clássico
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Framed 3D+2D Mockup Window */}
      <div className="tntxk-preview-3d relative rounded-2xl border border-amber-200/20 bg-[#0a1210] overflow-hidden">
        {/* Subtle window chrome */}
        <div className="h-9 px-4 border-b border-white/[0.08] bg-[#0e1715] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <TnTxkLogo size={16} roundedClass="rounded" />
            <span className="text-[11px] font-medium text-slate-300 truncate">
              {previewMode === 'modern'
                ? `TnTxk Launcher v${version} · Edição de Natal`
                : `TnTxk Clássico v${version} · Leve`}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/45" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-300/45" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/45" />
          </div>
        </div>

        {previewMode === 'modern' ? (
          <div className="relative grid grid-cols-[52px_1fr] md:grid-cols-[56px_1fr_210px] min-h-[340px] sm:min-h-[380px] bg-[#07110e] overflow-hidden">
            <img
              src={CHRISTMAS_PREVIEW_BG}
              alt=""
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-28"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07110e]/65 via-[#07110e]/55 to-[#060e0c]/88" />
            {/* Left Icon Rail */}
            <div className="relative z-10 border-r border-amber-200/12 bg-[#0b1915]/78 backdrop-blur-sm py-4 flex flex-col items-center justify-between">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 rounded-lg tntxk-btn-3d flex items-center justify-center text-white">
                  <Compass className="w-4 h-4" />
                </div>
                <div className="w-8 h-8 rounded-lg text-slate-300 flex items-center justify-center">
                  <Box className="w-4 h-4" />
                </div>
                <div className="w-8 h-8 rounded-lg text-slate-300 flex items-center justify-center">
                  <Globe className="w-4 h-4" />
                </div>
                <div className="w-8 h-8 rounded-lg text-slate-300 flex items-center justify-center">
                  <Shirt className="w-4 h-4" />
                </div>
                <div className="w-8 h-8 rounded-lg text-slate-300 flex items-center justify-center">
                  <Terminal className="w-4 h-4" />
                </div>
                <div className="w-8 h-8 rounded-lg border border-dashed border-amber-200/25 text-amber-100/70 flex items-center justify-center">
                  <Plus className="w-3.5 h-3.5" />
                </div>
              </div>
              <Settings className="w-4 h-4 text-slate-400" />
            </div>

            {/* Center Panel */}
            <div className="relative z-10 p-5 sm:p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3 border-b border-amber-200/12 pb-3">
                <div className="flex items-center gap-4 text-[11px] font-medium text-slate-300">
                  <span className="text-amber-100 font-semibold">Início</span>
                  <span className="hidden sm:inline">Conteúdo</span>
                  <span className="hidden sm:inline">Servidores</span>
                  <span className="hidden sm:inline">Skins</span>
                </div>
                <span className="text-[11px] font-mono text-slate-300">Criador: luigifgiko</span>
              </div>

              <div className="rounded-xl border border-amber-200/22 bg-gradient-to-br from-[#0e201b]/88 via-[#0a1713]/82 to-[#1f1010]/85 backdrop-blur-sm p-5 flex flex-col justify-between gap-5 shadow-[inset_0_1px_0_rgba(255,244,214,0.2),0_18px_36px_-18px_rgba(0,0,0,0.9)]">
                <div className="space-y-2">
                  <div className="text-[11px] font-mono text-[#f5d28a]">
                    Instância ativa · Fabric 1.21.11
                  </div>
                  <div className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                    Survival de Natal com Amigos
                  </div>
                  <p className="text-xs text-slate-200/85 max-w-md leading-relaxed">
                    Java automático · Sodium, Lithium e e4mc prontos para jogar na neve em LAN ou servidor.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="tntxk-btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-xs font-bold">
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Jogar agora
                  </div>
                  <div className="tntxk-btn-3d-pine inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-100 text-xs font-medium">
                    <FolderOpen className="w-3.5 h-3.5" />
                    Pasta da instância
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07] flex items-start gap-3">
                  <Layers className="w-4 h-4 text-[#f0c980] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-white">Modpacks Modrinth</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Instale e atualize sem sair do launcher.
                    </div>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07] flex items-start gap-3">
                  <Blocks className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-white">1.502 Servidores</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Filtros por modo, região e versão.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Quick Column */}
            <div className="relative z-10 hidden md:flex flex-col gap-3 p-4 border-l border-amber-200/12 bg-[#0b1915]/78 backdrop-blur-sm">
              <div className="text-[11px] font-semibold text-slate-300">Instalações recentes</div>
              {[
                { name: 'Survival 1.21.11', meta: 'Fabric · Java 21', active: true },
                { name: 'Modpack RPG', meta: 'Forge · 1.20.1', active: false },
                { name: 'PvP Clássico', meta: 'Vanilla · 1.8.9', active: false },
              ].map((inst) => (
                <div
                  key={inst.name}
                  className={`p-3 rounded-lg border ${
                    inst.active
                      ? 'bg-[#b91c1c]/18 border-[#dc2626]/40'
                      : 'bg-white/[0.02] border-white/[0.06]'
                  }`}
                >
                  <div className="text-xs font-semibold text-white">{inst.name}</div>
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">{inst.meta}</div>
                </div>
              ))}
              <div className="mt-auto p-3 rounded-lg bg-white/[0.03] border border-white/[0.06] text-[11px] text-slate-400 leading-relaxed">
                Conta Offline e Microsoft suportadas com skin personalizada.
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] min-h-[340px] sm:min-h-[380px] bg-[#f4f6fa] text-slate-900">
            {/* Classic Left Sidebar */}
            <div className="bg-white border-r border-slate-200 flex flex-col justify-between">
              <div>
                <div className="p-3.5 border-b border-slate-200 flex items-center gap-2.5">
                  <TnTxkLogo size={28} roundedClass="rounded-md" />
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500">Logado como</div>
                    <div className="text-xs font-bold text-slate-900 truncate">luigifgiko</div>
                  </div>
                </div>
                <div className="px-3 py-2 space-y-1 text-[11px] text-slate-600 border-b border-slate-100">
                  <div className="flex items-center gap-2 py-1">
                    <Settings className="w-3.5 h-3.5 text-slate-500" />
                    Configurações
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2">
                      <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
                      Gerenciar Instalações
                    </span>
                    <Plus className="w-3.5 h-3.5 text-slate-500" />
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  <div className="px-3 py-2.5 bg-[#2563eb] text-white text-xs font-semibold">
                    Último Lançamento · 1.21.11
                  </div>
                  <div className="px-3 py-2.5 bg-slate-50 text-slate-700 text-xs font-medium">
                    Fabric Otimizado · 1.21.4
                  </div>
                  <div className="px-3 py-2.5 bg-white text-slate-700 text-xs font-medium">
                    Forge Modpack · 1.20.1
                  </div>
                  <div className="px-3 py-2.5 bg-slate-50 text-slate-500 text-xs">
                    Última Snapshot
                  </div>
                </div>
              </div>
              <div className="p-2.5 border-t border-slate-200">
                <div className="w-full py-2.5 rounded bg-[#2563eb] text-white text-center">
                  <div className="text-xs font-bold tracking-wide">JOGAR</div>
                  <div className="text-[10px] opacity-85">1.21.11</div>
                </div>
              </div>
            </div>

            {/* Classic Blurred Voxel Forest Stage */}
            <div className="relative overflow-hidden flex flex-col items-center justify-center p-6 text-center min-h-[240px]">
              {!classicBgFailed ? (
                <img
                  src={CLASSIC_BG}
                  alt="Fundo em voxels do TnTxk Launcher Clássico"
                  referrerPolicy="no-referrer"
                  onError={() => setClassicBgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover scale-105 blur-[2px]"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-sky-800 via-emerald-900 to-slate-900" />
              )}
              <div className="absolute inset-0 bg-slate-950/35" />

              <div className="relative z-10 max-w-sm space-y-3">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 mx-auto">
                  <TnTxkLogo size={38} roundedClass="rounded-lg" />
                </div>
                <div className="font-display text-2xl font-bold text-white drop-shadow">
                  TnTxk Clássico
                </div>
                <p className="text-xs text-white/90 leading-relaxed drop-shadow">
                  Rápido, enxuto e nostálgico. Vem com modo claro/escuro, editor Vanilla, Forge, Fabric e NeoForge e busca real de mods.
                </p>
              </div>
              <div className="relative z-10 mt-6 text-[10px] text-white/75 tracking-wide">
                NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
