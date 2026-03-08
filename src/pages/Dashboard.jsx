import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { DollarSign, Receipt, ShoppingBag, TrendingUp, FileDown } from "lucide-react";
import { format, subMonths, startOfMonth, endOfMonth, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import PageHeader from "../components/common/PageHeader";
import StatCard from "../components/dashboard/StatCard";
import GastosChart from "../components/dashboard/GastosChart";
import SupermercadoChart from "../components/dashboard/SupermercadoChart";
import TopProdutos from "../components/dashboard/TopProdutos";
import MetasConquistas from "../components/dashboard/MetasConquistas";
import StreakEconomia from "../components/dashboard/StreakEconomia";
import RelatorioMensal from "../components/dashboard/RelatorioMensal";
import NotificacoesProativas from "../components/common/NotificacoesProativas";
import OfflineBanner from "../components/common/OfflineBanner";
import { useOfflineSync } from "../components/common/useOfflineSync";
import EmptyState from "../components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { isOnline, pendingCount, syncing } = useOfflineSync({});

  const { data: notas = [], isLoading: loadingNotas } = useQuery({
    queryKey: ["notas"],
    queryFn: () => base44.entities.NotaFiscal.list("-data_compra"),
  });

  const { data: produtos = [], isLoading: loadingProdutos } = useQuery({
    queryKey: ["produtos"],
    queryFn: () => base44.entities.Produto.list("-data_compra"),
  });

  const isLoading = loadingNotas || loadingProdutos;

  const stats = useMemo(() => {
    const now = new Date();
    const mesAtual = startOfMonth(now);
    const mesAnterior = startOfMonth(subMonths(now, 1));

    const notasMesAtual = notas.filter((n) => {
      if (!n.data_compra) return false;
      const d = parseISO(n.data_compra);
      return d >= mesAtual;
    });

    const notasMesAnterior = notas.filter((n) => {
      if (!n.data_compra) return false;
      const d = parseISO(n.data_compra);
      return d >= mesAnterior && d < mesAtual;
    });

    const totalMesAtual = notasMesAtual.reduce((s, n) => s + (n.valor_total || 0), 0);
    const totalMesAnterior = notasMesAnterior.reduce((s, n) => s + (n.valor_total || 0), 0);

    const variacao = totalMesAnterior > 0
      ? ((totalMesAtual - totalMesAnterior) / totalMesAnterior * 100).toFixed(1)
      : null;

    // Gastos por mês (últimos 6 meses)
    const gastosPorMes = [];
    for (let i = 5; i >= 0; i--) {
      const m = subMonths(now, i);
      const inicio = startOfMonth(m);
      const fim = endOfMonth(m);
      const total = notas
        .filter((n) => n.data_compra && parseISO(n.data_compra) >= inicio && parseISO(n.data_compra) <= fim)
        .reduce((s, n) => s + (n.valor_total || 0), 0);
      gastosPorMes.push({
        mes: format(m, "MMM", { locale: ptBR }),
        total: Math.round(total * 100) / 100,
      });
    }

    // Gastos por supermercado
    const porSuper = {};
    notas.forEach((n) => {
      const nome = n.estabelecimento || "Desconhecido";
      porSuper[nome] = (porSuper[nome] || 0) + (n.valor_total || 0);
    });
    const gastosPorSuper = Object.entries(porSuper)
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total);

    // Top produtos
    const prodMap = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key) return;
      if (!prodMap[key]) {
        prodMap[key] = { nome: p.nome_produto, vezes: 0, totalGasto: 0 };
      }
      prodMap[key].vezes++;
      prodMap[key].totalGasto += p.valor_unitario || 0;
    });
    const topProdutos = Object.values(prodMap)
      .map((p) => ({ ...p, precoMedio: p.totalGasto / p.vezes }))
      .sort((a, b) => b.vezes - a.vezes)
      .slice(0, 8);

    return {
      totalMesAtual,
      totalNotas: notas.length,
      totalProdutos: produtos.length,
      variacao,
      gastosPorMes,
      gastosPorSuper,
      topProdutos,
    };
  }, [notas, produtos]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48 bg-[#1C2235]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl bg-[#1C2235]" />
          ))}
        </div>
      </div>
    );
  }

  if (notas.length === 0) {
    return (
      <div>
        <PageHeader title="Dashboard" description="Sua inteligência de compras" />
        <EmptyState
          icon={FileDown}
          title="Nenhuma nota importada"
          description="Importe sua primeira nota fiscal para começar a acompanhar seus gastos e economizar."
          actionLabel="Importar Nota Fiscal"
          actionPage="ImportarNota"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <OfflineBanner isOnline={isOnline} pendingCount={pendingCount} syncing={syncing} />
      <NotificacoesProativas produtos={produtos} notas={notas} />
      <PageHeader title="Dashboard" description="Sua inteligência de compras" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Gasto no Mês"
          value={`R$ ${stats.totalMesAtual.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
          icon={DollarSign}
          color="emerald"
          trend={stats.variacao && parseFloat(stats.variacao) <= 0 ? "down" : "up"}
          trendValue={stats.variacao ? `${stats.variacao}%` : null}
        />
        <StatCard
          title="Notas Importadas"
          value={stats.totalNotas}
          subtitle="total de compras"
          icon={Receipt}
          color="blue"
        />
        <StatCard
          title="Produtos Rastreados"
          value={stats.totalProdutos}
          subtitle="itens no histórico"
          icon={ShoppingBag}
          color="purple"
        />
        <StatCard
          title="Supermercados"
          value={stats.gastosPorSuper.length}
          subtitle="estabelecimentos"
          icon={TrendingUp}
          color="orange"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GastosChart data={stats.gastosPorMes} />
        <SupermercadoChart data={stats.gastosPorSuper} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TopProdutos produtos={stats.topProdutos} />
        <MetasConquistas produtos={produtos} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <StreakEconomia produtos={produtos} notas={notas} />
      </div>

      <RelatorioMensal notas={notas} produtos={produtos} />
    </div>
  );
}