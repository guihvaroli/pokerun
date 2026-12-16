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
                  {t('aboutEmuTitle')}
                </h3>
                <p className="mt-1">{t('aboutEmuDesc1')}</p>
                <p className="mt-1.5">{t('aboutEmuDesc2')}</p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <a
                    href="https://www.mozilla.org/en-US/MPL/2.0/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {t('aboutMplOfficialLink')}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href="https://github.com/guihvaroli/pokerun/tree/main/apps/web/src/vendor/mgba-wasm"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {t('aboutModifiedSourceLink')}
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
                  {t('aboutCalcTitle')}
                </h3>
                <p className="mt-1">{t('aboutCalcDesc')}</p>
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
                  {t('aboutDisclaimerTitle')}
                </h3>
                <p className="mt-1">{t('aboutDisclaimerDesc')}</p>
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
                  {t('privacyLocalTitle')}
                </h3>
                <p className="mt-1">{t('privacyLocalDesc')}</p>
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
                  {t('privacyStorageTitle')}
                </h3>
                <p className="mt-1">{t('privacyStorageDesc')}</p>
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
                  {t('privacyTermsTitle')}
                </h3>
                <p className="mt-1">{t('privacyTermsDesc')}</p>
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
                  {t('supportComingSoonBanner', { rom: focusRomName })}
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
                  {t('supportFreeTitle')}
                </h3>
                <p className="mt-1">{t('supportFreeDesc')}</p>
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
                  {t('supportRoadmapTitle')}
                </h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  <li>{t('supportRoadmapItem1')}</li>
                  <li>{t('supportRoadmapItem2')}</li>
                  <li>{t('supportRoadmapItem3')}</li>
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
                    {t('supportKofiBtn')}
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
                    {t('supportPatreonBtn')}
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
                    <span>{t('supportSoonGithub')}</span>
                    <a
                      href="https://github.com/guihvaroli/pokerun"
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
