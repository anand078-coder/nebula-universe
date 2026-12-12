import { type FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  CoreStructure,
  GalaxyFormValues,
  GalaxyMorphology,
} from '../../types/universe';
import { GALAXY_PALETTE_PRESETS } from '../../utils/galaxyPositioning';

interface GalaxyCreatorModalProps {
  onCreateGalaxy: (values: GalaxyFormValues) => void;
  onClose: () => void;
}

const MORPHOLOGIES: { value: GalaxyMorphology; label: string }[] = [
  { value: 'grand-spiral', label: 'Grand Spiral' },
  { value: 'barred-spiral', label: 'Barred Spiral' },
  { value: 'starburst', label: 'Starburst' },
  { value: 'lenticular', label: 'Lenticular Disk' },
  { value: 'elliptical-ring', label: 'Elliptical Ring' },
  { value: 'dwarf-spiral', label: 'Dwarf Cluster' },
];

const CORES: { value: CoreStructure; label: string }[] = [
  { value: 'binary-astrolabe', label: 'Binary Astrolabe' },
  { value: 'crystalline-gyro', label: 'Crystalline Gyro' },
  { value: 'twin-protostar', label: 'Twin Protostar' },
  { value: 'accretion-beacon', label: 'Accretion Beacon' },
  { value: 'concentric-halo', label: 'Concentric Halo' },
  { value: 'warm-hearth', label: 'Warm Hearth' },
];

export function GalaxyCreatorModal({
  onCreateGalaxy,
  onClose,
}: GalaxyCreatorModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [morphology, setMorphology] = useState<GalaxyMorphology>('grand-spiral');
  const [coreStructure, setCoreStructure] = useState<CoreStructure>('binary-astrolabe');
  const [palettePresetId, setPalettePresetId] = useState(GALAXY_PALETTE_PRESETS[0].id);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a name for the new galaxy.');
      return;
    }
    onCreateGalaxy({
      name: name.trim(),
      description:
        description.trim() ||
        'Custom knowledge domain orbiting the Nebula supercluster.',
      morphology,
      coreStructure,
      palettePresetId,
    });
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Create new galaxy"
    >
      <div className="nebula-glass flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-400/12 pb-3">
          <div>
            <h2 className="font-display text-sm font-semibold tracking-[0.16em] text-slate-50 uppercase">
              Create Knowledge Galaxy
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Spawn a new celestial sector in the supercluster
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close galaxy creator"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {error && (
            <p className="rounded-lg border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="galaxy-name" className="mb-1 block text-xs font-medium text-slate-200">
              Galaxy Name <span className="text-sky-300">*</span>
            </label>
            <input
              id="galaxy-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., Philosophy, Robotics, Health..."
              className="w-full rounded-xl border border-slate-400/20 bg-slate-950/75 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
            />
          </div>

          <div>
            <label htmlFor="galaxy-desc" className="mb-1 block text-xs font-medium text-slate-200">
              Description
            </label>
            <textarea
              id="galaxy-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What domain of knowledge lives inside this galaxy?"
              className="w-full rounded-xl border border-slate-400/20 bg-slate-950/75 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="galaxy-morph" className="mb-1 block text-xs font-medium text-slate-200">
                Morphology
              </label>
              <select
                id="galaxy-morph"
                value={morphology}
                onChange={(e) => setMorphology(e.target.value as GalaxyMorphology)}
                className="w-full rounded-xl border border-slate-400/20 bg-slate-950/85 px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-400/50"
              >
                {MORPHOLOGIES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="galaxy-core" className="mb-1 block text-xs font-medium text-slate-200">
                Central Structure
              </label>
              <select
                id="galaxy-core"
                value={coreStructure}
                onChange={(e) => setCoreStructure(e.target.value as CoreStructure)}
                className="w-full rounded-xl border border-slate-400/20 bg-slate-950/85 px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-400/50"
              >
                {CORES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-200">
              Spectral Identity
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {GALAXY_PALETTE_PRESETS.map((preset) => {
                const active = palettePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPalettePresetId(preset.id)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] transition-colors ${
                      active
                        ? 'border-sky-400/45 bg-slate-800/80 text-slate-100'
                        : 'border-slate-400/15 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: preset.palette.rim }}
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-400/12 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-400/20 bg-slate-900/70 px-4 py-2 text-xs text-slate-300 hover:text-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl border border-sky-400/40 bg-sky-500/20 px-4 py-2 text-xs font-medium text-sky-100 hover:bg-sky-500/30"
            >
              Create Galaxy
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
