import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  BarChart3, Search, TrendingDown, TrendingUp, Package, SlidersHorizontal, X
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import PageHeader from "../components/common/PageHeader";
import EmptyState from "../components/common/EmptyState";
import RankingSupermercados from "../components/comparador/RankingSupermercados";

const COLORS = ["#10B981", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444", "#EC4899"];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1C2235] border border-[#2E3650] rounded-xl px-4 py-3 shadow-xl min-w-[160px]">
      <p className="text-xs text-slate-400 mb-2">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs flex justify-between gap-4" style={{ color: p.color }}>
          <span className="truncate max-w-[100px]">{p.name}</span>
          <span className="font-bold">R$ {p.value?.toFixed(2)}</span>
        </p>
      ))}
    </div>
  );
};

export default function CompararPrecos() {
  const [search, setSearch] = useState("");
  const [selectedProduto, setSelectedProduto] = useState(null);
  const [periodoMeses, setPeriodoMeses] = useState("12");

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ["produtos"],
    queryFn: () => base44.entities.Produto.list("-data_compra"),
  });

  // Produtos únicos com metadados
  const produtosUnicos = useMemo(() => {
    const map = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key) return;
      if (!map[key]) map[key] = { nome: p.nome_produto, count: 0, precos: [], lojas: new Set() };
      map[key].count++;
      if (p.valor_unitario) map[key].precos.push(p.valor_unitario);
      if (p.estabelecimento) map[key].lojas.add(p.estabelecimento);
    });
    return Object.values(map)
      .filter((p) => p.precos.length > 0)
      .map((p) => ({
        ...p,
        menorPreco: Math.min(...p.precos),
        maiorPreco: Math.max(...p.precos),
        lojas: p.lojas.size,
      }))
      .sort((a, b) => b.count - a.count);
  }, [produtos]);

  const filteredProdutos = useMemo(() =>
    produtosUnicos.filter((p) => p.nome.toLowerCase().includes(search.toLowerCase())),
    [produtosUnicos, search]
  );

  // Detalhe do produto selecionado
  const produtoDetail = useMemo(() => {
    if (!selectedProduto) return null;
    const key = selectedProduto.toLowerCase().trim();
    const cutoff = subMonths(new Date(), parseInt(periodoMeses));

    const entries = produtos
      .filter((p) => {
        if (p.nome_produto?.toLowerCase().trim() !== key) return false;
        if (p.data_compra && parseISO(p.data_compra) < cutoff) return false;
        return true;
      })
      .sort((a, b) => new Date(a.data_compra || 0) - new Date(b.data_compra || 0));

    if (!entries.length) return null;

    const storeNames = [...new Set(entries.map((e) => e.estabelecimento || "Desconhecido"))];

    // Multi-line chart data
    const byDate = {};
    entries.forEach((p) => {
      const dateKey = p.data_compra || "?";
      const label = p.data_compra ? format(parseISO(p.data_compra), "dd/MM/yy", { locale: ptBR }) : "?";
      if (!byDate[dateKey]) byDate[dateKey] = { data: label };
      byDate[dateKey][p.estabelecimento || "Desconhecido"] = p.valor_unitario || p.valor_total || 0;
    });
    const multiLineData = Object.values(byDate);

    // Ranking por loja
    const byStore = {};
    entries.forEach((p) => {
      const store = p.estabelecimento || "Desconhecido";
      if (!byStore[store]) byStore[store] = [];
      byStore[store].push(p.valor_unitario || p.valor_total || 0);
    });
    const storeComparison = Object.entries(byStore)
      .map(([store, precos]) => ({
        store,
        media: precos.reduce((a, b) => a + b, 0) / precos.length,
        menor: Math.min(...precos),
        maior: Math.max(...precos),
        compras: precos.length,
      }))
      .sort((a, b) => a.media - b.media);

    const allPrecos = entries.map((p) => p.valor_unitario || p.valor_total || 0).filter(Boolean);
    const menorPreco = Math.min(...allPrecos);
    const maiorPreco = Math.max(...allPrecos);
    const precoMedio = allPrecos.reduce((a, b) => a + b, 0) / allPrecos.length;
    const variacao = menorPreco > 0 ? (((maiorPreco - menorPreco) / menorPreco) * 100).toFixed(1) : 0;

    // Tendência: últimos 3 vs primeiros 3
    const tendencia = allPrecos.length >= 4
      ? (() => {
          const primeiros = allPrecos.slice(0, Math.floor(allPrecos.length / 2));
          const ultimos = allPrecos.slice(Math.floor(allPrecos.length / 2));
          const mediaPrimeiros = primeiros.reduce((a, b) => a + b, 0) / primeiros.length;
          const mediaUltimos = ultimos.reduce((a, b) => a + b, 0) / ultimos.length;
          const diff = ((mediaUltimos - mediaPrimeiros) / mediaPrimeiros) * 100;
          return { diff: diff.toFixed(1), subindo: diff > 1, caindo: diff < -1 };
        })()
      : null;

    return { entries, multiLineData, storeComparison, storeNames, menorPreco, maiorPreco, precoMedio, variacao, tendencia };
  }, [selectedProduto, produtos, periodoMeses]);

  if (produtos.length === 0 && !isLoading) {
    return (
      <div>
        <PageHeader title="Comparar Preços" description="Compare preços entre supermercados" />
        <EmptyState
          icon={BarChart3}
          title="Nenhum produto registrado"
          description="Importe notas fiscais para poder comparar preços entre supermercados."
          actionLabel="Importar Nota"
          actionPage="ImportarNota"
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Comparar Preços" description="Encontre o melhor preço para cada produto com base no seu histórico" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coluna esquerda: busca e lista */}
        <div className="lg:col-span-1 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto..."
              className="bg-[#161B28] border-[#1E2538] text-white pl-10 h-10 rounded-xl placeholder:text-slate-600"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Resumo de busca */}
          <p className="text-xs text-slate-600 px-1">
            {filteredProdutos.length} produto{filteredProdutos.length !== 1 ? "s" : ""} encontrado{filteredProdutos.length !== 1 ? "s" : ""}
          </p>

          <div className="space-y-1.5 max-h-[65vh] overflow-y-auto pr-1">
            {filteredProdutos.map((p) => {
              const isSelected = selectedProduto === p.nome;
              const variacaoPct = p.menorPreco > 0
                ? (((p.maiorPreco - p.menorPreco) / p.menorPreco) * 100).toFixed(0)
                : 0;
              return (
                <button
                  key={p.nome}
                  onClick={() => setSelectedProduto(isSelected ? null : p.nome)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    isSelected ? "bg-emerald-500/10 border-emerald-500/30" : "bg-[#161B28] border-[#1E2538] hover:bg-[#1C2235]"
                  }`}
                >
                  <p className="text-sm text-white font-medium truncate">{p.nome}</p>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-xs text-slate-500">{p.count}x • {p.lojas} loja{p.lojas !== 1 ? "s" : ""}</span>
                    <span className="text-xs text-emerald-400 font-semibold">R$ {p.menorPreco.toFixed(2)}</span>
                  </div>
                  {parseInt(variacaoPct) > 10 && (
                    <div className="mt-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-orange-500/10 text-orange-400 inline-block">
                      ±{variacaoPct}% variação
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Coluna direita: detalhe */}
        <div className="lg:col-span-2">
          {!selectedProduto ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-20">
              <div className="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center mb-4">
                <Package className="w-8 h-8 text-blue-400/50" />
              </div>
              <p className="text-slate-400 font-medium">Selecione um produto para ver a comparação</p>
              <p className="text-xs text-slate-600 mt-1">{produtosUnicos.length} produtos disponíveis</p>
            </div>
          ) : !produtoDetail ? (
            <div className="flex items-center justify-center py-20">
              <p className="text-slate-500 text-sm">Nenhum dado no período selecionado.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Header do produto */}
              <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
                  <div>
                    <h3 className="text-lg font-bold text-white">{selectedProduto}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{produtoDetail.entries.length} registro(s) encontrado(s)</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-slate-500" />
                    <Select value={periodoMeses} onValueChange={setPeriodoMeses}>
                      <SelectTrigger className="w-36 bg-[#0A0D14] border-[#1E2538] text-white rounded-xl text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="3">Últimos 3 meses</SelectItem>
                        <SelectItem value="6">Últimos 6 meses</SelectItem>
                        <SelectItem value="12">Último ano</SelectItem>
                        <SelectItem value="999">Todo o histórico</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3">
                  <div className="col-span-2 sm:col-span-1 text-center p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
                    <p className="text-[10px] text-slate-500 uppercase">Menor</p>
                    <p className="text-base font-bold text-emerald-400 mt-0.5">R$ {produtoDetail.menorPreco.toFixed(2)}</p>
                  </div>
                  <div className="col-span-2 sm:col-span-1 text-center p-3 rounded-xl bg-red-500/5 border border-red-500/10">
                    <p className="text-[10px] text-slate-500 uppercase">Maior</p>
                    <p className="text-base font-bold text-red-400 mt-0.5">R$ {produtoDetail.maiorPreco.toFixed(2)}</p>
                  </div>
                  <div className="col-span-2 sm:col-span-1 text-center p-3 rounded-xl bg-blue-500/5 border border-blue-500/10">
                    <p className="text-[10px] text-slate-500 uppercase">Média</p>
                    <p className="text-base font-bold text-blue-400 mt-0.5">R$ {produtoDetail.precoMedio.toFixed(2)}</p>
                  </div>
                  <div className="col-span-2 sm:col-span-1 text-center p-3 rounded-xl bg-orange-500/5 border border-orange-500/10">
                    <p className="text-[10px] text-slate-500 uppercase">Variação</p>
                    <p className="text-base font-bold text-orange-400 mt-0.5">{produtoDetail.variacao}%</p>
                  </div>
                </div>

                {/* Tendência */}
                {produtoDetail.tendencia && (
                  <div className={`mt-3 flex items-center gap-2 p-3 rounded-xl text-sm ${
                    produtoDetail.tendencia.subindo
                      ? "bg-red-500/5 border border-red-500/10"
                      : produtoDetail.tendencia.caindo
                      ? "bg-emerald-500/5 border border-emerald-500/10"
                      : "bg-slate-500/5 border border-slate-500/10"
                  }`}>
                    {produtoDetail.tendencia.subindo ? (
                      <TrendingUp className="w-4 h-4 text-red-400 shrink-0" />
                    ) : produtoDetail.tendencia.caindo ? (
                      <TrendingDown className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : null}
                    <span className={`text-xs font-medium ${
                      produtoDetail.tendencia.subindo ? "text-red-400" :
                      produtoDetail.tendencia.caindo ? "text-emerald-400" : "text-slate-400"
                    }`}>
                      {produtoDetail.tendencia.subindo
                        ? `Preço subindo +${produtoDetail.tendencia.diff}% nas últimas compras — considere comprar agora.`
                        : produtoDetail.tendencia.caindo
                        ? `Preço caindo ${produtoDetail.tendencia.diff}% — ótima oportunidade de compra!`
                        : "Preço estável no período."}
                    </span>
                  </div>
                )}
              </div>

              {/* Gráfico histórico */}
              <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
                <h4 className="text-sm font-semibold text-slate-300 mb-4">Histórico de Preços por Supermercado</h4>
                <div className="h-56">
                  {produtoDetail.multiLineData?.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={produtoDetail.multiLineData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1E2538" vertical={false} />
                        <XAxis dataKey="data" tick={{ fill: "#64748B", fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis
                          tick={{ fill: "#64748B", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `R$${v.toFixed(0)}`}
                          width={45}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <ReferenceLine y={produtoDetail.precoMedio} stroke="#64748B" strokeDasharray="4 4" label={{ value: "Média", fill: "#64748B", fontSize: 10 }} />
                        {produtoDetail.storeNames.map((store, i) => (
                          <Line
                            key={store}
                            type="monotone"
                            dataKey={store}
                            stroke={COLORS[i % COLORS.length]}
                            strokeWidth={2}
                            dot={{ r: 4, fill: COLORS[i % COLORS.length], strokeWidth: 0 }}
                            activeDot={{ r: 6 }}
                            connectNulls
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                      Dados insuficientes para o gráfico
                    </div>
                  )}
                </div>
              </div>

              {/* Ranking supermercados */}
              <RankingSupermercados storeComparison={produtoDetail.storeComparison} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}