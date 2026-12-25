"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Database,
  Download,
  RotateCcw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { parseImportedOverlay, PersonalOverlay } from "@/lib/local-state";
import { ModalDialog } from "./ModalDialog";

interface DataBackupModalProps {
  open: boolean;
  onClose: () => void;
  overlay: PersonalOverlay;
  onImport: (overlay: PersonalOverlay) => void;
  onReset: () => void;
}

export function DataBackupModal({
  open,
  onClose,
  overlay,
  onImport,
  onReset,
}: DataBackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const overrideCount = Object.keys(overlay.gameOverrides).length;
  const customGamesCount = overlay.customGames.length;
  const removedCount = overlay.removedGameIds.length;
  const customProfilesCount = overlay.customProfiles?.length || 0;
  const totalChanges = overrideCount + customGamesCount + removedCount + customProfilesCount;

  const handleDownload = () => {
    const payload = {
      ...overlay,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const dateTag = new Date().toISOString().slice(0, 10);
    a.download = `gamebuyguide-my-data-${dateTag}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setMessage({
      type: "ok",
      text: "Downloaded your personal JSON backup! Keep it safe or import on another device.",
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedOverlay(text);
      onImport(imported);
      setMessage({
        type: "ok",
        text: `Imported backup (${Object.keys(imported.gameOverrides).length} game edits, ${imported.customGames.length} custom games).`,
      });
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "Could not read backup JSON.",
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        setMessage(null);
        setConfirmReset(false);
        onClose();
      }}
      titleId="my-data-modal-title"
      title="My Personal Data & Backup"
      subtitle="Browser-private storage — your edits never overwrite anyone else's library or the shared catalog."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {/* Privacy / Architecture explanation */}
        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-100">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <div className="leading-relaxed">
            Your <strong>Wishlist, Owned, Playing, Completed, Notes, Ratings, Custom Games, Epic ₹ prices,</strong> and <strong>PC Rigs</strong> are stored privately in this browser&apos;s <code className="rounded bg-black/30 px-1 py-0.5 font-mono">localStorage</code>. Export a JSON file anytime to move your data to another laptop or keep a backup!
          </div>
        </div>

        {/* Summary Counts */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-center">
            <div className="text-[11px] text-slate-400">Edited Games</div>
            <div className="mt-0.5 text-lg font-bold text-white">{overrideCount}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-center">
            <div className="text-[11px] text-slate-400">Custom Added</div>
            <div className="mt-0.5 text-lg font-bold text-white">{customGamesCount}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-center">
            <div className="text-[11px] text-slate-400">Hidden / Removed</div>
            <div className="mt-0.5 text-lg font-bold text-white">{removedCount}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-center">
            <div className="text-[11px] text-slate-400">Custom Rigs</div>
            <div className="mt-0.5 text-lg font-bold text-white">{customProfilesCount}</div>
          </div>
        </div>

        {message && (
          <div
            className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
              message.type === "ok"
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/35 bg-rose-500/10 text-rose-200"
            }`}
          >
            {message.type === "ok" ? (
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Export / Import Actions */}
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleDownload}
            className="flex flex-col items-start gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 p-4 text-left transition hover:bg-sky-500/20"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-sky-200">
              <Download className="h-4 w-4" />
              Download JSON Backup
            </div>
            <span className="text-[11px] text-slate-300">
              Save your personal library, notes, Epic ₹ prices &amp; rigs as a portable <code className="font-mono">.json</code> file.
            </span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-start gap-1.5 rounded-xl border border-violet-500/35 bg-violet-500/10 p-4 text-left transition hover:bg-violet-500/20"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-violet-200">
              <Upload className="h-4 w-4" />
              Import JSON Backup
            </div>
            <span className="text-[11px] text-slate-300">
              Restore a previous backup or a full <code className="font-mono">db.json</code> snapshot onto this browser.
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Reset Local Overrides */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
          <div className="flex items-center gap-2 text-slate-400">
            <Database className="h-4 w-4 text-slate-500" />
            <span>
              {totalChanges > 0
                ? `${totalChanges} local change${totalChanges === 1 ? "" : "s"} saved in this browser`
                : "Using clean shared catalog defaults"}
            </span>
          </div>

          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setConfirmReset(false);
                  setMessage({
                    type: "ok",
                    text: "Cleared local overrides — restored shared catalog defaults.",
                  });
                }}
                className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={totalChanges === 0}
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset My Browser Data
            </button>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
