import React, { useState } from "react";
import { Share2, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CompartilharLista({ lista }) {
  const [copiado, setCopiado] = useState(false);

  const gerarTextoLista = () => {
    const linhas = [
      `🛒 *${lista.nome}*`,
      `💰 Total estimado: R$ ${(lista.total_estimado || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
      "",
      ...lista.itens.map((i) => {
        const marcado = i.marcado ? "✅" : "⬜";
        return `${marcado} ${i.nome_produto} (${i.quantidade_sugerida} ${i.unidade}) — R$ ${(i.ultimo_preco || 0).toFixed(2)}`;
      }),
      "",
      `_Gerado pelo Eita Mercado Inteligente_`,
    ];
    return linhas.join("\n");
  };

  const copiarParaClipboard = async () => {
    await navigator.clipboard.writeText(gerarTextoLista());
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const compartilharWhatsApp = () => {
    const texto = encodeURIComponent(gerarTextoLista());
    window.open(`https://wa.me/?text=${texto}`, "_blank");
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        onClick={copiarParaClipboard}
        variant="outline"
        size="sm"
        className="border-[#1E2538] text-slate-400 hover:text-white rounded-xl text-xs"
      >
        {copiado ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
        {copiado ? "Copiado!" : "Copiar"}
      </Button>
      <Button
        onClick={compartilharWhatsApp}
        variant="outline"
        size="sm"
        className="border-green-500/20 text-green-400 hover:bg-green-500/10 rounded-xl text-xs"
      >
        <Share2 className="w-3.5 h-3.5 mr-1" />
        WhatsApp
      </Button>
    </div>
  );
}