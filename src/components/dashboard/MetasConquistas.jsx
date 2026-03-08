import React, { useState, useMemo } from "react";
import { Target, Pencil, Check, X, Trophy, Star, Zap, ShieldCheck, Flame, Award } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

// --- Selos disponíveis ---
const SELOS = [
  {
    id: "primeira_economia",
    nome: "Primeiro Passo",
    descricao: "Economizou pela primeira vez comprando abaixo do preço médio",
    icon: Star,
    cor: "text-yellow-400",
    bg: "bg-yellow-500/10",
    borda: "border-yellow-500/30",
    condicao: (economia) => economia > 0,
  },
  {
    id: "cacador_promocoes",
    nome: "Caçador de Promoções",
    descricao: "Economizou R$ 20 ou mais comprando abaixo do preço médio",
    icon: Flame,
    cor: "text-orange-400",
    bg: "bg-orange-500/10",
    borda: "border-orange-500/30",
    condicao: (economia) => economia >= 20,
  },
  {
    id: "economizador_prata",
    nome: "Economizador de Prata",
    descricao: "Economizou R$ 50 ou mais no mês atual",
    icon: ShieldCheck,
    cor: "text-slate-300",
    bg: "bg-slate-500/10",
    borda: "border-slate-400/30",
    condicao: (economia) => economia >= 50,
  },
  {
    id: "economizador_ouro",
    nome: "Economizador de Ouro",
    descricao: "Economizou R$ 100 ou mais comprando nos melhores preços",
    icon: Trophy,
    cor: "text-amber-400",
    bg: "bg-amber-500/10",
    borda: "border-amber-500/30",
    condicao: (economia) => economia >= 100,
  },
  {
    id: "meta_batida",
    nome: "Meta Batida!",
    descricao: "Atingiu 100% da meta de economia mensal definida",
    icon: Award,
    cor: "text-emerald-400",
    bg: "bg-emerald-500/10",
    borda: "border-emerald-500/30",
    condicao: (economia, meta) => meta > 0 && economia >= meta,
  },
  {
    id: "mestre_economia",
    nome: "Mestre da Economia",
    descricao: "Economizou R$ 200 ou mais — você é imbatível!",
    icon: Zap,
    cor: "text-violet-400",
    bg: "bg-violet-500/10",
    borda: "border-violet-500/30",
    condicao: (economia) => economia >= 200,
  },
];

