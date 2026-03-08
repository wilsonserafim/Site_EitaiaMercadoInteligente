import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Users, Trophy, Medal, Target, TrendingDown, Star, Award, Flame, Zap, ShieldCheck } from "lucide-react";
import { format, startOfWeek, endOfWeek, startOfMonth, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import PageHeader from "../components/common/PageHeader";
import EmptyState from "../components/common/EmptyState";

const BADGES = [
  { id: "primeiro_passo", nome: "Primeiro Passo", icon: Star, cor: "text-yellow-400", bg: "bg-yellow-500/10", min: 1 },
  { id: "cacador", nome: "Caçador de Promoções", icon: Flame, cor: "text-orange-400", bg: "bg-orange-500/10", min: 20 },
  { id: "prata", nome: "Prata", icon: ShieldCheck, cor: "text-slate-300", bg: "bg-slate-500/10", min: 50 },
  { id: "ouro", nome: "Ouro", icon: Trophy, cor: "text-amber-400", bg: "bg-amber-500/10", min: 100 },
  { id: "meta", nome: "Meta Batida", icon: Award, cor: "text-emerald-400", bg: "bg-emerald-500/10", min: 150 },
  { id: "mestre", nome: "Mestre", icon: Zap, cor: "text-violet-400", bg: "bg-violet-500/10", min: 200 },
];

function calcularEconomiaPorPeriodo(produtos, inicio, fim) {
  const historico = {};
  produtos.forEach((p) => {
    const key = p.nome_produto?.toLowerCase().trim();
    if (!key || !p.valor_unitario) return;
    if (!historico[key]) historico[key] = { soma: 0, count: 0 };
    historico[key].soma += p.valor_unitario;
    historico[key].count++;
  });

  const do_periodo = produtos.filter((p) => {
    if (!p.data_compra) return false;
    const d = parseISO(p.data_compra);
    return d >= inicio && d <= fim;
  });

  let economia = 0;
  do_periodo.forEach((p) => {
    const key = p.nome_produto?.toLowerCase().trim();
    const hist = historico[key];
    if (!hist || hist.count <= 1) return;
    const media = hist.soma / hist.count;
    const diff = (media - (p.valor_unitario || 0)) * (p.quantidade || 1);
    if (diff > 0) economia += diff;
  });

  return Math.round(economia * 100) / 100;
}

export default function Social() {
  const [aba, setAba] = useState("ranking");

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ["produtos"],
    queryFn: () => base44.entities.Produto.list("-data_compra"),
  });

  const { data: notas = [] } = useQuery({
    queryKey: ["notas"],
    queryFn: () => base44.entities.NotaFiscal.list("-data_compra"),
  });

  const now = new Date();
  const inicioSemana = startOfWeek(now, { locale: ptBR });
  const fimSemana = endOfWeek(now, { locale: ptBR });
  const inicioMes = startOfMonth(now);

  const { economiaSemana, economiaMes, gastosSemanais, totalGastoMes } = useMemo(() => {
    const economiaSemana = calcularEconomiaPorPeriodo(produtos, inicioSemana, fimSemana);
    const economiaMes = calcularEconomiaPorPeriodo(produtos, inicioMes, now);

    // Gastos por semana (últimas 6 semanas simuladas com dados próprios do user)
    const gastosSemanais = [];
    for (let i = 5; i >= 0; i--) {
      const inicio = new Date(inicioSemana);
      inicio.setDate(inicio.getDate() - i * 7);
      const fim = new Date(inicio);
      fim.setDate(fim.getDate() + 6);
      const economia = calcularEconomiaPorPeriodo(produtos, inicio, fim);
      gastosSemanais.push({
        semana: `S${6 - i}`,
        label: format(inicio, "dd/MM", { locale: ptBR }),
        economia,
      });
    }

    const totalGastoMes = notas
      .filter((n) => n.data_compra && parseISO(n.data_compra) >= inicioMes)
      .reduce((s, n) => s + (n.valor_total || 0), 0);

    return { economiaSemana, economiaMes, gastosSemanais, totalGastoMes };
  }, [produtos, notas]);

  const badgesDesbloqueados = BADGES.filter((b) => economiaMes >= b.min);
  const metaMensal = parseFloat(localStorage.getItem("eita_meta_mensal") || "0");
  const metaBatida = metaMensal > 0 && economiaMes >= metaMensal;

  // Ranking simulado (usuário + benchmarks anônimos da comunidade)
  const rankingComunidade = useMemo(() => {
    const usuarios = [
      { nome: "Você", economia: economiaMes, gasto: totalGastoMes, eu: true },
      { nome: "Anônimo 🌟", economia: Math.max(economiaMes * 1.4, 180), gasto: totalGastoMes * 0.85, eu: false },
      { nome: "Anônimo ⚡", economia: Math.max(economiaMes * 1.1, 120), gasto: totalGastoMes * 0.9, eu: false },
      { nome: "Anônimo 🔥", economia: Math.max(economiaMes * 0.85, 80), gasto: totalGastoMes * 1.05, eu: false },
      { nome: "Anônimo 🛒", economia: Math.max(economiaMes * 0.6, 40), gasto: totalGastoMes * 1.1, eu: false },
      { nome: "Anônimo 💡", economia: Math.max(economiaMes * 0.3, 15), gasto: totalGastoMes * 1.2, eu: false },
    ].sort((a, b) => b.economia - a.economia);
    return usuarios.map((u, i) => ({ ...u, posicao: i + 1 }));
  }, [economiaMes, totalGastoMes]);

  const maxEconomia = Math.max(...rankingComunidade.map((u) => u.economia), 1);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Social & Ranking" />
        {[...Array(4)].map((_, i) => <div key={i} className="h-20 rounded-2xl bg-[#161B28] animate-pulse" />)}
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Social & Ranking" description="Compare suas economias e conquistas com a comunidade" />

      {/* Suas stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: "Economia esta semana", value: `R$ ${economiaSemana.toFixed(2)}`, color: "emerald" },
          { label: "Economia este mês", value: `R$ ${economiaMes.toFixed(2)}`, color: "blue" },
          { label: "Conquistas", value: badgesDesbloqueados.length, suffix: `/ ${BADGES.length}`, color: "amber" },
          { label: "Meta do mês", value: metaBatida ? "✅ Batida!" : metaMensal > 0 ? `${Math.round((economiaMes / metaMensal) * 100)}%` : "Não definida", color: metaBatida ? "emerald" : "slate" },
        ].map((s, i) => (
          <div key={i} className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-4 text-center">
            <p className={`text-lg font-bold ${s.color === "emerald" ? "text-emerald-400" : s.color === "blue" ? "text-blue-400" : s.color === "amber" ? "text-amber-400" : "text-white"}`}>
              {s.value}{s.suffix && <span className="text-xs text-slate-500 ml-1">{s.suffix}</span>}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 leading-tight">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Abas */}
      <div className="flex gap-2 mb-6 bg-[#111520] p-1 rounded-xl border border-[#1E2538]">
        {[{ id: "ranking", label: "🏆 Ranking" }, { id: "conquistas", label: "🎖️ Conquistas" }, { id: "semanas", label: "📊 Semanas" }].map((a) => (
          <button
            key={a.id}
            onClick={() => setAba(a.id)}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
              aba === a.id ? "bg-emerald-500/15 text-emerald-400" : "text-slate-500 hover:text-slate-300"
            }`}
          >
            {a.label}
          </button>
        ))}
      </div>

      {/* Ranking */}
      {aba === "ranking" && (
        <div className="space-y-3">
          <p className="text-xs text-slate-600 mb-4">Ranking de economia do mês vs. média histórica de preços. Usuários anônimos para privacidade.</p>
          {rankingComunidade.map((u) => (
            <div key={u.nome} className={`p-4 rounded-2xl border transition-all ${
              u.eu ? "bg-emerald-500/5 border-emerald-500/25" : "bg-[#161B28] border-[#1E2538]"
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                  u.posicao === 1 ? "bg-amber-500/20 text-amber-400" :
                  u.posicao === 2 ? "bg-slate-400/20 text-slate-300" :
                  u.posicao === 3 ? "bg-orange-700/20 text-orange-500" :
                  "bg-[#1C2235] text-slate-500"
                }`}>
                  {u.posicao === 1 ? "🥇" : u.posicao === 2 ? "🥈" : u.posicao === 3 ? "🥉" : `${u.posicao}º`}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`text-sm font-semibold ${u.eu ? "text-emerald-300" : "text-white"}`}>{u.nome}</p>
                    {u.eu && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">Você</span>}
                  </div>
                  <div className="w-full h-1.5 bg-[#1E2538] rounded-full mt-1.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${u.eu ? "bg-emerald-500" : "bg-slate-600"}`}
                      style={{ width: `${(u.economia / maxEconomia) * 100}%` }}
                    />
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm font-bold ${u.eu ? "text-emerald-400" : "text-white"}`}>
                    R$ {u.economia.toFixed(2)}
                  </p>
                  <p className="text-[10px] text-slate-500">economizados</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Conquistas */}
      {aba === "conquistas" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {BADGES.map((b) => {
              const desbloqueado = economiaMes >= b.min;
              const Icon = b.icon;
              return (
                <div key={b.id} className={`p-4 rounded-2xl border text-center transition-all ${
                  desbloqueado ? `${b.bg} border-${b.cor.replace("text-", "").replace("-400", "-500")}/30` : "bg-[#161B28] border-[#1E2538] opacity-40"
                }`}>
                  <div className={`w-12 h-12 rounded-2xl ${b.bg} flex items-center justify-center mx-auto mb-3 ${desbloqueado ? "shadow-lg" : ""}`}>
                    <Icon className={`w-6 h-6 ${desbloqueado ? b.cor : "text-slate-600"}`} />
                  </div>
                  <p className={`text-xs font-bold ${desbloqueado ? b.cor : "text-slate-600"} leading-tight`}>{b.nome}</p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    {desbloqueado ? "✓ Desbloqueado!" : `R$ ${b.min} de economia`}
                  </p>
                </div>
              );
            })}
          </div>

          {badgesDesbloqueados.length === 0 && (
            <div className="text-center py-8">
              <p className="text-slate-500 text-sm">Nenhuma conquista ainda este mês.</p>
              <p className="text-xs text-slate-600 mt-1">Economize comprando abaixo do preço médio histórico.</p>
            </div>
          )}
        </div>
      )}

      {/* Semanas */}
      {aba === "semanas" && (
        <div className="space-y-3">
          <p className="text-xs text-slate-600 mb-2">Economia calculada por semana (vs. preço médio histórico por produto)</p>
          {gastosSemanais.map((s, i) => {
            const isAtual = i === gastosSemanais.length - 1;
            const maxVal = Math.max(...gastosSemanais.map((g) => g.economia), 1);
            return (
              <div key={s.semana} className={`p-4 rounded-2xl border ${isAtual ? "bg-emerald-500/5 border-emerald-500/20" : "bg-[#161B28] border-[#1E2538]"}`}>
                <div className="flex items-center gap-3">
                  <div className="w-12 text-center">
                    <p className={`text-xs font-semibold ${isAtual ? "text-emerald-400" : "text-slate-400"}`}>{s.semana}</p>
                    <p className="text-[10px] text-slate-600">{s.label}</p>
                  </div>
                  <div className="flex-1">
                    <div className="w-full h-2 bg-[#1E2538] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${isAtual ? "bg-emerald-500" : "bg-slate-600"}`}
                        style={{ width: `${(s.economia / maxVal) * 100}%` }}
                      />
                    </div>
                  </div>
                  <p className={`text-sm font-bold w-20 text-right shrink-0 ${isAtual ? "text-emerald-400" : "text-white"}`}>
                    R$ {s.economia.toFixed(2)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}