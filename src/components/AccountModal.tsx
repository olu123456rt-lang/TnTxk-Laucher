import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, KeyRound, Trash2, WifiOff, X } from 'lucide-react';
import { Account } from '../types/launcher';
import { generateOfflineUuid, SKIN_PRESETS } from '../data/launcherCatalog';
import { MinecraftCharacterCanvas } from './MinecraftCharacterCanvas';

interface AccountModalProps {
  isOpen: boolean;
  initialMode?: 'welcome' | 'offline' | 'microsoft' | 'manage';
  onClose: () => void;
  accounts: Account[];
  activeAccountId: string;
  onSelectAccount: (id: string) => void;
  onAddAccount: (account: Account) => void;
  onDeleteAccount: (id: string) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  initialMode = 'welcome',
  onClose,
  accounts,
  activeAccountId,
  onSelectAccount,
  onAddAccount,
  onDeleteAccount,
}) => {
  const [step, setStep] = useState<'welcome' | 'offline' | 'microsoft' | 'manage'>(initialMode);
  const [offlineNick, setOfflineNick] = useState('');
  const [offlineSkinId, setOfflineSkinId] = useState('tnt_knight');

  const [msStep, setMsStep] = useState<'idle' | 'authenticating'>('idle');
  const [msEmail, setMsEmail] = useState('');
  const [msNick, setMsNick] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setStep(initialMode);
      setErrorMsg('');
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleAddOffline = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = offlineNick.trim();
    if (trimmed.length < 3 || trimmed.length > 16 || !/^[a-zA-Z0-9_]+$/.test(trimmed)) {
      setErrorMsg('O nick deve ter entre 3 e 16 caracteres (apenas letras, números e _).');
      return;
    }
    setErrorMsg('');
    const newAcc: Account = {
      id: `acc-off-${Date.now()}`,
      username: trimmed,
      type: 'offline',
      uuid: generateOfflineUuid(trimmed),
      skinPresetId: offlineSkinId,
      skinModel: offlineSkinId === 'alex' ? 'slim' : 'classic',
      capePresetId: 'tntxk',
      createdAt: Date.now(),
    };
    onAddAccount(newAcc);
    setOfflineNick('');
    onClose();
  };

  const handleStartMicrosoftAuth = (e: React.FormEvent) => {
    e.preventDefault();
    const nick = msNick.trim();
    const email = msEmail.trim();
    if (!email.includes('@')) {
      setErrorMsg('Informe um e-mail Microsoft válido.');
      return;
    }
    if (nick.length < 3 || nick.length > 16 || !/^[a-zA-Z0-9_]+$/.test(nick)) {
      setErrorMsg('Informe seu Gamertag / Nick do Minecraft (3 a 16 caracteres).');
      return;
    }
    setErrorMsg('');
    setMsStep('authenticating');

    setTimeout(() => {
      const newAcc: Account = {
        id: `acc-ms-${Date.now()}`,
        username: nick,
        type: 'microsoft',
        email,
        uuid: generateOfflineUuid(`ms:${email}:${nick}`),
        skinPresetId: 'steve',
        skinModel: 'classic',
        capePresetId: 'migrator',
        createdAt: Date.now(),
      };
      onAddAccount(newAcc);
      setMsEmail('');
      setMsNick('');
      setMsStep('idle');
      onClose();
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 bg-[#070912]/95 launcher-cosmic-bg backdrop-blur-md">
      <div className="w-full max-w-[440px] rounded-2xl launcher-island-solid border border-[var(--border-strong)] shadow-2xl p-7 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors"
          aria-label="Fechar"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Centered Emblem */}
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src="/src/assets/images/tntxk_tnt_logo_1797602250208.jpg"
            alt="TnTxk Launcher"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-xl object-cover border border-white/15 mb-4"
          />
          {step === 'welcome' && (
            <>
              <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
                Bem-vindo ao TnTxk Launcher
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Adicione uma nova conta ou alterne entre seus perfis salvos
              </p>
            </>
          )}
          {step === 'offline' && (
            <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">
              Entrar em Conta Offline
            </h2>
          )}
          {step === 'microsoft' && (
            <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">
              Entrar com a Microsoft
            </h2>
          )}
          {step === 'manage' && (
            <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">
              Suas Contas Salvas
            </h2>
          )}
        </div>

        {errorMsg && (
          <div className="mb-4 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 text-center">
            {errorMsg}
          </div>
        )}

        {step === 'welcome' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setStep('microsoft');
                setErrorMsg('');
              }}
              className="w-full py-3 px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors shadow-lg"
            >
              <span className="grid grid-cols-2 gap-0.5 w-3.5 h-3.5">
                <span className="bg-white/95 rounded-[1px]" />
                <span className="bg-white/95 rounded-[1px]" />
                <span className="bg-white/95 rounded-[1px]" />
                <span className="bg-white/95 rounded-[1px]" />
              </span>
              Continuar com a Microsoft
            </button>

            <button
              type="button"
              onClick={() => {
                setStep('offline');
                setErrorMsg('');
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
            >
              Usar uma conta offline
            </button>

            <p className="text-[11px] text-[var(--text-muted)] text-center leading-relaxed pt-1">
              O TnTxk nunca guarda sua senha da Microsoft. No modo offline você escolhe qualquer nick e sua skin aparece no jogo.
            </p>

            {accounts.length > 0 && (
              <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs">
                <span className="text-[var(--text-muted)]">{accounts.length} conta(s) salva(s)</span>
                <button
                  type="button"
                  onClick={() => setStep('manage')}
                  className="font-semibold text-[var(--accent)] hover:underline"
                >
                  Alternar ou remover
                </button>
              </div>
            )}
          </div>
        )}

        {step === 'offline' && (
          <form onSubmit={handleAddOffline} className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setStep('welcome');
                setErrorMsg('');
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar aos métodos
            </button>

            <input
              type="text"
              value={offlineNick}
              onChange={(e) => setOfflineNick(e.target.value)}
              placeholder="Digite seu nick (ex: luigifgiko)"
              maxLength={16}
              autoFocus
              className="w-full px-4 py-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-strong)] focus:border-[var(--accent-border)] text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />

            <div className="grid grid-cols-3 gap-2">
              {SKIN_PRESETS.slice(0, 3).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setOfflineSkinId(preset.id)}
                  className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-colors ${
                    offlineSkinId === preset.id
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-input)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                  }`}
                >
                  <MinecraftCharacterCanvas
                    skinPresetId={preset.id}
                    skinModel={preset.model}
                    capePresetId="none"
                    mode="head"
                    size={24}
                  />
                  <span className="text-[11px] font-medium truncate">{preset.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              Entrar
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-[11px] text-[var(--text-muted)] text-center leading-relaxed">
              As contas offline permitem jogar com qualquer nome em mundos locais, LAN com amigos e servidores piratas.
            </p>
          </form>
        )}

        {step === 'microsoft' && (
          <form onSubmit={handleStartMicrosoftAuth} className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setStep('welcome');
                setErrorMsg('');
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar aos métodos
            </button>

            <div className="p-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-xs text-[var(--text-muted)] leading-relaxed">
              Ao iniciar o jogo, o login oficial Microsoft Device Code abrirá no navegador e exibirá o código na aba Console.
            </div>

            <input
              type="email"
              value={msEmail}
              onChange={(e) => setMsEmail(e.target.value)}
              placeholder="E-mail Microsoft (ex: jogador@outlook.com)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <input
              type="text"
              value={msNick}
              onChange={(e) => setMsNick(e.target.value)}
              placeholder="Nick / Gamertag do Minecraft"
              maxLength={16}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />

            <button
              type="submit"
              disabled={msStep === 'authenticating'}
              className="w-full py-3 px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <KeyRound className="w-4 h-4" />
              {msStep === 'authenticating' ? 'Salvando perfil...' : 'Entrar pela Microsoft'}
            </button>
          </form>
        )}

        {step === 'manage' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setStep('welcome')}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Adicionar nova conta
            </button>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {accounts.map((acc) => {
                const isActive = acc.id === activeAccountId;
                return (
                  <div
                    key={acc.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                      isActive
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                        : 'bg-[var(--bg-input)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAccount(acc.id);
                        onClose();
                      }}
                      className="flex items-center gap-3 text-left min-w-0 flex-1"
                    >
                      <MinecraftCharacterCanvas
                        skinPresetId={acc.skinPresetId}
                        customSkinDataUrl={acc.customSkinDataUrl}
                        skinModel={acc.skinModel}
                        capePresetId={acc.capePresetId}
                        customCapeDataUrl={acc.customCapeDataUrl}
                        mode="head"
                        size={34}
                        className="rounded"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {acc.username}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                          {acc.type === 'offline' && <WifiOff className="w-3 h-3" />}
                          <span>{acc.type === 'microsoft' ? 'Microsoft' : 'Conta Offline'}</span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {isActive && <Check className="w-4 h-4 text-[var(--accent)]" />}
                      {accounts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteAccount(acc.id)}
                          className="p-1.5 text-[var(--text-muted)] hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors"
                          title="Remover conta"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 text-center text-[11px] text-[var(--text-muted)] space-y-0.5">
        <div>TnTxk Launcher · Criador: luigifgiko</div>
        <div>NÃO É UM PRODUTO OFICIAL DO MINECRAFT. NÃO APROVADO NEM ASSOCIADO À MOJANG OU MICROSOFT.</div>
      </div>
    </div>
  );
};
