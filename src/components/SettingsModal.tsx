import React, { useState } from 'react';
import {
  Bell,
  Check,
  Coffee,
  Copy,
  Download,
  FolderOpen,
  HardDrive,
  Info,
  Monitor,
  Palette,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import {
  AccentId,
  DEFAULT_LAUNCHER_SETTINGS,
  DeviceEditionMode,
  GameInstance,
  JavaRuntime,
  JavaVersionNumber,
  LauncherSettings,
  LayoutMode,
  ThemeMode,
} from '../types/launcher';
import { InstanceIcon } from './InstanceIcon';

export type SettingsTabId =
  | 'general'
  | 'appearance'
  | 'java'
  | 'storage'
  | 'defaults'
  | 'privacy'
  | 'notifications'
  | 'about';

interface SettingsModalProps {
  isOpen: boolean;
  initialTab?: SettingsTabId;
  onClose: () => void;
  settings: LauncherSettings;
  onUpdateSettings: (next: LauncherSettings) => void;
  runtimes: JavaRuntime[];
  onInstallRuntime: (version: JavaVersionNumber) => void;
  onUninstallRuntime: (version: JavaVersionNumber) => void;
  instances: GameInstance[];
  onDeleteInstances: (ids: string[]) => void;
  onClearCache: () => void;
  onCopyDiagnosticLogs: () => void;
  isWindowsHost: boolean;
  appVersion?: string;
  hasNewUpdate?: boolean;
  checkingUpdate?: boolean;
  onCheckForUpdates?: () => void;
}

const ACCENT_OPTIONS: { id: AccentId; label: string; color: string }[] = [
  { id: 'violet', label: 'Clássico', color: '#7C6CF0' },
  { id: 'red', label: 'TnTxk Vermelho', color: '#E5484D' },
  { id: 'orange', label: 'Laranja', color: '#F97316' },
  { id: 'amber', label: 'Âmbar', color: '#EAB308' },
  { id: 'emerald', label: 'Esmeralda', color: '#10B981' },
  { id: 'teal', label: 'Turquesa', color: '#14B8A6' },
  { id: 'sky', label: 'Azul Céu', color: '#38BDF8' },
  { id: 'pink', label: 'Magenta', color: '#D946EF' },
];

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (val: boolean) => void;
  ariaLabel: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
      checked
        ? 'border-transparent bg-[var(--accent)]'
        : 'border-[var(--border-strong)] bg-[var(--bg-input)]'
    }`}
  >
    <span
      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
        checked ? 'translate-x-6' : 'translate-x-1'
      }`}
    />
  </button>
);

