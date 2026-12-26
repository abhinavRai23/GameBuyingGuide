"use client";

import { useState } from "react";
import { Check, Cpu, HardDrive, Monitor, Plus, Save, Sparkles, Zap } from "lucide-react";
import { estimatePlayability, formatResolution, GPU_PRESETS } from "@/lib/hardware";
import { GameRecord, ResolutionId, SystemProfile } from "@/lib/types";

interface RigProfilerViewProps {
  profiles: SystemProfile[];
  activeProfile: SystemProfile;
  games: GameRecord[];
  onSelectProfile: (id: string) => Promise<void>;
  onUpsertProfile: (profile: SystemProfile) => Promise<void>;
}

const RESOLUTIONS: ResolutionId[] = [
  "1280x720",
  "1366x768",
  "1600x900",
  "1920x1080",
  "2560x1440",
  "3840x2160",
];

export function RigProfilerView({
  profiles,
  activeProfile,
  games,
  onSelectProfile,
  onUpsertProfile,
}: RigProfilerViewProps) {
  const [editing, setEditing] = useState<SystemProfile>(activeProfile);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const handleLoadProfile = async (p: SystemProfile) => {
    setEditing(p);
    await onSelectProfile(p.id);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpsertProfile(editing);
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateNew = () => {
    const newId = `custom-${Date.now().toString(36)}`;
    setEditing({
      id: newId,
      name: "My Custom PC",
      cpu: "Intel Core i5 / Ryzen 5",
      gpuName: "NVIDIA MX110 / GT 1030 (2GB)",
      gpuScore: 100,
      vramGb: 2,
      ramGb: 16,
      storageType: "SSD",
      resolution: "1366x768",
      notes: "",
    });
  };

  const counts = games.reduce(
    (acc, g) => {
      const est = estimatePlayability(g, editing);
      acc[est.tier] += 1;
      return acc;
    },
    { smooth: 0, playable: 0, tunable: 0, lag: 0 }
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1.05fr_1.4fr]">
        {/* Saved Rig Presets */}
        <section className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">Saved PC Configurations</h2>
              <p className="text-xs text-slate-400">
                Switch rigs to instantly recalculate FPS estimates across all {games.length} games.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCreateNew}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              New Rig
            </button>
          </div>

          <div className="space-y-2.5">
            {profiles.map((p) => {
              const isActive = p.id === activeProfile.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleLoadProfile(p)}
                  className={`w-full rounded-xl border p-3.5 text-left transition ${
                    isActive
                      ? "border-emerald-500/60 bg-emerald-500/10"
                      : "border-slate-800 bg-slate-950/50 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-white text-sm">{p.name}</div>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                        <Check className="h-3 w-3" /> Active
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="h-3 w-3 text-slate-500" /> {p.cpu}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Zap className="h-3 w-3 text-slate-500" /> {p.gpuName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <HardDrive className="h-3 w-3 text-slate-500" /> {p.ramGb}GB RAM · {p.storageType}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Monitor className="h-3 w-3 text-slate-500" /> {formatResolution(p.resolution)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Config Editor & Live Match Preview */}
        <section className="space-y-5 rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
          <div>
            <h2 className="text-base font-semibold text-white">Configure Specs & Preview Compatibility</h2>
            <p className="text-xs text-slate-400">
              Preview updates live before saving. Ideal for checking &ldquo;buy now, play on future upgrade&rdquo; picks!
            </p>
          </div>

          {/* Live Compatibility Bar */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <div className="text-xs text-emerald-300/90">Smooth 50–60+</div>
              <div className="mt-0.5 text-xl font-bold text-white">{counts.smooth}</div>
            </div>
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3">
              <div className="text-xs text-sky-300/90">Playable 40–50</div>
              <div className="mt-0.5 text-xl font-bold text-white">{counts.playable}</div>
            </div>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
              <div className="text-xs text-amber-300/90">Tunable 30–40</div>
              <div className="mt-0.5 text-xl font-bold text-white">{counts.tunable}</div>
            </div>
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
              <div className="text-xs text-rose-300/90">Lag Risk &lt;30</div>
              <div className="mt-0.5 text-xl font-bold text-white">{counts.lag}</div>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-400">Rig / Laptop Name</label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-400">CPU</label>
                <input
                  value={editing.cpu}
                  onChange={(e) => setEditing({ ...editing, cpu: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-400">GPU Tier Preset</label>
                <select
                  value={
                    GPU_PRESETS.find((g) => g.score === editing.gpuScore)?.score ?? ""
                  }
                  onChange={(e) => {
                    const preset = GPU_PRESETS.find(
                      (g) => g.score === Number(e.target.value)
                    );
                    if (preset) {
                      setEditing({
                        ...editing,
                        gpuName: preset.label,
                        gpuScore: preset.score,
                        vramGb: preset.vramGb,
                      });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="">Custom ({editing.gpuScore} score)</option>
                  {GPU_PRESETS.map((g) => (
                    <option key={g.label} value={g.score}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  GPU Power Score (MX110 = 100 · RTX 3060 = 1080 · RTX 4070 = 1850)
                </label>
                <input
                  type="range"
                  min={40}
                  max={3000}
                  step={10}
                  value={editing.gpuScore}
                  onChange={(e) =>
                    setEditing({ ...editing, gpuScore: Number(e.target.value) })
                  }
                  className="mt-2 w-full accent-emerald-500"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                  <span>Integrated (52)</span>
                  <span className="font-semibold text-emerald-300">{editing.gpuScore}</span>
                  <span>RTX 4090 (2900)</span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-400">Target Resolution</label>
                <select
                  value={editing.resolution}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      resolution: e.target.value as ResolutionId,
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  {RESOLUTIONS.map((r) => (
                    <option key={r} value={r}>
                      {formatResolution(r)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">VRAM (GB)</label>
                  <input
                    type="number"
                    min={0.5}
                    max={32}
                    step={0.5}
                    value={editing.vramGb}
                    onChange={(e) =>
                      setEditing({ ...editing, vramGb: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">RAM (GB)</label>
                  <input
                    type="number"
                    min={2}
                    max={128}
                    value={editing.ramGb}
                    onChange={(e) =>
                      setEditing({ ...editing, ramGb: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Storage</label>
                  <select
                    value={editing.storageType}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        storageType: e.target.value as "SSD" | "HDD",
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="SSD">SSD</option>
                    <option value="HDD">HDD</option>
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-400">
                  Optimization / Display Notes
                </label>
                <textarea
                  rows={2}
                  value={editing.notes || ""}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                  placeholder="e.g., Pair 1366×768 with ReShade CAS.fx (0.50–0.60) for crisp visuals at zero FPS cost."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
              <div className="flex items-center gap-2 text-xs text-emerald-200/90">
                <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
                Tip: ReShade <code className="rounded bg-black/30 px-1 py-0.5 font-mono">CAS.fx</code> at{" "}
                <code className="rounded bg-black/30 px-1 py-0.5 font-mono">0.50–0.60</code> sharpens 768p cleanly!
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                {savedMsg ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Saved & Applied
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    {saving ? "Saving..." : "Save & Set Active"}
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
