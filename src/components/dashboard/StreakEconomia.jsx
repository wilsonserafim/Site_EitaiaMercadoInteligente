import React, { useMemo } from "react";
import { Flame, Zap, Trophy, Star, Shield, Crown, Lock } from "lucide-react";
import { parseISO, startOfMonth, differenceInCalendarMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";

const STREAK_BADGES = [
  { meses: 1, nome: "Iniciante", descricao: "1 mês economizando", icon: Star, cor: "text-yellow-400", bg: "bg-yellow-500/10", borda: "border-yellow-500/30" },
  { meses: 2, nome: "Consistente", descricao: "2 meses seguidos", icon: Shield, cor: "text-blue-400", bg: "bg-blue-500/10", borda: "border-blue-500/30" },
  { meses: 3, nome: "Disciplinado 🔥", descricao: "3 meses — bônus 50 pts!", icon: Flame, cor: "text-orange-400", bg: "bg-orange-500/10", borda: "border-orange-500/30", bonus: true },
  { meses: 6, nome: "Mestre Frugal", descricao: "6 meses — bônus 150 pts!", icon: Trophy, cor: "text-amber-400", bg: "bg-amber-500/10", borda: "border-amber-500/30", bonus: true },
  { meses: 9, nome: "Lenda da Economia", descricao: "9 meses — bônus 300 pts!", icon: Crown, cor: "text-violet-400", bg: "bg-violet-500/10", borda: "border-violet-500/30", bonus: true },
  { meses: 12, nome: "Guru Supremo ⚡", descricao: "1 ano inteiro! Bônus 500 pts!", icon: Zap, cor: "text-emerald-400", bg: "bg-emerald-500/10", borda: "border-emerald-500/30", bonus: true },
];

function calcularStreak(produtos, notas) {
  const now = new Date();
  // Verifica se houve economia em cada mês (gasto < média histórica do mês anterior)
  const gastosPorMes = {};
  notas.forEach((n) => {
    if (!n.data_compra || !n.valor_total) return;
    const d = parseISO(n.data_compra);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    gastosPorMes[key] = (gastosPorMes[key] || 0) + n.valor_total;
  });

  const mesesOrdenados = Object.entries(gastosPorMes).sort(([a], [b]) => a.localeCompare(b));
  if (mesesOrdenados.length < 2) return { streak: mesesOrdenados.length, pontos: mesesOrdenados.length * 10, historico: mesesOrdenados };

  let streak = 0;
  // Conta meses consecutivos a partir do mais recente onde houve economia (gasto < mês anterior)
  for (let i = mesesOrdenados.length - 1; i >= 1; i--) {
    const gastoAtual = mesesOrdenados[i][1];
    const gastoAnterior = mesesOrdenados[i - 1][1];
    if (gastoAtual <= gastoAnterior) {
      streak++;
    } else {
      break;
    }
  }

  // Pontos base: 10 por mês com dados + bônus de streak
  let pontos = mesesOrdenados.length * 10;
  if (streak >= 3) pontos += 50;
  if (streak >= 6) pontos += 150;
  if (streak >= 9) pontos += 300;
  if (streak >= 12) pontos += 500;

  return { streak, pontos, historico: mesesOrdenados };
}

export default function StreakEconomia({ produtos, notas }) {
  const { streak, pontos, historico } = useMemo(() => calcularStreak(produtos, notas), [produtos, notas]);

  const badgeAtual = [...STREAK_BADGES].reverse().find((b) => streak >= b.meses);
  const proximoBadge = STREAK_BADGES.find((b) => streak < b.meses);
  const mesesParaProximo = proximoBadge ? proximoBadge.meses - streak : 0;

  const flameColor =
    streak >= 9 ? "text-violet-400" :
    streak >= 6 ? "text-amber-400" :
    streak >= 3 ? "text-orange-400" :
    streak >= 1 ? "text-yellow-400" : "text-slate-600";

  return (
    <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${streak >= 3 ? "bg-orange-500/15" : "bg-slate-500/10"}`}>
            <Flame className={`w-5 h-5 ${flameColor} ${streak >= 3 ? "drop-shadow-[0_0_8px_rgba(249,115,22,0.6)]" : ""}`} />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Streak de Economia</h3>
            <p className="text-xs text-slate-500">Meses consecutivos economizando</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-white">{streak}</p>
          <p className="text-[10px] text-slate-500">meses</p>
        </div>
      </div>

      {/* Flame visual */}
      <div className="flex items-center gap-1.5">
        {[...Array(Math.max(streak, 1))].map((_, i) => (
          <div key={i} className={`h-8 rounded-lg flex-1 flex items-center justify-center text-sm ${
            i < streak
              ? streak >= 6 ? "bg-amber-500/20 border border-amber-500/30" :
                streak >= 3 ? "bg-orange-500/20 border border-orange-500/30" :
                "bg-yellow-500/20 border border-yellow-500/30"
              : "bg-[#1C2235] border border-[#1E2538]"
          }`}>
            {i < streak ? "🔥" : ""}
          </div>
        ))}
        {streak === 0 && (
          <div className="h-8 rounded-lg flex-1 bg-[#1C2235] border border-[#1E2538] flex items-center justify-center text-xs text-slate-600">
            Comece agora
          </div>
        )}
      </div>

      {/* Pontos */}
      <div className="flex items-center justify-between p-3 rounded-xl bg-[#1C2235]">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-emerald-400" />
          <span className="text-sm text-slate-300">Pontos acumulados</span>
        </div>
        <span className="text-lg font-bold text-emerald-400">{pontos} pts</span>
      </div>

      {/* Badge atual */}
      {badgeAtual && (() => {
        const Icon = badgeAtual.icon;
        return (
          <div className={`flex items-center gap-3 p-3 rounded-xl border ${badgeAtual.bg} ${badgeAtual.borda}`}>
            <div className={`w-10 h-10 rounded-xl ${badgeAtual.bg} flex items-center justify-center`}>
              <Icon className={`w-5 h-5 ${badgeAtual.cor}`} />
            </div>
            <div>
              <p className={`text-sm font-bold ${badgeAtual.cor}`}>{badgeAtual.nome}</p>
              <p className="text-xs text-slate-500">{badgeAtual.descricao}</p>
            </div>
            {badgeAtual.bonus && (
              <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
                BÔNUS!
              </span>
            )}
          </div>
        );
      })()}

      {/* Próximo badge */}
      {proximoBadge && (() => {
        const Icon = proximoBadge.icon;
        return (
          <div className="flex items-center gap-3 p-3 rounded-xl border border-[#1E2538] bg-[#1C2235]/50 opacity-60">
            <div className="w-10 h-10 rounded-xl bg-slate-700/30 flex items-center justify-center relative">
              <Icon className="w-5 h-5 text-slate-600" />
              <Lock className="w-3 h-3 text-slate-600 absolute -bottom-0.5 -right-0.5" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold text-slate-500">{proximoBadge.nome}</p>
              <div className="w-full h-1 bg-[#1E2538] rounded-full mt-1 overflow-hidden">
                <div
                  className="h-full bg-slate-500 rounded-full"
                  style={{ width: `${(streak / proximoBadge.meses) * 100}%` }}
                />
              </div>
            </div>
            <span className="text-[10px] text-slate-600 shrink-0">{mesesParaProximo} mês(es)</span>
          </div>
        );
      })()}

      {/* Histórico dos últimos meses */}
      {historico.length > 0 && (
        <div>
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Histórico recente</p>
          <div className="space-y-1">
            {historico.slice(-4).reverse().map(([mes, gasto], i) => {
              const [ano, m] = mes.split("-");
              const date = new Date(parseInt(ano), parseInt(m) - 1, 1);
              const label = format(date, "MMM/yy", { locale: ptBR });
              const isEconomia = i < historico.slice(-4).length - 1 &&
                gasto <= historico.slice(-4).reverse()[i + 1]?.[1];
              return (
                <div key={mes} className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 w-16">{label}</span>
                  <div className="flex-1 mx-3 h-1 bg-[#1E2538] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isEconomia ? "bg-emerald-500" : "bg-red-500"}`}
                      style={{ width: `${Math.min((gasto / (Math.max(...historico.map(([, v]) => v)) || 1)) * 100, 100)}%` }}
                    />
                  </div>
                  <span className="text-slate-400 w-20 text-right">R$ {gasto.toFixed(0)}</span>
                  <span className="ml-2">{isEconomia ? "📉" : "📈"}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {streak === 0 && notas.length > 0 && (
        <p className="text-xs text-slate-500 italic text-center">
          Gaste menos que o mês anterior para iniciar sua sequência!
        </p>
      )}
    </div>
  );
}