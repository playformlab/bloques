import { useEffect, useState } from 'react';
import { Check, ClipboardCopy, KeyRound, Loader2, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { DEFAULT_BOX_LIMITS, SHAPE_META, SHAPE_ORDER } from '../data/palettes';
import { buildAiPrompt, DEFAULT_MODELS } from '../engine/ai';
import type {
  AiProvider,
  AiSettings,
  BoxLimits,
  ComplexityLevel,
  ShapeId,
  SheetSettings,
  TilePalette,
} from '../types';
import { ShapeIcon } from './ShapeIcon';

export type ModalTab = 'create' | 'bridge' | 'api' | 'box';

interface AiModalProps {
  open: boolean;
  initialTab: ModalTab;
  initialPrompt: string;
  complexity: ComplexityLevel;
  aiSettings: AiSettings;
  sheetSettings: SheetSettings;
  boxLimits: BoxLimits;
  palette: TilePalette;
  isGenerating: boolean;
  error: string | null;
  onClose: () => void;
  onUpdateAiSettings: (patch: Partial<AiSettings>) => void;
  onUpdateSheetSettings: (patch: Partial<SheetSettings>) => void;
  onUpdateBoxLimit: (shape: ShapeId, count: number) => void;
  onResetBoxLimits: () => void;
  onGenerateInstant: (subject: string, lv: ComplexityLevel) => void;
  onGenerateWithApi: (subject: string, lv: ComplexityLevel) => Promise<void>;
  onImportPastedJson: (jsonText: string, subject: string, lv: ComplexityLevel) => void;
}

const QUICK_IDEAS = ['unicorn', 'dinosaur', 'pizza', 'mermaid', 'castle', 'shark'];

export function AiModal({
  open,
  initialTab,
  initialPrompt,
  complexity,
  aiSettings,
  sheetSettings,
  boxLimits,
  palette,
  isGenerating,
  error,
  onClose,
  onUpdateAiSettings,
  onUpdateSheetSettings,
  onUpdateBoxLimit,
  onResetBoxLimits,
  onGenerateInstant,
  onGenerateWithApi,
  onImportPastedJson,
}: AiModalProps) {
  const [tab, setTab] = useState<ModalTab>(initialTab);
  const [subject, setSubject] = useState(initialPrompt || '');
  const [lv, setLv] = useState<ComplexityLevel>(complexity);
  const [pastedJson, setPastedJson] = useState('');
  const [copied, setCopied] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const promptText = buildAiPrompt(subject || 'dinosaur', lv);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setLocalError('Clipboard blocked — you can select and copy the prompt text manually.');
    }
  };

  const handleImport = () => {
    setLocalError(null);
    if (!pastedJson.trim()) {
      setLocalError('Paste the JSON reply from ChatGPT, Gemini, or Claude first.');
      return;
    }
    try {
      onImportPastedJson(pastedJson, subject, lv);
      setPastedJson('');
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not parse JSON.');
    }
  };

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const word = subject.trim();
    if (!word) {
      setLocalError('Write any word (e.g. unicorn, dinosaur, pizza).');
      return;
    }
    if (aiSettings.apiKey.trim()) {
      await onGenerateWithApi(word, lv);
    } else {
      onGenerateInstant(word, lv);
    }
  };

  const handleApiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!subject.trim()) {
      setLocalError('Enter an animal or object to create.');
      return;
    }
    await onGenerateWithApi(subject.trim(), lv);
  };

  const totalBoxPieces = SHAPE_ORDER.reduce((acc, s) => acc + boxLimits[s], 0);

  return (
    <div
      className="modal-backdrop no-print"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card" role="dialog" aria-modal="true" aria-label="AI Maker">
        <div className="modal-header">
          {tab === 'create' ? (
            <div className="modal-simple-title">
              <Sparkles size={16} />
              <span>AI Maker</span>
            </div>
          ) : (
            <div className="modal-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={false}
                className="modal-tab"
                onClick={() => setTab('create')}
              >
                <Sparkles size={14} />
                <span>Create</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'box'}
                className={`modal-tab ${tab === 'box' ? 'is-active' : ''}`}
                onClick={() => setTab('box')}
              >
                <SlidersHorizontal size={14} />
                <span>Tiles &amp; Box</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'api'}
                className={`modal-tab ${tab === 'api' ? 'is-active' : ''}`}
                onClick={() => setTab('api')}
              >
                <KeyRound size={14} />
                <span>API Key</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'bridge'}
                className={`modal-tab ${tab === 'bridge' ? 'is-active' : ''}`}
                onClick={() => setTab('bridge')}
              >
                <ClipboardCopy size={14} />
                <span>Copy-Paste JSON</span>
              </button>
            </div>
          )}
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {tab === 'create' && (
            <form className="modal-stack" onSubmit={handleQuickCreate}>
              <div className="field-block">
                <label htmlFor="ai-maker-word-input">What do you want to build?</label>
                <input
                  id="ai-maker-word-input"
                  type="text"
                  className="field-input is-large"
                  placeholder="Write any word (e.g. unicorn, dinosaur, pizza…)"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  autoFocus
                  autoComplete="off"
                />
              </div>

              <div className="quick-ideas-row" aria-label="Quick ideas">
                {QUICK_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    className="quick-idea-chip"
                    onClick={() => {
                      if (aiSettings.apiKey.trim()) {
                        void onGenerateWithApi(idea, lv);
                      } else {
                        onGenerateInstant(idea, lv);
                      }
                    }}
                  >
                    {idea}
                  </button>
                ))}
              </div>

              {(localError || error) && <p className="inline-error">{localError || error}</p>}

              <div className="modal-actions is-simple-footer">
                <div className="modal-footer-links">
                  <button type="button" className="text-btn" onClick={() => setTab('box')}>
                    Tile &amp; box size
                  </button>
                  <button type="button" className="text-btn" onClick={() => setTab('api')}>
                    API key &amp; advanced
                  </button>
                </div>
                <button
                  id="ai-maker-submit-btn"
                  type="submit"
                  className="btn-primary"
                  disabled={isGenerating}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 size={14} className="spin" />
                      <span>Building…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      <span>Make illustration</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {tab === 'bridge' && (
            <div className="modal-stack">
              <p className="modal-intro">
                Create any animal or scene using your regular ChatGPT, Gemini, or Claude chat — no
                API key required.
              </p>

              <div className="field-pair">
                <div className="field-block is-grow">
                  <label htmlFor="bridge-subject">What do you want to build?</label>
                  <input
                    id="bridge-subject"
                    type="text"
                    className="field-input"
                    placeholder="e.g. dinosaur, flamingo, giraffe, submarine…"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </div>
                <div className="field-block">
                  <label>Complexity</label>
                  <div className="mini-lv-group">
                    {([1, 2, 3, 4, 5] as ComplexityLevel[]).map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`mini-lv-btn ${lv === n ? 'is-active' : ''}`}
                        onClick={() => setLv(n)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="step-card">
                <div className="step-head">
                  <span className="step-num">1</span>
                  <span>Copy this tailored prompt &amp; paste it into ChatGPT, Gemini, or Claude</span>
                  <button
                    id="copy-bridge-prompt"
                    type="button"
                    className="copy-prompt-btn"
                    onClick={handleCopyPrompt}
                  >
                    {copied ? <Check size={14} /> : <ClipboardCopy size={14} />}
                    <span>{copied ? 'Copied!' : 'Copy prompt'}</span>
                  </button>
                </div>
                <textarea
                  className="prompt-preview-box"
                  readOnly
                  value={promptText}
                  rows={4}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </div>

              <div className="step-card">
                <div className="step-head">
                  <span className="step-num">2</span>
                  <span>Paste the AI’s JSON response below</span>
                </div>
                <textarea
                  id="bridge-json-input"
                  className="json-paste-box"
                  placeholder='{ "en": "dinosaur", "es": "dinosaurio", "tiles": [ ... ] }'
                  value={pastedJson}
                  onChange={(e) => setPastedJson(e.target.value)}
                  rows={5}
                />
              </div>

              {(localError || error) && <p className="inline-error">{localError || error}</p>}

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button
                  id="import-bridge-json"
                  type="button"
                  className="btn-primary"
                  onClick={handleImport}
                >
                  <Sparkles size={14} />
                  <span>Build on sheet</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'api' && (
            <form className="modal-stack" onSubmit={handleApiSubmit}>
              <p className="modal-intro">
                Optional: connect a personal API key for 1-click prompting directly in the sidebar.
                Google Gemini offers a generous free tier for personal use. Your key stays strictly
                in your browser’s local storage.
              </p>

              <div className="field-pair">
                <div className="field-block">
                  <label htmlFor="api-provider">Provider</label>
                  <select
                    id="api-provider"
                    className="field-input"
                    value={aiSettings.provider}
                    onChange={(e) => {
                      const next = e.target.value as AiProvider;
                      onUpdateAiSettings({ provider: next, model: DEFAULT_MODELS[next] });
                    }}
                  >
                    <option value="gemini">Google Gemini (free tier)</option>
                    <option value="openai">OpenAI</option>
                    <option value="anthropic">Anthropic Claude</option>
                  </select>
                </div>

                <div className="field-block is-grow">
                  <label htmlFor="api-model">Model</label>
                  <input
                    id="api-model"
                    type="text"
                    className="field-input"
                    value={aiSettings.model}
                    onChange={(e) => onUpdateAiSettings({ model: e.target.value })}
                    placeholder={DEFAULT_MODELS[aiSettings.provider]}
                  />
                </div>
              </div>

              <div className="field-block">
                <label htmlFor="api-key-input">Personal API key</label>
                <input
                  id="api-key-input"
                  type="password"
                  className="field-input"
                  value={aiSettings.apiKey}
                  onChange={(e) => onUpdateAiSettings({ apiKey: e.target.value })}
                  placeholder={
                    aiSettings.provider === 'gemini'
                      ? 'AIza…'
                      : aiSettings.provider === 'openai'
                      ? 'sk-…'
                      : 'sk-ant-…'
                  }
                  autoComplete="off"
                />
              </div>

              <div className="popover-divider" />

              <div className="field-pair">
                <div className="field-block is-grow">
                  <label htmlFor="api-subject">Try generating right now</label>
                  <input
                    id="api-subject"
                    type="text"
                    className="field-input"
                    placeholder="e.g. elephant, dinosaur, octopus…"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </div>
                <div className="field-block">
                  <label>Complexity</label>
                  <div className="mini-lv-group">
                    {([1, 2, 3, 4, 5] as ComplexityLevel[]).map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`mini-lv-btn ${lv === n ? 'is-active' : ''}`}
                        onClick={() => setLv(n)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {(localError || error) && <p className="inline-error">{localError || error}</p>}

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Save &amp; close
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={isGenerating || !aiSettings.apiKey.trim()}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 size={14} className="spin" />
                      <span>Generating…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      <span>Generate now</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {tab === 'box' && (
            <div className="modal-stack">
              <div className="field-block">
                <label htmlFor="tile-mm-input">
                  Physical wooden tile side length (for exact 1:1 mats)
                </label>
                <p className="field-help">
                  Measure one side of your square block in millimetres (most wooden sets are 25 mm,
                  some compact sets are 20–24 mm).
                </p>
                <div className="mm-row">
                  <input
                    id="tile-mm-range"
                    type="range"
                    min={16}
                    max={32}
                    step={0.5}
                    value={sheetSettings.tileEdgeMm}
                    onChange={(e) =>
                      onUpdateSheetSettings({ tileEdgeMm: parseFloat(e.target.value) })
                    }
                  />
                  <div className="mm-input-box">
                    <input
                      id="tile-mm-input"
                      type="number"
                      min={14}
                      max={40}
                      step={0.5}
                      value={sheetSettings.tileEdgeMm}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v) && v >= 12 && v <= 45) {
                          onUpdateSheetSettings({ tileEdgeMm: v });
                        }
                      }}
                    />
                    <span>mm</span>
                  </div>
                </div>
              </div>

              <div className="popover-divider" />

              <div className="field-block">
                <div className="limits-head">
                  <div>
                    <label>My Box Piece Limits ({totalBoxPieces} pcs total)</label>
                    <p className="field-help">
                      Gently warns you above the sheet if a high-complexity design needs more pieces
                      than your set contains.
                    </p>
                  </div>
                  <label className="switch-inline">
                    <input
                      type="checkbox"
                      checked={sheetSettings.checkBoxLimits}
                      onChange={(e) =>
                        onUpdateSheetSettings({ checkBoxLimits: e.target.checked })
                      }
                    />
                    <span>Warn</span>
                  </label>
                </div>

                <div className="limits-grid">
                  {SHAPE_ORDER.map((shape) => (
                    <div key={shape} className="limit-cell">
                      <ShapeIcon shape={shape} color={palette[shape]} size={22} />
                      <span className="limit-name">{SHAPE_META[shape].en}</span>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        className="limit-input"
                        value={boxLimits[shape]}
                        onChange={(e) => {
                          const n = Math.max(0, Math.min(200, parseInt(e.target.value, 10) || 0));
                          onUpdateBoxLimit(shape, n);
                        }}
                        aria-label={`Box limit for ${SHAPE_META[shape].en}`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="text-btn"
                  onClick={onResetBoxLimits}
                  title={`Reset to default ${Object.values(DEFAULT_BOX_LIMITS).reduce((a, b) => a + b, 0)}-piece counts`}
                >
                  Reset defaults
                </button>
                <button type="button" className="btn-primary" onClick={onClose}>
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