const SettingRow: React.FC<{
  title: string;
  description: string;
  right: React.ReactNode;
}> = ({ title, description, right }) => (
  <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)]">
    <div className="min-w-0">
      <div className="text-sm font-medium text-[var(--text-primary)]">{title}</div>
      <div className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">{description}</div>
    </div>
    <div className="shrink-0">{right}</div>
  </div>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  initialTab = 'general',
  onClose,
  settings,
  onUpdateSettings,
  runtimes,
  onInstallRuntime,
  onUninstallRuntime,
  instances,
  onDeleteInstances,
  onClearCache,
  onCopyDiagnosticLogs,
  isWindowsHost,
  appVersion = '2.3.17',
  hasNewUpdate = false,
  checkingUpdate = false,
  onCheckForUpdates,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [installingJava, setInstallingJava] = useState<JavaVersionNumber | null>(null);
  const [newJvmArg, setNewJvmArg] = useState('');
  const [jvmTextMode, setJvmTextMode] = useState(false);
  const [selectedStorageIds, setSelectedStorageIds] = useState<string[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedLogs, setCopiedLogs] = useState(false);

  React.useEffect(() => {
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const update = <K extends keyof LauncherSettings>(key: K, value: LauncherSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const navTabs: { id: SettingsTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'general', label: 'Geral', icon: Settings },
    { id: 'appearance', label: 'Aparência', icon: Palette },
    { id: 'java', label: 'Java', icon: Coffee },
    { id: 'storage', label: 'Armazenamento', icon: HardDrive },
    { id: 'defaults', label: 'Opções predefinidas', icon: Sliders },
    { id: 'privacy', label: 'Privacidade', icon: Shield },
    { id: 'notifications', label: 'Notificações', icon: Bell },
    { id: 'about', label: 'Sobre', icon: Info },
  ];

  const totalJavaMb = runtimes.filter((r) => r.installed).reduce((acc, r) => acc + r.sizeMb, 0);
  const estimatedInstancesMb = instances.reduce((acc, inst) => acc + 240 + inst.mods.length * 14, 0);

  const handleInstallJava = (ver: JavaVersionNumber) => {
    setInstallingJava(ver);
    setTimeout(() => {
      onInstallRuntime(ver);
      setInstallingJava(null);
    }, 800);
  };

  const handleSaveClose = () => {
    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 280);
  };

  const activeAccentName = ACCENT_OPTIONS.find((a) => a.id === settings.accent)?.label || 'Clássico';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-6">
      <div className="w-full max-w-5xl h-[86vh] max-h-[760px] rounded-2xl launcher-island-solid shadow-2xl overflow-hidden flex flex-col md:flex-row border border-[var(--border-strong)]">
        {/* Left Navigation Sidebar */}
        <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border-hairline)] bg-[var(--bg-elevated)]/40 p-4 flex flex-col justify-between">
          <div>
            <div className="px-2 pb-3 mb-2">
              <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Configurações</h2>
            </div>
            <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible pb-1 md:pb-0">
              {navTabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 border ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] border-[var(--accent-border)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.04] border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="hidden md:block pt-4 border-t border-[var(--border-hairline)] px-2 text-xs text-[var(--text-muted)] space-y-0.5">
            <div className="font-semibold text-[var(--text-secondary)]">TnTxk Launcher</div>
            <div>Criador: luigifgiko</div>
            <div>{isWindowsHost ? 'Windows Host Nativo' : 'Web + Executor Local'}</div>
          </div>
        </aside>

        {/* Right Main Settings Pane */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4 shrink-0">
            <div>
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                {navTabs.find((t) => t.id === activeTab)?.label}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {activeTab === 'general' && 'Configurações gerais e preferências da aplicação'}
                {activeTab === 'appearance' && 'Personalize o visual, tema e cores do TnTxk Launcher'}
                {activeTab === 'java' && 'Gerencie ambientes Java automáticos para todas as versões do Minecraft'}
                {activeTab === 'storage' && 'Veja o espaço estimado das instâncias, Java e cache'}
                {activeTab === 'defaults' && 'Argumentos JVM e hooks padrão aplicados a novas instâncias'}
                {activeTab === 'privacy' && 'Preferências de privacidade, Discord e segurança de rede'}
                {activeTab === 'notifications' && 'Alertas sobre downloads, versões e atividade com amigos'}
                {activeTab === 'about' && 'Informações do TnTxk Launcher e registros rápidos'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors"
              aria-label="Fechar configurações"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {activeTab === 'general' && (
              <>
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">
                    Plataforma do Aplicativo & Executor
                  </div>
                  <SettingRow
                    title="Edição do Launcher (PC ou Celular)"
                    description="Use o mesmo launcher no PC (Executor Windows .bat) ou no Celular Android (Executor Termux / PojavLauncher)"
                    right={
                      <select
                        value={settings.deviceMode}
                        onChange={(e) => update('deviceMode', e.target.value as DeviceEditionMode)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] focus:outline-none"
                      >
                        <option value="auto">Automático (detectar aparelho)</option>
                        <option value="pc">PC (Windows · .bat)</option>
                        <option value="mobile">Celular (Android · Leve)</option>
                      </select>
                    }
                  />
                  <SettingRow
                    title="Perfil de Desempenho no Celular"
                    description="Limita automaticamente chunks, sombras e RAM para o celular rodar liso sem travar"
                    right={
                      <select
                        value={settings.mobilePerfProfile}
                        onChange={(e) =>
                          update('mobilePerfProfile', e.target.value as 'ultra_leve' | 'equilibrado')
                        }
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] focus:outline-none"
                      >
                        <option value="ultra_leve">Ultra Leve (4 chunks · 45 FPS)</option>
                        <option value="equilibrado">Equilibrado (6 chunks · 60 FPS)</option>
                      </select>
                    }
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">Idioma</div>
                  <SettingRow
                    title="Idioma da interface"
                    description="Escolha seu idioma preferido no launcher"
                    right={
                      <select
                        value={settings.language}
                        onChange={(e) => update('language', e.target.value as 'pt-BR' | 'en')}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] focus:outline-none"
                      >
                        <option value="pt-BR">Português (Brasil)</option>
                        <option value="en">English</option>
                      </select>
                    }
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">Aplicação</div>
                  <SettingRow
                    title="Iniciar com Duplo Clique"
                    description="Inicie uma instância clicando duas vezes nela na barra lateral"
                    right={
                      <ToggleSwitch
                        checked={settings.doubleClickToLaunch}
                        onChange={(v) => update('doubleClickToLaunch', v)}
                        ariaLabel="Iniciar com Duplo Clique"
                      />
                    }
                  />
                  <SettingRow
                    title="Minimizar ao Iniciar"
                    description="Reduzir distrações mantendo o console no app enquanto o Minecraft carrega"
                    right={
                      <ToggleSwitch
                        checked={settings.minimizeOnLaunch}
                        onChange={(v) => update('minimizeOnLaunch', v)}
                        ariaLabel="Minimizar ao Iniciar"
                      />
                    }
                  />
                  <SettingRow
                    title="Abrir Console ao Jogar"
                    description="Ir direto para a aba Console do aplicativo ao iniciar o jogo"
                    right={
                      <ToggleSwitch
                        checked={settings.openConsoleInWindow}
                        onChange={(v) => update('openConsoleInWindow', v)}
                        ariaLabel="Abrir Console ao Jogar"
                      />
                    }
                  />
                  <SettingRow
                    title="Desativar Registo de Tempo"
                    description="Não registrar minutos jogados no gráfico da página inicial"
                    right={
                      <ToggleSwitch
                        checked={settings.disablePlaytime}
                        onChange={(v) => update('disablePlaytime', v)}
                        ariaLabel="Desativar Registo de Tempo"
                      />
                    }
                  />
                  <SettingRow
                    title="Ignorar Confirmação de Eliminação"
                    description="Apagar instâncias direto sem pedir confirmação"
                    right={
                      <ToggleSwitch
                        checked={settings.skipDeleteConfirm}
                        onChange={(v) => update('skipDeleteConfirm', v)}
                        ariaLabel="Ignorar Confirmação"
                      />
                    }
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">Desempenho e Cache</div>
                  <SettingRow
                    title="Modo de desempenho"
                    description="Desativa desfoque e efeitos pesados em PCs mais simples"
                    right={
                      <ToggleSwitch
                        checked={settings.performanceMode}
                        onChange={(v) => update('performanceMode', v)}
                        ariaLabel="Modo de desempenho"
                      />
                    }
                  />
                  <SettingRow
                    title="Usar o Modrinth para mods bloqueados"
                    description="Prioriza o Modrinth automaticamente para downloads diretos sem bloqueio"
                    right={
                      <ToggleSwitch
                        checked={settings.useModrinthForBlocked}
                        onChange={(v) => update('useModrinthForBlocked', v)}
                        ariaLabel="Usar Modrinth"
                      />
                    }
                  />
                  <SettingRow
                    title="Dados em cache"
                    description="Limpa lista temporária de versões, servidores salvos locais e preferências secundárias"
                    right={
                      <button
                        type="button"
                        onClick={onClearCache}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Limpar cache
                      </button>
                    }
                  />
                </div>
              </>
            )}

            {activeTab === 'appearance' && (
              <>
                {/* Live Mini Preview Strip matching screenshot */}
                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-input)] flex items-center gap-4">
                  <div className="w-12 h-24 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-1.5 flex flex-col gap-1.5">
                    <div className="w-full h-5 rounded bg-[var(--accent)]" />
                    <div className="w-full h-3 rounded bg-white/10" />
                    <div className="w-full h-3 rounded bg-white/10" />
                  </div>
                  <div className="flex-1 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="h-3 w-40 rounded-full bg-white/20" />
                      <div className="h-6 w-20 rounded-lg bg-[var(--accent)]" />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="h-12 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)]" />
                      <div className="h-12 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)]" />
                      <div className="h-12 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)]" />
                    </div>
                  </div>
                </div>

                {/* Theme selector */}
                <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">Tema</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Escolha entre Escuro, Claro, OLED puro ou seguir o sistema
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'system', label: 'Sistema', preview: 'bg-gradient-to-br from-slate-100 via-slate-400 to-slate-900' },
                        { id: 'light', label: 'Claro', preview: 'bg-slate-100' },
                        { id: 'dark', label: 'Escuro', preview: 'bg-[#181924]' },
                        { id: 'oled', label: 'OLED', preview: 'bg-black' },
                      ] as { id: ThemeMode; label: string; preview: string }[]
                    ).map((t) => {
                      const active = settings.theme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => update('theme', t.id)}
                          className="flex flex-col items-center gap-1.5"
                        >
                          <div
                            className={`w-16 h-11 rounded-lg border-2 ${t.preview} transition-colors ${
                              active ? 'border-[var(--accent)]' : 'border-[var(--border-strong)]'
                            }`}
                          />
                          <span
                            className={`text-[11px] font-medium ${
                              active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {t.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accent colors */}
                <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">Cor de destaque</div>
                    <div className="text-xs text-[var(--text-muted)]">{activeAccentName}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENT_OPTIONS.map((a) => {
                      const active = settings.accent === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          title={a.label}
                          onClick={() => update('accent', a.id)}
                          className={`w-7 h-7 rounded-full transition-transform flex items-center justify-center ${
                            active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#13141d] scale-110' : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: a.color }}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-white" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Layout mode */}
                <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">Layout</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Moderno exibe painel de Notícias/Filtros à direita; Clássico dá largura total ao centro
                    </div>
                  </div>
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
                    {(
                      [
                        { id: 'modern', label: 'Moderno' },
                        { id: 'classic', label: 'Clássico' },
                      ] as { id: LayoutMode; label: string }[]
                    ).map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => update('layout', l.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                          settings.layout === l.id
                            ? 'bg-[var(--accent)] text-white'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>

                <SettingRow
                  title="Fundo Cósmico"
                  description="Mostrar efeitos suaves de gradiente cósmico atrás das ilhas"
                  right={
                    <ToggleSwitch
                      checked={settings.cosmicBg}
                      onChange={(v) => update('cosmicBg', v)}
                      ariaLabel="Fundo Cósmico"
                    />
                  }
                />

                <SettingRow
                  title="Ilhas Transparentes"
                  description="Tornar cartões e barras laterais levemente translúcidos com desfoque"
                  right={
                    <ToggleSwitch
                      checked={settings.transparentIslands}
                      onChange={(v) => update('transparentIslands', v)}
                      ariaLabel="Ilhas Transparentes"
                    />
                  }
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings(DEFAULT_LAUNCHER_SETTINGS)}
                    className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] underline"
                  >
                    Restaurar aparência padrão
                  </button>
                </div>
              </>
            )}

            {activeTab === 'java' && (
              <>
                <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] space-y-3">
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      Motor de execução otimizado (baixa sozinho)
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                      O Minecraft Java precisa de um motor compatível com JVM, mas você não precisa usar o Java pesado padrão. Escolha abaixo — o TnTxk baixa e configura automaticamente com proteção anti-crash.
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(
                      [
                        {
                          id: 'zulu' as const,
                          name: 'Azul Zulu JRE',
                          badge: 'Recomendado',
                          desc: 'Ultra-leve, estável e compatível com todos os mods (1.8 a 26.x).',
                        },
                        {
                          id: 'openj9' as const,
                          name: 'IBM Semeru (OpenJ9)',
                          badge: 'Menos RAM',
                          desc: 'Motor alternativo ao HotSpot: gasta até 40% menos memória RAM.',
                        },
                        {
                          id: 'graalvm' as const,
                          name: 'GraalVM Community',
                          badge: 'Mais FPS',
                          desc: 'Compilador avançado com menos travadinhas (Java 17, 21 e 25).',
                        },
                        {
                          id: 'temurin' as const,
                          name: 'Eclipse Temurin',
                          badge: 'Clássico',
                          desc: 'OpenJDK padrão e confiável com fallback automático.',
                        },
                      ]
                    ).map((eng) => {
                      const active = settings.defaultJavaOrigin === eng.id;
                      return (
                        <button
                          key={eng.id}
                          type="button"
                          onClick={() => update('defaultJavaOrigin', eng.id)}
                          className={`text-left p-3 rounded-xl border transition-colors ${
                            active
                              ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                              : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--text-primary)]">{eng.name}</span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                active
                                  ? 'bg-[var(--accent)] text-white'
                                  : 'bg-white/5 text-[var(--text-muted)]'
                              }`}
                            >
                              {eng.badge}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">{eng.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text-secondary)]">Ambientes Java</span>
                    <span>Instalados automaticamente ao iniciar uma versão</span>
                  </div>

                  {runtimes.map((rt) => {
                    const busy = installingJava === rt.version;
                    return (
                      <div
                        key={rt.version}
                        className="p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center font-mono text-sm font-bold tabular-nums ${
                              rt.installed
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                            }`}
                          >
                            {rt.version}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[var(--text-primary)]">
                              Java {rt.version}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] truncate font-mono tabular-nums">
                              {rt.installed ? `Pronto · ${rt.vendor} · ${rt.sizeMb} MB` : `Não instalado · ${rt.sizeMb} MB`}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {rt.installed ? (
                            <button
                              type="button"
                              onClick={() => onUninstallRuntime(rt.version)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remover
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleInstallJava(rt.version)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                              {busy ? 'Baixando...' : 'Instalar'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <div className="text-xs text-[var(--text-muted)] tabular-nums">
                    Runtimes ativos ocupam aproximadamente {totalJavaMb} MB quando baixados em <span className="font-mono">%APPDATA%\.tntxk\runtime</span>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'storage' && (
              <>
                <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                      <FolderOpen className="w-4 h-4 text-[var(--accent)]" />
                      Pasta do TnTxk no Windows
                    </span>
                    <span className="font-mono text-[var(--text-muted)] tabular-nums">
                      ~{((estimatedInstancesMb + totalJavaMb) / 1024).toFixed(2)} GB estimados
                    </span>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono text-xs text-[var(--text-secondary)]">
                    %APPDATA%\.tntxk\instances
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Reaproveita automaticamente assets e bibliotecas do .minecraft quando disponíveis para economizar disco.
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Instâncias ({instances.length})
                  </span>
                  {selectedStorageIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteInstances(selectedStorageIds);
                        setSelectedStorageIds([]);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-400 text-xs font-semibold transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Excluir selecionadas ({selectedStorageIds.length})
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {instances.map((inst) => {
                    const checked = selectedStorageIds.includes(inst.id);
                    const estMb = 240 + inst.mods.length * 14;
                    return (
                      <label
                        key={inst.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] cursor-pointer hover:border-[var(--border-strong)] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <InstanceIcon iconId={inst.iconId} customUrl={inst.customIconDataUrl} size={36} />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {inst.name}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                              {inst.mcVersion} · {inst.mods.length} itens
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                            ~{estMb} MB
                          </span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedStorageIds((prev) =>
                                e.target.checked ? [...prev, inst.id] : prev.filter((id) => id !== inst.id)
                              )
                            }
                            className="rounded border-white/20 accent-[var(--accent)]"
                          />
                        </div>
                      </label>
                    );
                  })}
                </div>
              </>
            )}

            {activeTab === 'defaults' && (
              <>
                <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[var(--text-primary)]">Argumentos da JVM</div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Aplicados a instâncias novas ao criar
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setJvmTextMode((v) => !v)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {jvmTextMode ? 'Ver lista' : 'Editar como texto'}
                    </button>
                  </div>

                  {jvmTextMode ? (
                    <textarea
                      rows={3}
                      value={settings.defaultJvmArgs.join(' ')}
                      onChange={(e) =>
                        update(
                          'defaultJvmArgs',
                          e.target.value.split(/\s+/).filter(Boolean)
                        )
                      }
                      className="w-full p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono text-xs text-[var(--text-primary)] focus:outline-none"
                    />
                  ) : (
                    <div className="space-y-2">
                      {settings.defaultJvmArgs.map((arg, idx) => (
                        <div
                          key={`${arg}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono text-xs text-[var(--text-primary)]"
                        >
                          <span>{arg}</span>
                          <button
                            type="button"
                            onClick={() =>
                              update(
                                'defaultJvmArgs',
                                settings.defaultJvmArgs.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-[var(--text-muted)] hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newJvmArg}
                          onChange={(e) => setNewJvmArg(e.target.value)}
                          placeholder="-XX:+UseG1GC"
                          className="flex-1 px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const trimmed = newJvmArg.trim();
                            if (!trimmed) return;
                            update('defaultJvmArgs', [...settings.defaultJvmArgs, trimmed]);
                            setNewJvmArg('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] space-y-2">
                  <div className="text-sm font-semibold text-[var(--text-primary)]">Comando pré-lançamento</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Opcional: comando executado antes de iniciar a JVM
                  </div>
                  <input
                    type="text"
                    value={settings.preLaunchCmd}
                    onChange={(e) => update('preLaunchCmd', e.target.value)}
                    placeholder="echo Iniciando TnTxk..."
                    className="w-full px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono text-xs text-[var(--text-primary)] focus:outline-none"
                  />
                </div>
              </>
            )}

            {activeTab === 'privacy' && (
              <div className="space-y-2.5">
                <SettingRow
                  title="Análise de uso anônima"
                  description="Mantida desativada por padrão no TnTxk Launcher para preservar sua privacidade"
                  right={
                    <ToggleSwitch
                      checked={settings.usageAnalytics}
                      onChange={(v) => update('usageAnalytics', v)}
                      ariaLabel="Análise de uso"
                    />
                  }
                />
                <SettingRow
                  title="Mostrar atividade no Discord"
                  description="Exibir o estado do launcher quando o Discord estiver aberto no Windows"
                  right={
                    <ToggleSwitch
                      checked={settings.discordRichPresence}
                      onChange={(v) => update('discordRichPresence', v)}
                      ariaLabel="Discord"
                    />
                  }
                />
                <SettingRow
                  title="Lista de amigos e servidores LAN"
                  description="Exibir atalhos de servidores salvos e amigos na página inicial"
                  right={
                    <ToggleSwitch
                      checked={settings.friendsListOnline}
                      onChange={(v) => update('friendsListOnline', v)}
                      ariaLabel="Lista de amigos"
                    />
                  }
                />
                <SettingRow
                  title="Preferir IPv4 e conexão segura"
                  description="Mantém -Djava.net.preferIPv4Stack=true ativo ao abrir o jogo para estabilidade em LAN"
                  right={
                    <ToggleSwitch
                      checked={settings.encryptedDns}
                      onChange={(v) => update('encryptedDns', v)}
                      ariaLabel="Preferir IPv4"
                    />
                  }
                />
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-2.5">
                <SettingRow
                  title="Ativar notificações no launcher"
                  description="Mostrar avisos de instalações de mods, skins e executor local"
                  right={
                    <ToggleSwitch
                      checked={settings.notificationsEnabled}
                      onChange={(v) => update('notificationsEnabled', v)}
                      ariaLabel="Ativar notificações"
                    />
                  }
                />
                <SettingRow
                  title="Nova versão do Minecraft lançada"
                  description="Destacar versões oficiais mais recentes no catálogo"
                  right={
                    <ToggleSwitch
                      checked={settings.notifyNewRelease}
                      onChange={(v) => update('notifyNewRelease', v)}
                      ariaLabel="Nova versão"
                    />
                  }
                />
                <SettingRow
                  title="Download concluído"
                  description="Mostrar confirmação quando mods, modpacks ou Java terminarem"
                  right={
                    <ToggleSwitch
                      checked={settings.notifyDownloadDone}
                      onChange={(v) => update('notifyDownloadDone', v)}
                      ariaLabel="Download concluído"
                    />
                  }
                />
                <SettingRow
                  title="Problemas de instalação"
                  description="Alertar imediatamente se uma versão ou loader apresentar falha"
                  right={
                    <ToggleSwitch
                      checked={settings.notifyInstallError}
                      onChange={(v) => update('notifyInstallError', v)}
                      ariaLabel="Problemas de instalação"
                    />
                  }
                />
              </div>
            )}

            {activeTab === 'about' && (
              <div className="space-y-4">
                <div className="p-5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <img
                      src="/src/assets/images/tntxk_tnt_logo_1797602250208.jpg"
                      alt="Emblema TnTxk"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border border-[var(--border-strong)]"
                    />
                    <div>
                      <div className="text-base font-bold text-[var(--text-primary)]">TnTxk Launcher</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        Criador: <span className="font-semibold text-[var(--text-primary)]">luigifgiko</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-1">
                        Não é um produto oficial do Minecraft. Não associado à Mojang ou Microsoft.
                      </div>
                    </div>
                  </div>
                  <div className="text-right text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    <div>Edição Web + Windows</div>
                    <div>{isWindowsHost ? 'Modo Local Direto' : 'Executor 127.0.0.1:25595'}</div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                      <Monitor className="w-4 h-4 text-[var(--accent)]" />
                      Registros do Console
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Copie os últimos registros da execução do Minecraft para compartilhar ou depurar
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onCopyDiagnosticLogs();
                      setCopiedLogs(true);
                      setTimeout(() => setCopiedLogs(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-elevated)] hover:bg-white/10 border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
                  >
                    {copiedLogs ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedLogs ? 'Copiado' : 'Copiar registros'}
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                      <RefreshCw className={`w-4 h-4 ${hasNewUpdate ? 'text-[var(--accent)]' : 'text-emerald-400'}`} />
                      Atualizações do Launcher (v{appVersion})
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {hasNewUpdate
                        ? 'Existe uma nova versão pronta para instalar — clique para ver o que mudou'
                        : 'Você está usando a versão mais recente com versões 1.0 até 26.4+ e authlib-injector 1.2.8'}
                    </div>
                  </div>
                  {onCheckForUpdates ? (
                    <button
                      type="button"
                      onClick={onCheckForUpdates}
                      disabled={checkingUpdate}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-60 ${
                        hasNewUpdate
                          ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                          : 'bg-[var(--bg-elevated)] hover:bg-white/10 border border-[var(--border-hairline)] text-[var(--text-primary)]'
                      }`}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                      {checkingUpdate
                        ? 'Verificando...'
                        : hasNewUpdate
                        ? 'Ver atualização'
                        : 'Verificar atualizações'}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-400">Atualizado</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Footer Action */}
          <div className="px-6 py-4 border-t border-[var(--border-hairline)] flex items-center justify-between gap-4 shrink-0 bg-[var(--bg-elevated)]/30">
            <span className="text-xs text-[var(--text-muted)]">
              Alterações salvas automaticamente no navegador
            </span>
            <button
              type="button"
              onClick={handleSaveClose}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              <Check className="w-4 h-4" />
              {savedNotice ? 'Guardado!' : 'Guardar alterações'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
