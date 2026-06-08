"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Pencil, Trash2, Users, Eye, Film, UserCheck, RefreshCw, Loader2, ExternalLink, CheckCircle2, XCircle, Search } from "lucide-react";
import Link from "next/link";
import { CookiesPanel } from "@/components/settings/cookies-panel";
import type { Creator } from "@/lib/types";

type LookupState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "found"; videosFound: number; avgViews: number }
  | { status: "not_found"; error: string };

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return n.toString();
}

export function CreatorsTab() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Creator | null>(null);
  const [form, setForm] = useState({ username: "", category: "", platform: "instagram" as "instagram" | "tiktok" });
  const [lookupState, setLookupState] = useState<LookupState>({ status: "idle" });
  const [filterCategory, setFilterCategory] = useState("all");
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  const loadCreators = () => {
    fetch("/api/creators").then((r) => r.json()).then(setCreators);
  };

  useEffect(() => {
    loadCreators();
    fetch("/api/categories").then((r) => r.json()).then((cats: { name: string }[]) =>
      setCategories(cats.map((c) => c.name))
    ).catch(() => {});
  }, []);

  const uniqueCategories = [...new Set(creators.map((c) => c.category))].sort();

  const filtered = filterCategory === "all"
    ? creators
    : creators.filter((c) => c.category === filterCategory);

  const openNew = () => {
    setEditing(null);
    setForm({ username: "", category: "", platform: "instagram" });
    setLookupState({ status: "idle" });
    setDialogOpen(true);
  };

  const openEdit = (creator: Creator) => {
    setEditing(creator);
    setForm({ username: creator.username, category: creator.category, platform: "instagram" });
    setLookupState({ status: "idle" });
    setDialogOpen(true);
  };

  const handleLookup = async () => {
    if (!form.username) return;
    setLookupState({ status: "loading" });
    try {
      const res = await fetch("/api/creators/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: form.username, platform: form.platform }),
      });
      const data = await res.json();
      if (data.found) {
        setLookupState({ status: "found", videosFound: data.videosFound, avgViews: data.avgViews });
      } else {
        setLookupState({ status: "not_found", error: data.error || "Perfil não encontrado" });
      }
    } catch {
      setLookupState({ status: "not_found", error: "Erro de ligação" });
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editing) {
        await fetch("/api/creators", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editing.id, ...form }),
        });
      } else {
        await fetch("/api/creators", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
      }
      setDialogOpen(false);
      loadCreators();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this creator?")) return;
    await fetch(`/api/creators?id=${id}`, { method: "DELETE" });
    loadCreators();
  };

  const handleRefreshAll = async () => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/creators/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [] }),
      });

      const reader = response.body?.getReader();
      if (!reader) return;

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.type === "progress" && data.status === "scraping") {
                const c = creators.find((cr) => cr.username === data.username);
                if (c) setRefreshingId(c.id);
              } else if (data.type === "progress" && data.status === "done") {
                loadCreators();
              } else if (data.type === "complete") {
                setRefreshingId(null);
              }
            } catch { /* skip */ }
          }
        }
      }
    } finally {
      setRefreshing(false);
      setRefreshingId(null);
      loadCreators();
    }
  };

  const handleRefreshOne = async (id: string) => {
    setRefreshingId(id);
    try {
      const response = await fetch("/api/creators/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id] }),
      });

      const reader = response.body?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
      }
      loadCreators();
    } finally {
      setRefreshingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <CookiesPanel />
      <div className="flex items-end justify-between">
        <p className="text-sm text-muted-foreground max-w-md">
          Contas concorrentes agrupadas por categoria. Métricas via yt-dlp (reels/30d, média views).
        </p>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={handleRefreshAll}
            disabled={refreshing}
            className="rounded-xl glass border-white/[0.08] gap-1.5 text-xs"
          >
            {refreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Refresh All
          </Button>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={openNew} className="rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 border-0 gap-1.5">
                <Plus className="h-4 w-4" />
                Add Creator
              </Button>
            </DialogTrigger>
            <DialogContent className="glass-strong rounded-2xl border-white/[0.08]">
              <DialogHeader>
                <DialogTitle>{editing ? "Editar Criador" : "Adicionar Criador"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                {/* Platform toggle — only shown when adding */}
                {!editing && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Plataforma</Label>
                    <div className="mt-1.5 flex rounded-xl border border-white/[0.08] overflow-hidden h-10">
                      {(["instagram", "tiktok"] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setForm({ ...form, platform: p });
                            setLookupState({ status: "idle" });
                          }}
                          className={`flex-1 text-sm font-medium transition-colors ${
                            form.platform === p
                              ? "bg-purple-500/20 text-purple-300"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {p === "instagram" ? "Instagram" : "TikTok"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {/* Username + lookup */}
                <div>
                  <Label className="text-xs text-muted-foreground">
                    {editing ? "Username" : `Handle ${form.platform === "instagram" ? "Instagram" : "TikTok"}`}
                  </Label>
                  <div className="mt-1.5 flex gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">@</span>
                      <Input
                        value={form.username}
                        onChange={(e) => {
                          const val = e.target.value.replace(/^@+/, "");
                          setForm({ ...form, username: val });
                          if (!editing) setLookupState({ status: "idle" });
                        }}
                        onPaste={(e) => {
                          e.preventDefault();
                          const pasted = e.clipboardData.getData("text").replace(/^@+/, "").trim();
                          setForm({ ...form, username: pasted });
                          if (!editing) setLookupState({ status: "idle" });
                        }}
                        placeholder="username"
                        className="pl-7 rounded-xl glass border-white/[0.08] h-10"
                      />
                    </div>
                    {!editing && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={handleLookup}
                        disabled={!form.username || lookupState.status === "loading"}
                        className="rounded-xl glass border-white/[0.08] h-10 px-3 gap-1.5 shrink-0"
                      >
                        {lookupState.status === "loading"
                          ? <Loader2 className="h-4 w-4 animate-spin" />
                          : <Search className="h-4 w-4" />}
                        Verificar
                      </Button>
                    )}
                  </div>
                  {/* Lookup result */}
                  {!editing && lookupState.status === "found" && (
                    <div className="mt-2 flex items-center gap-2 rounded-lg bg-green-500/10 border border-green-500/20 px-3 py-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-400 shrink-0" />
                      <p className="text-xs text-green-400">
                        Perfil encontrado — {lookupState.videosFound} vídeos recentes
                        {lookupState.avgViews > 0 ? ` · ${(lookupState.avgViews / 1000).toFixed(0)}K views médias` : ""}
                      </p>
                    </div>
                  )}
                  {!editing && lookupState.status === "not_found" && (
                    <div className="mt-2 flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
                      <XCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                      <p className="text-xs text-red-400 flex-1 truncate">{lookupState.error}</p>
                      <button
                        type="button"
                        onClick={handleLookup}
                        className="text-[11px] text-red-400/70 hover:text-red-300 shrink-0"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  )}
                </div>
                {/* Category */}
                <div>
                  <Label className="text-xs text-muted-foreground">Categoria</Label>
                  {categories.length > 0 ? (
                    <Select
                      value={form.category}
                      onValueChange={(v) => setForm({ ...form, category: v === "__new__" ? "" : v })}
                    >
                      <SelectTrigger className="mt-1.5 rounded-xl glass border-white/[0.08] h-10">
                        <SelectValue placeholder="Seleciona uma categoria..." />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                        <SelectItem value="__new__">+ Nova categoria...</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : null}
                  {(categories.length === 0 || form.category === "") && (
                    <Input
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      placeholder="e.g. dubai-real-estate"
                      className="mt-1.5 rounded-xl glass border-white/[0.08] h-10"
                    />
                  )}
                  {!editing && form.platform === "tiktok" && form.category && !form.category.toLowerCase().includes("tiktok") && (
                    <p className="mt-1 text-[11px] text-amber-400/70">
                      Dica: inclui &quot;tiktok&quot; no nome da categoria para o sistema identificar a plataforma automaticamente.
                    </p>
                  )}
                </div>
                <Button
                  onClick={handleSave}
                  disabled={saving || !form.username || !form.category}
                  className="w-full rounded-xl h-11 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 border-0"
                >
                  {saving ? (
                    <><Loader2 className="h-4 w-4 animate-spin" />{editing ? "A guardar..." : "A adicionar..."}</>
                  ) : (
                    editing ? "Guardar alterações" : "Adicionar criador"
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-[220px] rounded-xl glass border-white/[0.08] h-10">
            <SelectValue placeholder="Filter by category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {uniqueCategories.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Badge variant="secondary" className="rounded-lg px-3 py-1.5 text-xs bg-white/[0.05] border border-white/[0.08]">
          {filtered.length} creators
        </Badge>
      </div>

      {/* Creator Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((creator) => {
          const isRefreshing = refreshingId === creator.id;
          return (
            <div
              key={creator.id}
              className={`group glass rounded-2xl p-5 transition-all duration-300 hover:bg-white/[0.05] hover:border-white/[0.1] ${isRefreshing ? "animate-pulse" : ""}`}
            >
              {/* Header: avatar + name + actions */}
              <div className="flex items-start justify-between">
                <a
                  href={`https://www.instagram.com/${creator.username}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                >
                  {/* Profile pic */}
                  <div className="relative h-12 w-12 shrink-0 rounded-full overflow-hidden bg-gradient-to-br from-pink-500/20 to-purple-500/20 border border-white/[0.1]">
                    {creator.profilePicUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/proxy-image?url=${encodeURIComponent(creator.profilePicUrl)}`}
                        alt={`@${creator.username}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-lg font-bold text-muted-foreground/50">
                        {creator.username.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold hover:text-purple-400 transition-colors">@{creator.username}</p>
                    <Badge variant="secondary" className="mt-0.5 rounded-md text-[10px] bg-white/[0.05] border border-white/[0.06]">
                      {creator.category}
                    </Badge>
                  </div>
                </a>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRefreshOne(creator.id)}
                    disabled={isRefreshing}
                    className="h-7 w-7 p-0 rounded-lg text-muted-foreground hover:text-foreground"
                  >
                    {isRefreshing ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEdit(creator)}
                    className="h-7 w-7 p-0 rounded-lg text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(creator.id)}
                    className="h-7 w-7 p-0 rounded-lg text-muted-foreground hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>

              {/* Stats */}
              {(creator.reelsCount30d > 0 || creator.lastScrapedAt) ? (
                <div className={`mt-4 grid gap-2 ${creator.followers > 0 ? "grid-cols-3" : "grid-cols-2"}`}>
                  {creator.followers > 0 && (
                    <div className="rounded-xl bg-black/20 border border-white/[0.04] p-2.5 text-center">
                      <UserCheck className="mx-auto h-3.5 w-3.5 text-blue-400 mb-1" />
                      <p className="text-sm font-bold">{formatNumber(creator.followers)}</p>
                      <p className="text-[9px] text-muted-foreground uppercase tracking-wider">Followers</p>
                    </div>
                  )}
                  <div className="rounded-xl bg-black/20 border border-white/[0.04] p-2.5 text-center">
                    <Film className="mx-auto h-3.5 w-3.5 text-purple-400 mb-1" />
                    <p className="text-sm font-bold">{creator.reelsCount30d}</p>
                    <p className="text-[9px] text-muted-foreground uppercase tracking-wider">Reels/30d</p>
                  </div>
                  <div className="rounded-xl bg-black/20 border border-white/[0.04] p-2.5 text-center">
                    <Eye className="mx-auto h-3.5 w-3.5 text-emerald-400 mb-1" />
                    <p className="text-sm font-bold">{formatNumber(creator.avgViews30d)}</p>
                    <p className="text-[9px] text-muted-foreground uppercase tracking-wider">Avg Views</p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-xl bg-black/20 border border-white/[0.04] p-3 text-center">
                  <p className="text-[11px] text-muted-foreground">
                    No stats yet &mdash; click <RefreshCw className="inline h-3 w-3" /> to scrape
                  </p>
                </div>
              )}

              {/* Footer: last scraped + view videos */}
              <div className="mt-3 flex items-center justify-between">
                {creator.lastScrapedAt ? (
                  <p className="text-[10px] text-muted-foreground/60">
                    Scraped {new Date(creator.lastScrapedAt).toLocaleDateString()}
                  </p>
                ) : <span />}
                <Link
                  href={`/videos?creator=${creator.username}`}
                  className="inline-flex items-center gap-1 text-[11px] text-purple-400 hover:text-purple-300 transition-colors"
                >
                  View videos <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full glass rounded-2xl p-12 text-center">
            <Users className="mx-auto h-10 w-10 text-muted-foreground/30" />
            <h3 className="mt-4 font-semibold">No creators yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">Add one to get started.</p>
          </div>
        )}
      </div>
    </div>
  );
}
