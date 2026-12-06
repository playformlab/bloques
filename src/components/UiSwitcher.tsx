import { BookOpen, Columns3, Feather } from 'lucide-react';
import type { UiMode } from '../types';

interface UiSwitcherProps {
  uiMode: UiMode;
  onChangeUiMode: (mode: UiMode) => void;
}

const UI_OPTIONS: Array<{
  id: UiMode;
  label: string;
  hint: string;
  icon: typeof Feather;
}> = [
  {
    id: 'playroom',
    label: 'Playroom',
    hint: 'Picture-book explorer — horizontal cards & kid-friendly build mat',
    icon: BookOpen,
  },
  {
    id: 'atelier',
    label: 'Atelier',
    hint: 'Calm paper studio — full-height library & floating sheet dock',
    icon: Feather,
  },
  {
    id: 'workshop',
    label: 'Workshop',
    hint: '3-pane maker studio — vertical index, live inventory & inspector',
    icon: Columns3,
  },
];

export function UiSwitcher({ uiMode, onChangeUiMode }: UiSwitcherProps) {
  return (
    <div className="ui-switcher" role="group" aria-label="Switch interface layout">
      {UI_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = uiMode === opt.id;
        return (
          <button
            key={opt.id}
            id={`ui-mode-${opt.id}`}
            type="button"
            className={`ui-switch-btn ${active ? 'is-active' : ''}`}
            onClick={() => onChangeUiMode(opt.id)}
            aria-pressed={active}
            title={opt.hint}
          >
            <Icon size={13} strokeWidth={2.2} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
