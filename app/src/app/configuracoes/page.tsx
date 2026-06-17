"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Building2, Tag, Users, FileText, ArrowRight, Sparkles, Clapperboard, Film, Palette } from "lucide-react";
import { ConfigsTab } from "@/components/settings/configs-tab";
import { CreatorsTab } from "@/components/settings/creators-tab";
import { CategoriasTab } from "@/components/settings/categorias-tab";
import { MarcaTab } from "@/components/settings/marca-tab";
import { ImagemMarcaTab } from "@/components/settings/imagem-marca-tab";
import { SinteseTab } from "@/components/settings/sintese-tab";
import { ScriptsTab } from "@/components/settings/scripts-tab";
import { ProducaoTab } from "@/components/settings/producao-tab";
import { EdicaoTab } from "@/components/settings/edicao-tab";

const TABS = ["marca", "imagemMarca", "categorias", "criadores", "configs", "sintese", "scripts", "producao", "edicao"] as const;
type TabId = (typeof TABS)[number];

function ConfiguracoesContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get("tab");
  const initial: TabId = TABS.includes(tabParam as TabId) ? (tabParam as TabId) : "marca";
  const [tab, setTab] = useState<TabId>(initial);

  useEffect(() => {
    if (tabParam && TABS.includes(tabParam as TabId)) {
      setTab(tabParam as TabId);
    }
  }, [tabParam]);

  const onTabChange = (value: string) => {
    const t = value as TabId;
    setTab(t);
    router.replace(`/configuracoes?tab=${t}`, { scroll: false });
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Configurações</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configura o sistema uma vez — depois usa <strong className="text-foreground">Recolher Vídeos</strong> regularmente.
        </p>
      </div>

      <div className="glass rounded-2xl p-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground/80">Ordem recomendada:</span>
        <span className="inline-flex items-center gap-1">Marca <ArrowRight className="h-3 w-3" /></span>
        <span className="inline-flex items-center gap-1">Categorias <ArrowRight className="h-3 w-3" /></span>
        <span className="inline-flex items-center gap-1">Criadores <ArrowRight className="h-3 w-3" /></span>
        <span>Configs → Recolher → Vídeos / Síntese</span>
      </div>

      <Tabs value={tab} onValueChange={onTabChange}>
        <TabsList className="glass h-auto flex-wrap gap-1 p-1 rounded-xl">
          <TabsTrigger value="marca" className="rounded-lg gap-1.5 text-xs">
            <Building2 className="h-3.5 w-3.5" /> Marca
          </TabsTrigger>
          <TabsTrigger value="imagemMarca" className="rounded-lg gap-1.5 text-xs">
            <Palette className="h-3.5 w-3.5" /> Imagem de Marca
          </TabsTrigger>
          <TabsTrigger value="categorias" className="rounded-lg gap-1.5 text-xs">
            <Tag className="h-3.5 w-3.5" /> Categorias
          </TabsTrigger>
          <TabsTrigger value="criadores" className="rounded-lg gap-1.5 text-xs">
            <Users className="h-3.5 w-3.5" /> Criadores
          </TabsTrigger>
          <TabsTrigger value="configs" className="rounded-lg gap-1.5 text-xs">
            <FileText className="h-3.5 w-3.5" /> Configs
          </TabsTrigger>
          <TabsTrigger value="sintese" className="rounded-lg gap-1.5 text-xs">
            <Sparkles className="h-3.5 w-3.5" /> Síntese
          </TabsTrigger>
          <TabsTrigger value="scripts" className="rounded-lg gap-1.5 text-xs">
            <Clapperboard className="h-3.5 w-3.5" /> Scripts
          </TabsTrigger>
          <TabsTrigger value="producao" className="rounded-lg gap-1.5 text-xs">
            <Clapperboard className="h-3.5 w-3.5" /> Produção
          </TabsTrigger>
          <TabsTrigger value="edicao" className="rounded-lg gap-1.5 text-xs">
            <Film className="h-3.5 w-3.5" /> Edição
          </TabsTrigger>
        </TabsList>
        <TabsContent value="marca" className="mt-6">
          <MarcaTab />
        </TabsContent>
        <TabsContent value="imagemMarca" className="mt-6">
          <ImagemMarcaTab />
        </TabsContent>
        <TabsContent value="categorias" className="mt-6">
          <CategoriasTab />
        </TabsContent>
        <TabsContent value="criadores" className="mt-6">
          <CreatorsTab />
        </TabsContent>
        <TabsContent value="configs" className="mt-6">
          <ConfigsTab />
        </TabsContent>
        <TabsContent value="sintese" className="mt-6">
          <SinteseTab />
        </TabsContent>
        <TabsContent value="scripts" className="mt-6">
          <ScriptsTab />
        </TabsContent>
        <TabsContent value="producao" className="mt-6">
          <ProducaoTab />
        </TabsContent>
        <TabsContent value="edicao" className="mt-6">
          <EdicaoTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function ConfiguracoesPage() {
  return (
    <Suspense>
      <ConfiguracoesContent />
    </Suspense>
  );
}