export default function MetasConquistas({ produtos }) {
  const [editandoMeta, setEditandoMeta] = useState(false);
  const [metaInput, setMetaInput] = useState("");
  const [metaMensal, setMetaMensal] = useState(() => {
    const saved = localStorage.getItem("eita_meta_mensal");
    return saved ? parseFloat(saved) : 0;
  });

  // Calcula economia: para cada produto comprado no mês atual,
  // compara com o preço médio histórico do mesmo produto
  const { economiaMes, totalGastoMes, detalhes } = useMemo(() => {
    const now = new Date();
    const inicioMes = new Date(now.getFullYear(), now.getMonth(), 1);

    // Preço médio histórico por produto (todos os meses)
    const precoMedioHistorico = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key || !p.valor_unitario) return;
      if (!precoMedioHistorico[key]) precoMedioHistorico[key] = { soma: 0, count: 0, nome: p.nome_produto };
      precoMedioHistorico[key].soma += p.valor_unitario;
      precoMedioHistorico[key].count++;
    });

    // Compras do mês atual
    const comprasMes = produtos.filter((p) => {
      if (!p.data_compra) return false;
      return new Date(p.data_compra) >= inicioMes;
    });

    let economiaMes = 0;
    let totalGastoMes = 0;
    const detalhes = [];

    comprasMes.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      const hist = precoMedioHistorico[key];
      const precoAtual = p.valor_unitario || 0;
      totalGastoMes += (p.valor_total || precoAtual * (p.quantidade || 1));

      if (hist && hist.count > 1) {
        const precoMedio = hist.soma / hist.count;
        const diff = (precoMedio - precoAtual) * (p.quantidade || 1);
        if (diff > 0) {
          economiaMes += diff;
          detalhes.push({
            nome: p.nome_produto,
            economia: diff,
            precoMedio,
            precoPago: precoAtual,
          });
        }
      }
    });

    return {
      economiaMes: Math.round(economiaMes * 100) / 100,
      totalGastoMes: Math.round(totalGastoMes * 100) / 100,
      detalhes: detalhes.sort((a, b) => b.economia - a.economia).slice(0, 5),
    };
  }, [produtos]);

  const progressoMeta = metaMensal > 0 ? Math.min((economiaMes / metaMensal) * 100, 100) : 0;
  const selosDesbloqueados = SELOS.filter((s) => s.condicao(economiaMes, metaMensal));
  const selosBloqueados = SELOS.filter((s) => !s.condicao(economiaMes, metaMensal));

  const salvarMeta = () => {
    const valor = parseFloat(metaInput);
    if (!isNaN(valor) && valor >= 0) {
      setMetaMensal(valor);
      localStorage.setItem("eita_meta_mensal", valor.toString());
    }
    setEditandoMeta(false);
    setMetaInput("");
  };

  const progressoColor =
    progressoMeta >= 100
      ? "from-emerald-500 to-teal-400"
      : progressoMeta >= 60
      ? "from-blue-500 to-cyan-400"
      : progressoMeta >= 30
      ? "from-yellow-500 to-orange-400"
      : "from-slate-500 to-slate-400";

  return (
    <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-yellow-500/20 flex items-center justify-center">
            <Trophy className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Metas & Conquistas</h3>
            <p className="text-xs text-slate-500">Economias reais comparadas ao preço médio histórico</p>
          </div>
        </div>
      </div>

      {/* Meta Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-300">Meta de Economia Mensal</span>
          {!editandoMeta ? (
            <button
              onClick={() => { setEditandoMeta(true); setMetaInput(metaMensal > 0 ? metaMensal.toString() : ""); }}
              className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-emerald-400 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              {metaMensal > 0 ? "Editar meta" : "Definir meta"}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">R$</span>
              <Input
                autoFocus
                type="number"
                value={metaInput}
                onChange={(e) => setMetaInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && salvarMeta()}
                className="w-24 h-7 bg-[#0A0D14] border-[#1E2538] text-white text-xs rounded-lg px-2"
                placeholder="0,00"
              />
              <button onClick={salvarMeta} className="p-1 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30">
                <Check className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => setEditandoMeta(false)} className="p-1 rounded-lg hover:bg-slate-500/20 text-slate-500">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Economia vs Meta */}
        <div className="flex items-end justify-between mb-1">
          <div>
            <p className="text-2xl font-bold text-white">
              R$ {economiaMes.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              <span className="text-sm font-normal text-slate-500 ml-1">economizados</span>
            </p>
            {metaMensal > 0 && (
              <p className="text-xs text-slate-500 mt-0.5">
                Meta: R$ {metaMensal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} •{" "}
                <span className={progressoMeta >= 100 ? "text-emerald-400 font-semibold" : "text-slate-400"}>
                  {progressoMeta.toFixed(0)}% concluído
                </span>
              </p>
            )}
          </div>
          {metaMensal > 0 && progressoMeta >= 100 && (
            <span className="text-xs px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold border border-emerald-500/30 animate-pulse">
              🎉 Meta atingida!
            </span>
          )}
        </div>

        {/* Progress bar */}
        {metaMensal > 0 && (
          <div className="w-full h-3 bg-[#1C2235] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${progressoColor} transition-all duration-700 ease-out relative`}
              style={{ width: `${progressoMeta}%` }}
            >
              {progressoMeta > 10 && (
                <div className="absolute inset-0 bg-white/10 animate-pulse rounded-full" />
              )}
            </div>
          </div>
        )}

        {/* Detalhes de economia */}
        {detalhes.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <p className="text-xs text-slate-500 uppercase tracking-wider">Top economias do mês</p>
            {detalhes.map((d, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="text-slate-400 truncate max-w-[60%]">{d.nome}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-600 line-through">R$ {d.precoMedio.toFixed(2)}</span>
                  <span className="text-emerald-400 font-semibold">-R$ {d.economia.toFixed(2)}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {economiaMes === 0 && produtos.length > 0 && (
          <p className="text-xs text-slate-500 italic">
            Nenhuma economia calculada ainda este mês. Continue importando notas para acompanhar.
          </p>
        )}
      </div>

      {/* Selos desbloqueados */}
      {selosDesbloqueados.length > 0 && (
        <div>
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-3">Conquistas Desbloqueadas</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {selosDesbloqueados.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.id}
                  className={`flex flex-col items-center text-center p-3 rounded-xl border ${s.bg} ${s.borda} relative`}
                >
                  <div className={`w-9 h-9 rounded-full ${s.bg} flex items-center justify-center mb-2 ring-2 ring-offset-2 ring-offset-[#161B28] ${s.borda}`}>
                    <Icon className={`w-5 h-5 ${s.cor}`} />
                  </div>
                  <p className={`text-xs font-bold ${s.cor} leading-tight`}>{s.nome}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">{s.descricao}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Selos bloqueados */}
      {selosBloqueados.length > 0 && (
        <div>
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-3">Próximas Conquistas</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {selosBloqueados.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.id}
                  className="flex flex-col items-center text-center p-3 rounded-xl border border-[#1E2538] bg-[#1C2235]/30 opacity-50"
                >
                  <div className="w-9 h-9 rounded-full bg-slate-700/30 flex items-center justify-center mb-2">
                    <Icon className="w-5 h-5 text-slate-600" />
                  </div>
                  <p className="text-xs font-bold text-slate-500 leading-tight">{s.nome}</p>
                  <p className="text-[10px] text-slate-600 mt-0.5 leading-snug">{s.descricao}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}