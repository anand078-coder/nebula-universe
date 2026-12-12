import { Pause, Play, RotateCcw, X } from 'lucide-react';
import type { QualityPreset, UniverseSettings } from '../../types/universe';

interface SettingsPopoverProps {
  embedded?: boolean;
  settings: UniverseSettings;
  onUpdateSettings: (patch: Partial<UniverseSettings>) => void;
  onResetCamera: () => void;
  onResetSampleNodes: () => void;
  onClose: () => void;
}

const QUALITY_OPTIONS: { value: QualityPreset; label: string }[] = [
  { value: 'low', label: 'Lite' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'high', label: 'Dense' },
];

export function SettingsPopover({
  embedded = false,
  settings,
  onUpdateSettings,
  onResetCamera,
  onResetSampleNodes,
  onClose,
}: SettingsPopoverProps) {
  return (
    <div
      className={
        embedded
          ? 'text-slate-200'
          : 'nebula-glass hud-fade w-72 rounded-2xl p-4 text-slate-200 sm:w-80'
      }
      role={embedded ? undefined : 'dialog'}
      aria-label="Universe display settings"
    >
      <div className="flex items-center justify-between border-b border-slate-400/10 pb-3">
        <div>
          <h2 className="font-display text-xs font-medium tracking-[0.18em] text-slate-100 uppercase">
            Observatory Controls
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Phase 10 · Production Calibration
          </p>
        </div>
        {!embedded && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mt-3.5 space-y-4">
        {/* Motion toggle (accessible pause mechanism) */}
        <div className="flex items-center justify-between">
          <div>
            <span className="block text-xs font-medium text-slate-200">
              Cosmic Drift
            </span>
            <span className="block text-[11px] text-slate-400">
              Galactic &amp; orbital motion
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ motionEnabled: !settings.motionEnabled })
            }
            className="flex items-center gap-1.5 rounded-lg border border-slate-400/20 bg-slate-900/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-slate-300/35 hover:bg-slate-800/80 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            {settings.motionEnabled ? (
              <>
                <Pause className="h-3.5 w-3.5 text-sky-300" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-sky-300" />
                <span>Resume</span>
              </>
            )}
          </button>
        </div>

        {/* Particle Density / Laptop Performance Preset */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-200">
              Starfield Density
            </span>
            <span className="font-mono text-[10px] text-slate-400 uppercase">
              {settings.quality}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-950/60 p-1 ring-1 ring-slate-400/10">
            {QUALITY_OPTIONS.map((opt) => {
              const active = settings.quality === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateSettings({ quality: opt.value })}
                  className={`rounded-lg py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    active
                      ? 'bg-slate-700/60 text-slate-100 shadow-sm ring-1 ring-slate-300/20'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Nebula Cloud Density */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="nebula-intensity-range"
              className="text-xs font-medium text-slate-200"
            >
              Nebula Clouds
            </label>
            <span className="font-mono text-[10px] text-slate-400">
              {Math.round(settings.nebulaIntensity * 100)}%
            </span>
          </div>
          <input
            id="nebula-intensity-range"
            type="range"
            min={0}
            max={1.6}
            step={0.1}
            value={settings.nebulaIntensity}
            onChange={(e) =>
              onUpdateSettings({ nebulaIntensity: parseFloat(e.target.value) })
            }
            className="nebula-range w-full"
          />
        </div>

        {/* Toggle switches for Labels & Orbits */}
        <div className="space-y-2 border-t border-slate-400/10 pt-3">
          <label className="flex cursor-pointer items-center justify-between text-xs text-slate-300">
            <span>Cosmic Filaments &amp; Orbits</span>
            <input
              type="checkbox"
              checked={settings.showOrbits}
              onChange={(e) => onUpdateSettings({ showOrbits: e.target.checked })}
              className="h-3.5 w-3.5 accent-sky-400"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between text-xs text-slate-300">
            <span>Show Galaxy Labels</span>
            <input
              type="checkbox"
              checked={settings.showLabels}
              onChange={(e) => onUpdateSettings({ showLabels: e.target.checked })}
              className="h-3.5 w-3.5 accent-sky-400"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between text-xs text-slate-300">
            <span>Show Neural Pathways</span>
            <input
              type="checkbox"
              checked={settings.showConnections}
              onChange={(e) =>
                onUpdateSettings({ showConnections: e.target.checked })
              }
              className="h-3.5 w-3.5 accent-sky-400"
            />
          </label>
        </div>

        {/* Camera & Sample Data Reset */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              onResetCamera();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-400/20 bg-slate-900/75 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-300/35 hover:bg-slate-800/80 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <RotateCcw className="h-3.5 w-3.5 text-sky-300" />
            <span>Reset Camera Vantage</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onResetSampleNodes();
              onClose();
            }}
            className="w-full rounded-xl border border-slate-400/15 bg-slate-950/50 py-1.5 text-[11px] text-slate-400 transition-colors hover:border-slate-300/25 hover:text-slate-200"
          >
            Restore Default Sample Nodes
          </button>
        </div>
      </div>
    </div>
  );
}
