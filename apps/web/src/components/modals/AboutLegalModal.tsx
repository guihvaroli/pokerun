import { useEffect, useState } from 'react';
import { ExternalLink, Heart, Scale, ShieldCheck, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

export type AboutLegalTab = 'licenses' | 'privacy' | 'support';

interface AboutLegalModalProps {
  isOpen: boolean;
  initialTab?: AboutLegalTab;
  focusRomName?: string | null;
  onClose: () => void;
}

const KOFI_URL = import.meta.env.VITE_KOFI_URL as string | undefined;
const PATREON_URL = import.meta.env.VITE_PATREON_URL as string | undefined;

export function AboutLegalModal({
  isOpen,
  initialTab = 'licenses',
  focusRomName = null,
  onClose,
}: AboutLegalModalProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<AboutLegalTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.6)' }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-default)' }}
        >
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              {t('aboutTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 transition hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="flex gap-1 border-b px-5 py-2"
          style={{
            backgroundColor: 'var(--bg-app)',
            borderColor: 'var(--border-default)',
          }}
        >
          <button
            type="button"
            onClick={() => setTab('licenses')}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            style={
              tab === 'licenses'
                ? {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-on)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Scale className="h-3.5 w-3.5" />
            {t('aboutAndLicenses')}
          </button>

          <button
            type="button"
            onClick={() => setTab('privacy')}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            style={
              tab === 'privacy'
                ? {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-on)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {t('privacyAndTerms')}
          </button>

          <button
            type="button"
            onClick={() => setTab('support')}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            style={
              tab === 'support'
                ? {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-on)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Heart className="h-3.5 w-3.5" />
            {t('supportAndPro')}
          </button>
        </div>

        {/* Body */}
        <div
          className="flex-1 space-y-4 overflow-y-auto p-5 text-xs leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          {tab === 'licenses' && (
            <>
              <div
                className="rounded-lg border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                }}
              >
                <h3
                  className="text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Emulador Web — mGBA (MPL-2.0)
                </h3>
                <p className="mt-1">
                  O emulador integrado é alimentado pelo{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>mGBA</strong>{' '}
                  (criado por Jeffrey Pfau) e seu port WebAssembly{' '}
                  <code className="font-mono">thenick775/mgba</code>, licenciados
                  sob a{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>
                    Mozilla Public License 2.0 (MPL-2.0)
                  </strong>
                  .
                </p>
                <p className="mt-1.5">
                  Em conformidade com a Seção 3.2 da MPL-2.0, o patch de leitura
                  de barramento de memória (<code className="font-mono">readBus8</code>{' '}
                  / <code className="font-mono">readRamRange</code>) e o texto
                  integral da licença estão disponíveis publicamente:
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <a
                    href="https://www.mozilla.org/en-US/MPL/2.0/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Texto oficial MPL-2.0
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href="https://github.com/guihvaroli/rr41-hardcore-calc/tree/main/apps/web/src/vendor/mgba-wasm"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Código-fonte modificado &amp; Patch
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              <div
                className="rounded-lg border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                }}
              >
                <h3
                  className="text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Motor de Dano — @smogon/calc (MIT)
                </h3>
                <p className="mt-1">
                  Os cálculos base de dano utilizam{' '}
                  <code className="font-mono">@smogon/calc</code> sob licença{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>MIT</strong>,
                  com overrides customizados para mecânicas e abilities do
                  Radical Red 4.1.
                </p>
              </div>

              <div
                className="rounded-lg border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                }}
              >
                <h3
                  className="text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Aviso Legal / Não-Afiliação
                </h3>
                <p className="mt-1">
                  Este projeto é uma ferramenta independente criada por fãs. Não é
                  afiliado, patrocinado ou endossado pela Nintendo, Creatures
                  Inc., GAME FREAK Inc. ou pelos criadores das ROM hacks. Nenhuma
                  ROM <code className="font-mono">.gba</code> ou arquivo protegido
                  por direitos autorais é hospedado ou distribuído por este site —
                  o usuário fornece seus próprios arquivos localmente.
                </p>
              </div>
            </>
          )}

          {tab === 'privacy' && (
            <>
              <div
                className="rounded-lg border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                }}
              >
                <h3
                  className="text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Processamento 100% Local (ROMs e Saves)
                </h3>
                <p className="mt-1">
                  Todas as ROMs (<code className="font-mono">.gba</code>), saves (
                  <code className="font-mono">.sav</code>), save states e leituras
                  de RAM rodam inteiramente no seu navegador via WebAssembly.
                  Nenhum arquivo de jogo é enviado para nossos servidores.
                </p>
              </div>

              <div
                className="rounded-lg border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                }}
              >
                <h3
                  className="text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Armazenamento Local &amp; Cookies
                </h3>
                <p className="mt-1">
                  Seu progresso de bosses, PC Box, tracker de Nuzlocke e
                  configurações ficam salvos localmente no{' '}
                  <code className="font-mono">localStorage</code> e{' '}
                  <code className="font-mono">IndexedDB</code> do seu dispositivo.
                  Cookies ou métricas agregadas de uso podem ser utilizados
                  futuramente para análise de desempenho e exibição de anúncios não
                  intrusivos em conformidade com LGPD/GDPR.
                </p>
              </div>

              <div
                className="rounded-lg border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                }}
              >
                <h3
                  className="text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Termos de Uso
                </h3>
                <p className="mt-1">
                  O software é fornecido &ldquo;como está&rdquo;, sem garantias.
                  Você é integralmente responsável por possuir legalmente os
                  arquivos que carrega no emulador web e por realizar backups
                  periódicos do seu <code className="font-mono">.sav</code>.
                </p>
              </div>
            </>
          )}

          {tab === 'support' && (
            <>
              {focusRomName && (
                <div
                  className="rounded-lg border p-3"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <strong>{focusRomName}</strong> está no roadmap de expansão
                  Multi-ROM! Apoie o projeto para ajudar a priorizar o suporte
                  completo de offsets de RAM, treinadores e overrides.
                </div>
              )}

              <div
                className="rounded-lg border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                }}
              >
                <h3
                  className="text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Ferramenta Base 100% Gratuita
                </h3>
                <p className="mt-1">
                  Calculadora, Emulador Web com RAM ao vivo, PC Box tática,
                  Nuzlocke Tracker e OBS Overlay são e continuarão gratuitos para
                  toda a comunidade.
                </p>
              </div>

              <div
                className="rounded-lg border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                }}
              >
                <h3
                  className="text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Roadmap Comunitário &amp; Recursos Pro Futuros
                </h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  <li>
                    Suporte Multi-ROM: <strong>Emerald Imperium</strong> e{' '}
                    <strong>Run &amp; Bun</strong>
                  </li>
                  <li>
                    <strong>Cloud Save Sync:</strong> jogue no PC e continue a
                    mesma run no celular com histórico automático
                  </li>
                  <li>
                    <strong>Zero Ads</strong> e temas extras para OBS Streamer
                    Overlay
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {KOFI_URL && (
                  <a
                    href={KOFI_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold transition hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-on)',
                    }}
                  >
                    <Heart className="h-3.5 w-3.5" />
                    Apoiar no Ko-fi
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {PATREON_URL && (
                  <a
                    href={PATREON_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-bold transition hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--bg-app)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Heart className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                    Apoiar no Patreon
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {!KOFI_URL && !PATREON_URL && (
                  <div
                    className="flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5"
                    style={{
                      backgroundColor: 'var(--bg-app)',
                      borderColor: 'var(--border-default)',
                    }}
                  >
                    <span>Em breve — acompanhe no GitHub</span>
                    <a
                      href="https://github.com/guihvaroli/rr41-hardcore-calc"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      GitHub
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
