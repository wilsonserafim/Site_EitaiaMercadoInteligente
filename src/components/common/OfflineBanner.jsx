import React from "react";
import { WifiOff, Wifi, RefreshCw, CloudOff } from "lucide-react";

export default function OfflineBanner({ isOnline, pendingCount, syncing }) {
  if (isOnline && pendingCount === 0 && !syncing) return null;

  if (syncing) {
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-blue-600 text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-xl shadow-blue-500/30 animate-pulse">
        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
        Sincronizando {pendingCount} alteração(ões)...
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-[#1C2235] border border-orange-500/40 text-orange-400 text-xs font-medium px-4 py-2.5 rounded-full shadow-xl">
        <WifiOff className="w-3.5 h-3.5" />
        Modo offline — dados em cache
        {pendingCount > 0 && <span className="ml-1 px-1.5 py-0.5 rounded-full bg-orange-500/20 text-orange-300">{pendingCount} pendente(s)</span>}
      </div>
    );
  }

  return null;
}