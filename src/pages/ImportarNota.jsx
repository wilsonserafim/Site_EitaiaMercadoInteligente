import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  FileDown,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Link as LinkIcon,
  Sparkles,
  Receipt
} from "lucide-react";
import PageHeader from "../components/common/PageHeader";
import { toast } from "sonner";

export default function ImportarNota() {
  const [link, setLink] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null); // null | "success" | "error"
  const [errorMsg, setErrorMsg] = useState("");
  const [importedNota, setImportedNota] = useState(null);
  const queryClient = useQueryClient();

  const handleImport = async () => {
    if (!link.trim()) {
      toast.error("Cole o link da nota fiscal");
      return;
    }

    setLoading(true);
    setStatus(null);
    setErrorMsg("");

    // Check if nota already exists
    const existingNotas = await base44.entities.NotaFiscal.filter({ link_nfce: link.trim() });
    if (existingNotas.length > 0) {
      setLoading(false);
      setStatus("error");
      setErrorMsg("Esta nota fiscal já foi importada anteriormente.");
      return;
    }

    // Fetch the NFC-e page content
    let pageContent = "";
    try {
      const response = await fetch(link.trim());
      pageContent = await response.text();
    } catch {
      // If direct fetch fails, we'll use InvokeLLM with internet context
    }

    // Use LLM to extract data
    const extractionResult = await base44.integrations.Core.InvokeLLM({
      prompt: `Você é um extrator de dados de Nota Fiscal Eletrônica do Consumidor (NFC-e) brasileira.

${pageContent ? `Aqui está o conteúdo HTML da página da nota fiscal:\n\n${pageContent.substring(0, 15000)}` : `Acesse este link de NFC-e e extraia os dados: ${link.trim()}`}

Extraia TODOS os dados possíveis da nota fiscal e retorne no formato JSON especificado. 
Se algum campo não estiver disponível, retorne null para esse campo.
Para os produtos, extraia TODOS os itens listados na nota.
Valores numéricos devem ser números (não strings).
Datas no formato YYYY-MM-DD.`,
      add_context_from_internet: !pageContent,
      response_json_schema: {
        type: "object",
        properties: {
          nota: {
            type: "object",
            properties: {
              numero_nota: { type: "string" },
              serie: { type: "string" },
              chave_acesso: { type: "string" },
              data_compra: { type: "string" },
              hora_compra: { type: "string" },
              valor_total: { type: "number" },
              forma_pagamento: { type: "string" },
              cpf_consumidor: { type: "string" },
              estabelecimento: { type: "string" },
              cnpj: { type: "string" },
              endereco: { type: "string" },
              cidade: { type: "string" },
              estado: { type: "string" }
            }
          },
          produtos: {
            type: "array",
            items: {
              type: "object",
              properties: {
                nome_produto: { type: "string" },
                marca: { type: "string" },
                codigo_ean: { type: "string" },
                codigo_interno: { type: "string" },
                ncm: { type: "string" },
                cfop: { type: "string" },
                quantidade: { type: "number" },
                unidade: { type: "string" },
                valor_unitario: { type: "number" },
                valor_total: { type: "number" },
                desconto: { type: "number" },
                acrescimo: { type: "number" },
                imposto_icms: { type: "number" },
                imposto_pis: { type: "number" },
                imposto_cofins: { type: "number" }
              }
            }
          },
          success: { type: "boolean" },
          error_message: { type: "string" }
        }
      }
    });

    if (!extractionResult?.success || !extractionResult?.nota) {
      setLoading(false);
      setStatus("error");
      setErrorMsg(extractionResult?.error_message || "Não foi possível extrair os dados da nota fiscal. Verifique se o link é válido.");
      return;
    }

    const { nota: notaData, produtos: produtosData } = extractionResult;

    // Save nota
    const savedNota = await base44.entities.NotaFiscal.create({
      ...notaData,
      link_nfce: link.trim(),
      status: "importada"
    });

    // Save produtos
    if (produtosData?.length > 0) {
      const produtosToSave = produtosData.map((p) => ({
        ...p,
        nota_id: savedNota.id,
        estabelecimento: notaData.estabelecimento,
        data_compra: notaData.data_compra,
      }));
      await base44.entities.Produto.bulkCreate(produtosToSave);
    }

    setImportedNota({ ...notaData, produtos_count: produtosData?.length || 0 });
    setStatus("success");
    setLoading(false);
    setLink("");

    queryClient.invalidateQueries({ queryKey: ["notas"] });
    queryClient.invalidateQueries({ queryKey: ["produtos"] });

    toast.success("Nota fiscal importada com sucesso!");
  };

  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader
        title="Importar Nota Fiscal"
        description="Cole o link do QR Code da NFC-e para extrair todos os dados automaticamente"
      />

      {/* Import Card */}
      <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6 md:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
            <LinkIcon className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Link da NFC-e</h3>
            <p className="text-xs text-slate-500">Cole o link do QR Code ou da consulta da nota</p>
          </div>
        </div>

        <div className="space-y-4">
          <Input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://nfce.sefaz...."
            className="bg-[#0A0D14] border-[#1E2538] text-white placeholder:text-slate-600 h-12 rounded-xl focus:border-emerald-500 focus:ring-emerald-500/20"
            disabled={loading}
          />

          <Button
            onClick={handleImport}
            disabled={loading || !link.trim()}
            className="w-full h-12 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl font-medium transition-all duration-300 shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/30"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processando nota fiscal...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Importar Nota
              </>
            )}
          </Button>
        </div>

        {/* Status Messages */}
        {status === "success" && importedNota && (
          <div className="mt-6 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span className="text-sm font-semibold text-emerald-400">Nota importada com sucesso!</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500">Estabelecimento</span>
                <p className="text-white font-medium truncate">{importedNota.estabelecimento || "—"}</p>
              </div>
              <div>
                <span className="text-slate-500">Valor Total</span>
                <p className="text-white font-medium">
                  R$ {(importedNota.valor_total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Data</span>
                <p className="text-white font-medium">{importedNota.data_compra || "—"}</p>
              </div>
              <div>
                <span className="text-slate-500">Produtos</span>
                <p className="text-white font-medium">{importedNota.produtos_count} itens</p>
              </div>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="mt-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-400" />
              <span className="text-sm font-medium text-red-400">{errorMsg}</span>
            </div>
          </div>
        )}
      </div>

      {/* Tips */}
      <div className="mt-6 bg-[#161B28] border border-[#1E2538] rounded-2xl p-6">
        <h4 className="text-sm font-semibold text-slate-300 mb-4">💡 Dicas</h4>
        <ul className="space-y-2 text-sm text-slate-500">
          <li className="flex items-start gap-2">
            <span className="text-emerald-400 mt-0.5">•</span>
            Escaneie o QR Code da nota fiscal com a câmera do celular para obter o link
          </li>
          <li className="flex items-start gap-2">
            <span className="text-emerald-400 mt-0.5">•</span>
            O link geralmente começa com "http://nfce.sefaz..." ou similar
          </li>
          <li className="flex items-start gap-2">
            <span className="text-emerald-400 mt-0.5">•</span>
            Todos os produtos e valores serão extraídos automaticamente
          </li>
          <li className="flex items-start gap-2">
            <span className="text-emerald-400 mt-0.5">•</span>
            Você pode editar os dados manualmente após a importação
          </li>
        </ul>
      </div>
    </div>
  );
}