import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Package, AlertTriangle, Plus, RefreshCw, Loader2, Search, X, Layers
} from "lucide-react";
import PageHeader from "../components/common/PageHeader";
import EmptyState from "../components/common/EmptyState";
import DespensaItem from "../components/despensa/DespensaItem";
import { toast } from "sonner";
import { parseISO } from "date-fns";

const CATEGORIAS = ["Todos", "Grãos e Cereais", "Laticínios", "Carnes", "Hortifruti", "Limpeza", "Higiene", "Bebidas", "Outros"];

export default function Despensa() {
  const [search, setSearch] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState("Todos");
  const [apenasAlerta, setApenasAlerta] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const queryClient = useQueryClient();

  const { data: despensa = [], isLoading } = useQuery({
    queryKey: ["despensa"],
    queryFn: () => base44.entities.Despensa.list("nome_produto"),
  });

  const { data: produtos = [] } = useQuery({
    queryKey: ["produtos"],
    queryFn: () => base44.entities.Produto.list("-data_compra"),
  });

  // Sincroniza despensa com base nas notas fiscais (importação inteligente)
  const sincronizarDespensa = async () => {
    setSincronizando(true);

    // Agrupa produtos por nome
    const prodMap = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key) return;
      if (!prodMap[key]) {
        prodMap[key] = {
          nome_produto: p.nome_produto,
          unidade: p.unidade || "UN",
          precos: [],
          datas: [],
          quantidades: [],
        };
      }
      prodMap[key].precos.push(p.valor_unitario || 0);
      prodMap[key].quantidades.push(p.quantidade || 1);
      if (p.data_compra) prodMap[key].datas.push(p.data_compra);
    });

    const existentes = new Set(despensa.map((d) => d.nome_produto?.toLowerCase().trim()));

    // Adiciona apenas produtos que ainda não estão na despensa
    const novos = Object.values(prodMap)
      .filter((p) => !existentes.has(p.nome_produto.toLowerCase().trim()))
      .slice(0, 50)
      .map((p) => {
        const datasOrdenadas = p.datas.sort((a, b) => new Date(b) - new Date(a));
        const ultimaQtd = p.quantidades[p.quantidades.length - 1] || 1;
        return {
          nome_produto: p.nome_produto,
          quantidade_atual: Math.round(ultimaQtd),
          unidade: p.unidade,
          quantidade_minima: 1,
          ultimo_preco: p.precos[p.precos.length - 1] || 0,
          data_ultima_compra: datasOrdenadas[0] || null,
        };
      });

    if (novos.length === 0) {
      toast.info("Despensa já está atualizada com o histórico de compras.");
      setSincronizando(false);
      return;
    }

    await base44.entities.Despensa.bulkCreate(novos);
    queryClient.invalidateQueries({ queryKey: ["despensa"] });
    toast.success(`${novos.length} produto(s) adicionado(s) à despensa!`);
    setSincronizando(false);
  };

  const updateItem = async (id, data) => {
    await base44.entities.Despensa.update(id, data);
    queryClient.invalidateQueries({ queryKey: ["despensa"] });
  };

  const deleteItem = async (id) => {
    await base44.entities.Despensa.delete(id);
    queryClient.invalidateQueries({ queryKey: ["despensa"] });
    toast.success("Item removido da despensa.");
  };

  const alertas = useMemo(
    () => despensa.filter((d) => (d.quantidade_atual ?? 0) <= (d.quantidade_minima ?? 1)),
    [despensa]
  );

  const filtrados = useMemo(() => {
    return despensa
      .filter((d) => {
        if (apenasAlerta && (d.quantidade_atual ?? 0) > (d.quantidade_minima ?? 1)) return false;
        if (categoriaFiltro !== "Todos" && d.categoria !== categoriaFiltro) return false;
        if (search && !d.nome_produto?.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => {
        // Alertas primeiro
        const aAlerta = (a.quantidade_atual ?? 0) <= (a.quantidade_minima ?? 1);
        const bAlerta = (b.quantidade_atual ?? 0) <= (b.quantidade_minima ?? 1);
        if (aAlerta && !bAlerta) return -1;
        if (!aAlerta && bAlerta) return 1;
        return (a.nome_produto || "").localeCompare(b.nome_produto || "");
      });
  }, [despensa, search, categoriaFiltro, apenasAlerta]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Despensa Virtual" description="Estoque atual com base nas suas compras" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-[#161B28] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Despensa Virtual" description="Gerencie seu estoque e receba alertas de reposição">
        <Button
          onClick={sincronizarDespensa}
          disabled={sincronizando || produtos.length === 0}
          className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-2"
        >
          {sincronizando ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Sincronizar com Compras
        </Button>
      </PageHeader>

      {/* Alertas */}
      {alertas.length > 0 && (
        <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-4 mb-6 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-red-300">
              {alertas.length} produto{alertas.length !== 1 ? "s" : ""} abaixo do estoque mínimo
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {alertas.slice(0, 3).map((a) => a.nome_produto).join(", ")}
              {alertas.length > 3 && ` e mais ${alertas.length - 3}...`}
            </p>
          </div>
          <button
            onClick={() => setApenasAlerta(true)}
            className="ml-auto text-xs text-red-400 hover:text-red-300 underline shrink-0"
          >
            Ver todos
          </button>
        </div>
      )}

      {despensa.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Despensa vazia"
          description="Sincronize com suas compras para popular a despensa automaticamente, ou adicione itens manualmente."
          actionLabel={produtos.length > 0 ? null : "Importar Nota"}
          actionPage={produtos.length > 0 ? null : "ImportarNota"}
        />
      ) : (
        <>
          {/* Filtros */}
          <div className="flex flex-wrap gap-3 mb-6">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar produto..."
                className="bg-[#161B28] border-[#1E2538] text-white pl-10 rounded-xl h-9 placeholder:text-slate-600"
              />
              {search && (
                <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              onClick={() => setApenasAlerta(!apenasAlerta)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm border transition-all ${
                apenasAlerta
                  ? "bg-red-500/10 border-red-500/30 text-red-400"
                  : "bg-[#161B28] border-[#1E2538] text-slate-400 hover:text-white"
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
              Alertas ({alertas.length})
            </button>
          </div>

          {/* Stats rápidos */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="bg-[#161B28] border border-[#1E2538] rounded-xl p-3 text-center">
              <p className="text-lg font-bold text-white">{despensa.length}</p>
              <p className="text-xs text-slate-500">Produtos</p>
            </div>
            <div className="bg-red-500/5 border border-red-500/10 rounded-xl p-3 text-center">
              <p className="text-lg font-bold text-red-400">{alertas.length}</p>
              <p className="text-xs text-slate-500">Alertas</p>
            </div>
            <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-3 text-center">
              <p className="text-lg font-bold text-emerald-400">{despensa.length - alertas.length}</p>
              <p className="text-xs text-slate-500">OK</p>
            </div>
          </div>

          {/* Grid de itens */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtrados.map((item) => (
              <DespensaItem
                key={item.id}
                item={item}
                onUpdate={updateItem}
                onDelete={deleteItem}
              />
            ))}
            {filtrados.length === 0 && (
              <div className="col-span-full text-center py-10 text-slate-500 text-sm">
                Nenhum produto encontrado com os filtros aplicados.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}