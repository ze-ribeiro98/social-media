import Link from "next/link";
import {
  readBrandProfile,
  readCategories,
  readConfigs,
  readCreators,
  readVideos,
} from "@/lib/csv";
import { Button } from "@/components/ui/button";
import {
  Settings2,
  Play,
  Film,
  Sparkles,
  CheckCircle2,
  Circle,
  ArrowRight,
} from "lucide-react";

const STEPS = [
  {
    n: 1,
    title: "Configurar",
    desc: "Marca, categorias, criadores concorrentes e configs (prompts AI).",
    href: "/configuracoes?tab=marca",
    icon: Settings2,
  },
  {
    n: 2,
    title: "Recolher",
    desc: "Descobre reels virais (por perfil) ou analisa URLs específicas.",
    href: "/recolher",
    icon: Play,
  },
  {
    n: 3,
    title: "Rever",
    desc: "Vê análise Gemini, breakdown visual e conceitos Claude.",
    href: "/videos",
    icon: Film,
  },
  {
    n: 4,
    title: "Sintetizar",
    desc: "Relatório estratégico cross-nicho com Claude.",
    href: "/sintese",
    icon: Sparkles,
  },
];

export default function HomePage() {
  const brand = readBrandProfile();
  const categories = readCategories();
  const creators = readCreators();
  const configs = readConfigs();
  const videos = readVideos();
  const categoriesWithPrompt = categories.filter((c) => c.synthesisPrompt?.trim());

  const checks = [
    {
      ok: !!brand.name?.trim(),
      label: "Marca configurada",
      href: "/configuracoes?tab=marca",
    },
    {
      ok: categories.length > 0,
      label: `${categories.length} categorias`,
      href: "/configuracoes?tab=categorias",
    },
    {
      ok: creators.length > 0,
      label: `${creators.length} criadores`,
      href: "/configuracoes?tab=criadores",
    },
    {
      ok: configs.length > 0,
      label: `${configs.length} configs de pipeline`,
      href: "/configuracoes?tab=configs",
    },
    {
      ok: videos.length > 0,
      label: `${videos.length} vídeos analisados`,
      href: "/videos",
    },
    {
      ok: categoriesWithPrompt.length > 0,
      label: `${categoriesWithPrompt.length} categorias prontas para Síntese`,
      href: "/sintese",
    },
  ];

  const readyToCollect = configs.length > 0 && creators.length > 0;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Como Funciona</h1>
        <p className="mt-2 text-sm text-muted-foreground max-w-2xl leading-relaxed">
          Ferramenta para analisar reels de concorrentes (Instagram/TikTok) com Gemini e gerar
          conceitos adaptados à tua marca com Claude. Descoberta de vídeos via yt-dlp (gratuito).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step) => (
          <Link
            key={step.n}
            href={step.href}
            className="glass rounded-2xl p-5 hover:border-white/[0.12] transition-all group"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/15 border border-purple-500/20 mb-3">
              <step.icon className="h-4 w-4 text-purple-400" />
            </div>
            <p className="text-[10px] font-semibold text-purple-400 uppercase tracking-wider">
              Passo {step.n}
            </p>
            <h2 className="text-sm font-semibold mt-1 group-hover:text-purple-300 transition-colors">
              {step.title}
            </h2>
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{step.desc}</p>
          </Link>
        ))}
      </div>

      <div className="glass rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-semibold">Estado do sistema</h2>
        <ul className="space-y-2">
          {checks.map((c) => (
            <li key={c.label}>
              <Link
                href={c.href}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {c.ok ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground/40 shrink-0" />
                )}
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 text-xs text-muted-foreground space-y-2">
        <p className="font-medium text-foreground/80">O que afeta o quê</p>
        <ul className="space-y-1 list-disc list-inside leading-relaxed">
          <li>
            <strong className="text-foreground/70">Configs</strong> → só o pipeline em Recolher
            (como o Gemini analisa e o Claude gera conceitos)
          </li>
          <li>
            <strong className="text-foreground/70">Marca + Categorias</strong> → Síntese e conceitos
            (contexto da marca + prompts por nicho)
          </li>
          <li>
            <strong className="text-foreground/70">Criadores</strong> → quem é scraped em Recolher
            por Perfil; ligam vídeos às categorias na Síntese
          </li>
        </ul>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button
          asChild
          size="lg"
          className="rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 border-0 gap-2"
        >
          <Link href={readyToCollect ? "/recolher" : "/configuracoes?tab=marca"}>
            <Play className="h-4 w-4" />
            {readyToCollect ? "Recolher Vídeos" : "Começar configuração"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg" className="rounded-xl glass border-white/[0.08]">
          <Link href="/videos">Ver vídeos</Link>
        </Button>
      </div>
    </div>
  );
}
