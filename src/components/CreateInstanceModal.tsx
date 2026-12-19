import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Search, Upload, X } from 'lucide-react';
import {
  getRequiredJavaVersion,
  INSTANCE_ICON_LIST,
  LOADER_INFO,
} from '../data/launcherCatalog';
import {
  GameInstance,
  InstanceIconId,
  MinecraftVersionInfo,
  ModLoader,
} from '../types/launcher';
import { InstanceIcon } from './InstanceIcon';

interface CreateInstanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  versions: MinecraftVersionInfo[];
  onSaveInstance: (instance: GameInstance, launchAfterSave?: boolean) => void;
  editingInstance?: GameInstance | null;
}

export const CreateInstanceModal: React.FC<CreateInstanceModalProps> = ({
  isOpen,
  onClose,
  versions,
  onSaveInstance,
  editingInstance,
}) => {
  const [name, setName] = useState('');
  const [iconId, setIconId] = useState<InstanceIconId>('tnt');
  const [customIconUrl, setCustomIconUrl] = useState<string | undefined>(undefined);
  const [showIconGrid, setShowIconGrid] = useState(false);
  const [mcVersion, setMcVersion] = useState('1.21.4');
  const [showSnapshotsAndOld, setShowSnapshotsAndOld] = useState(false);
  const [versionSearch, setVersionSearch] = useState('');
  const [loader, setLoader] = useState<ModLoader>('vanilla');
  const [loaderVersions, setLoaderVersions] = useState<string[]>(['Oficial']);
  const [loaderVersion, setLoaderVersion] = useState('Oficial');
  const [loaderUnsupportedReason, setLoaderUnsupportedReason] = useState<string>('');
  const [ramMb, setRamMb] = useState(4096);
  const [launchAfterInstall, setLaunchAfterInstall] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingInstance) {
      setName(editingInstance.name);
      setIconId(editingInstance.iconId);
      setCustomIconUrl(editingInstance.customIconDataUrl);
      setMcVersion(editingInstance.mcVersion);
      setLoader(editingInstance.loader);
      setLoaderVersion(editingInstance.loaderVersion);
      setRamMb(editingInstance.ramMb);
      setLaunchAfterInstall(false);
    } else {
      setName('');
      setIconId('tnt');
      setCustomIconUrl(undefined);
      setMcVersion(versions.find((v) => v.type === 'release')?.id || '26.4');
      setLoader('fabric');
      setRamMb(4096);
      setLaunchAfterInstall(false);
    }
    setShowIconGrid(false);
    setErrorMsg('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingInstance]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoaderUnsupportedReason('');
    fetch(`/api/loaders?mcVersion=${encodeURIComponent(mcVersion)}&loader=${encodeURIComponent(loader)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data.supported === false) {
          setLoaderVersions([]);
          setLoaderVersion('');
          setLoaderUnsupportedReason(
            data.reason || `${LOADER_INFO[loader].label} não é compatível com Minecraft ${mcVersion}.`
          );
          return;
        }
        const list: string[] = Array.isArray(data.versions) && data.versions.length > 0 ? data.versions : ['Estável'];
        setLoaderVersions(list);
        setLoaderVersion((prev) => (list.includes(prev) ? prev : list[0]));
      })
      .catch(() => {
        if (!active) return;
        const fallback = loader === 'vanilla' ? ['Oficial'] : ['Estável'];
        setLoaderVersions(fallback);
        setLoaderVersion(fallback[0]);
      });
    return () => {
      active = false;
    };
  }, [mcVersion, loader, isOpen]);

  const filteredVersions = useMemo(() => {
    const q = versionSearch.trim().toLowerCase();
    return versions
      .filter((v) => {
        if (!showSnapshotsAndOld && v.type !== 'release') return false;
        if (q && !v.id.toLowerCase().includes(q)) return false;
        return true;
      })
      .slice(0, 140);
  }, [versions, showSnapshotsAndOld, versionSearch]);

  if (!isOpen) return null;

  const requiredJava = getRequiredJavaVersion(mcVersion);

  const handleIconUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomIconUrl(reader.result);
        setIconId('custom');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loader !== 'vanilla' && loaderUnsupportedReason) {
      setErrorMsg(`${loaderUnsupportedReason} Selecione Vanilla ou outra versão.`);
      return;
    }
    const finalName = name.trim() || `Minecraft ${mcVersion} (${LOADER_INFO[loader].label})`;
    const instance: GameInstance = {
      id: editingInstance ? editingInstance.id : `inst-${Date.now()}`,
      name: finalName,
      mcVersion,
      loader,
      loaderVersion: loader === 'vanilla' ? 'Oficial' : loaderVersion,
      iconId,
      customIconDataUrl: iconId === 'custom' ? customIconUrl : undefined,
      ramMb,
      jvmArgs: editingInstance?.jvmArgs || '-XX:+UseG1GC -XX:+ParallelRefProcEnabled',
      mods: editingInstance?.mods || [],
      lastPlayedAt: editingInstance?.lastPlayedAt,
      playTimeMinutes: editingInstance?.playTimeMinutes || 0,
      createdAt: editingInstance?.createdAt || Date.now(),
    };
    onSaveInstance(instance, !editingInstance && launchAfterInstall);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl launcher-island-solid border border-[var(--border-strong)] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-hairline)] shrink-0">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {editingInstance ? 'Editar Instância' : 'Nova Instância'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] rounded-lg transition-colors"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Top Row: Selectable Icon Box + Instance Name + Version */}
          <div className="flex flex-col sm:flex-row items-start gap-5">
            <div className="shrink-0 space-y-1.5">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">Ícone</div>
              <button
                type="button"
                onClick={() => setShowIconGrid((v) => !v)}
                className="w-24 h-24 rounded-2xl bg-[var(--bg-input)] border-2 border-[var(--accent-border)] flex flex-col items-center justify-center gap-1 hover:border-[var(--accent)] transition-colors"
                title="Clique para trocar ícone"
              >
                <InstanceIcon iconId={iconId} customUrl={customIconUrl} size={56} />
              </button>
            </div>

            <div className="flex-1 w-full space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Nome da Instância
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Insira o nome ou deixe vazio para automático"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] focus:border-[var(--accent-border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    Versão do Minecraft ·{' '}
                    <span className="font-mono text-[var(--accent)]">Java {requiredJava}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
                    <span>Mostrar snapshots e históricas</span>
                    <input
                      type="checkbox"
                      checked={showSnapshotsAndOld}
                      onChange={(e) => setShowSnapshotsAndOld(e.target.checked)}
                      className="rounded accent-[var(--accent)]"
                    />
                  </label>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={versionSearch}
                    onChange={(e) => setVersionSearch(e.target.value)}
                    placeholder={`Selecionado: ${mcVersion} (digite para filtrar)`}
                    className="w-full pl-9 pr-3 py-2 rounded-t-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </div>
                <div className="h-32 overflow-y-auto rounded-b-xl bg-[var(--bg-input)] border border-t-0 border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                  {filteredVersions.map((v) => {
                    const active = v.id === mcVersion;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setMcVersion(v.id)}
                        className={`w-full flex items-center justify-between px-3.5 py-2 text-left text-xs transition-colors ${
                          active
                            ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-white/[0.03]'
                        }`}
                      >
                        <span className="font-mono tabular-nums">{v.id}</span>
                        <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-2">
                          <span>Java {getRequiredJavaVersion(v.id)}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Expandable Icon Picker */}
          {showIconGrid && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">Escolha um ícone</span>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Enviar PNG/JPG
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleIconUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-2">
                {INSTANCE_ICON_LIST.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setIconId(item.id);
                      setShowIconGrid(false);
                    }}
                    className={`p-1.5 rounded-lg border flex items-center justify-center ${
                      iconId === item.id
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                        : 'bg-[var(--bg-elevated)] border-transparent hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <InstanceIcon iconId={item.id} size={28} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mod Loader Horizontal Buttons matching screenshot */}
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
              Mod Loader
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {(['vanilla', 'fabric', 'forge', 'neoforge'] as ModLoader[]).map((item) => {
                const info = LOADER_INFO[item];
                const selected = loader === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setLoader(item)}
                    className={`px-4 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {info.label}
                  </button>
                );
              })}

              {loader !== 'vanilla' && !loaderUnsupportedReason && (
                <select
                  value={loaderVersion}
                  onChange={(e) => setLoaderVersion(e.target.value)}
                  className="ml-auto px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs font-mono text-[var(--text-primary)] focus:outline-none"
                >
                  {loaderVersions.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {loader !== 'vanilla' && loaderUnsupportedReason && (
              <div className="mt-2.5 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                <span>{loaderUnsupportedReason}</span>
                <button
                  type="button"
                  onClick={() => setLoader('vanilla')}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 font-semibold"
                >
                  Usar Vanilla
                </button>
              </div>
            )}
          </div>

          {/* RAM Allocation Slider */}
          <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)]">
            <span className="text-xs font-semibold text-[var(--text-secondary)] whitespace-nowrap">
              Memória RAM
            </span>
            <input
              type="range"
              min={1024}
              max={16384}
              step={512}
              value={ramMb}
              onChange={(e) => setRamMb(Number(e.target.value))}
              className="flex-1 accent-[var(--accent)]"
            />
            <span className="font-mono text-xs font-bold text-[var(--accent)] tabular-nums w-16 text-right">
              {(ramMb / 1024).toFixed(1)} GB
            </span>
          </div>

          {/* Bottom Bar matching screenshot */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-hairline)]">
            {!editingInstance ? (
              <label className="inline-flex items-center gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={launchAfterInstall}
                  onChange={(e) => setLaunchAfterInstall(e.target.checked)}
                  className="rounded accent-[var(--accent)]"
                />
                <span>Iniciar após instalar</span>
              </label>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-input)] border border-[var(--border-hairline)] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" />
                {editingInstance ? 'Guardar alterações' : 'Criar Instância'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
