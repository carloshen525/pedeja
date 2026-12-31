"use client";

import { Cookie } from "lucide-react";

interface ConsentBannerProps {
  onAccept: () => void;
  onReject: () => void;
}

export function ConsentBanner({ onAccept, onReject }: ConsentBannerProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-[70] p-3 sm:p-4">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 text-zinc-900 shadow-2xl sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Cookie className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold">Sua privacidade</p>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
              Usamos cookies e ferramentas de marketing para entender como você
              utiliza este cardápio e melhorar sua experiência. Você escolhe se
              aceita.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={onReject}
            className="h-10 flex-1 rounded-xl border border-zinc-300 px-4 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 sm:flex-none"
          >
            Recusar
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="h-10 flex-1 rounded-xl bg-[var(--menu-primary)] px-5 text-sm font-bold text-white shadow-sm transition-all hover:brightness-95 active:scale-[0.98] sm:flex-none"
          >
            Aceitar
          </button>
        </div>
      </div>
    </div>
  );
}
