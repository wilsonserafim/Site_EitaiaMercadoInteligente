import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "../utils";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Receipt,
  ChevronRight,
  Trash2,
  FileDown,
  Store,
  Calendar,
  Search,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import PageHeader from "../components/common/PageHeader";
import EmptyState from "../components/common/EmptyState";
import NotaDetalhe from "../components/notas/NotaDetalhe";
import { toast } from "sonner";

export default function NotasFiscais() {
  const [search, setSearch] = useState("");
  const [selectedNota, setSelectedNota] = useState(null);
  const queryClient = useQueryClient();

  const { data: notas = [], isLoading } = useQuery({
    queryKey: ["notas"],
    queryFn: () => base44.entities.NotaFiscal.list("-data_compra"),
  });

  const filteredNotas = notas.filter((n) => {
    const q = search.toLowerCase();
    return (
      !q ||
      n.estabelecimento?.toLowerCase().includes(q) ||
      n.numero_nota?.toLowerCase().includes(q) ||
      n.cidade?.toLowerCase().includes(q)
    );
  });

  const handleDelete = async (notaId) => {
    if (!confirm("Tem certeza que deseja excluir esta nota e todos os seus produtos?")) return;
    
    const produtos = await base44.entities.Produto.filter({ nota_id: notaId });
    for (const p of produtos) {
      await base44.entities.Produto.delete(p.id);
    }
    await base44.entities.NotaFiscal.delete(notaId);
    queryClient.invalidateQueries({ queryKey: ["notas"] });
    queryClient.invalidateQueries({ queryKey: ["produtos"] });
    setSelectedNota(null);
    toast.success("Nota excluída com sucesso");
  };

  if (selectedNota) {
    return <NotaDetalhe nota={selectedNota} onBack={() => setSelectedNota(null)} onDelete={handleDelete} />;
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48 bg-[#1C2235]" />
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-2xl bg-[#1C2235]" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Notas Fiscais" description={`${notas.length} notas importadas`}>
        <Link to={createPageUrl("ImportarNota")}>
          <Button className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-2">
            <FileDown className="w-4 h-4" />
            Importar Nota
          </Button>
        </Link>
      </PageHeader>

      {notas.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="Nenhuma nota fiscal"
          description="Importe sua primeira nota fiscal para começar a rastrear seus gastos."
          actionLabel="Importar Nota"
          actionPage="ImportarNota"
        />
      ) : (
        <>
          {/* Search */}
          <div className="relative mb-6">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por estabelecimento, número ou cidade..."
              className="bg-[#161B28] border-[#1E2538] text-white pl-11 h-11 rounded-xl placeholder:text-slate-600 focus:border-emerald-500"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-4 top-1/2 -translate-y-1/2">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            )}
          </div>

          {/* Notas List */}
          <div className="space-y-3">
            {filteredNotas.map((nota) => (
              <button
                key={nota.id}
                onClick={() => setSelectedNota(nota)}
                className="w-full text-left bg-[#161B28] border border-[#1E2538] rounded-2xl p-4 md:p-5 hover:bg-[#1C2235] hover:border-emerald-500/20 transition-all duration-200 group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {nota.estabelecimento || "Estabelecimento Desconhecido"}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                      {nota.data_compra && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {format(parseISO(nota.data_compra), "dd/MM/yyyy", { locale: ptBR })}
                        </span>
                      )}
                      {nota.cidade && <span>{nota.cidade}/{nota.estado}</span>}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-emerald-400">
                      R$ {(nota.valor_total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </p>
                    {nota.forma_pagamento && (
                      <p className="text-xs text-slate-500 mt-0.5">{nota.forma_pagamento}</p>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-emerald-400 transition-colors shrink-0" />
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}