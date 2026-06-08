"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Tag, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { Category } from "@/lib/types";

type CategoryWithCount = Category & { creatorsCount: number };

const EMPTY_FORM = {
  name: "",
  displayName: "",
  synthesisRole: "",
  synthesisPrompt: "",
  productionRole: "",
};

export function CategoriasTab() {
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryWithCount | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/categories");
    const data = await res.json();
    setCategories(data);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(cat: CategoryWithCount) {
    setEditing(cat);
    setForm({
      name: cat.name,
      displayName: cat.displayName,
      synthesisRole: cat.synthesisRole,
      synthesisPrompt: cat.synthesisPrompt,
      productionRole: cat.productionRole || "",
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    setSaving(true);
    if (editing) {
      await fetch("/api/categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editing.id, ...form }),
      });
    } else {
      await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
    }
    setSaving(false);
    setDialogOpen(false);
    load();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/categories?id=${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground max-w-lg">
          Nichos dos criadores + prompts para a página <strong className="text-foreground">Síntese</strong>.
        </p>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" /> Nova categoria
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">A carregar...</p>
      ) : categories.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Tag className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p className="text-sm">Nenhuma categoria. Cria a primeira.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {categories.map((cat) => (
            <Card key={cat.id} className="group">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{cat.displayName}</span>
                    <Badge variant="secondary" className="text-[10px]">{cat.name}</Badge>
                    <Badge variant="outline" className="text-[10px] gap-1">
                      <Users className="h-2.5 w-2.5" />
                      {cat.creatorsCount} criadores
                    </Badge>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEdit(cat)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-red-500 hover:text-red-400"
                      onClick={() => handleDelete(cat.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                {cat.synthesisRole && (
                  <p className="text-xs text-muted-foreground mt-1">
                    <span className="text-foreground/60 font-medium">Foco:</span> {cat.synthesisRole}
                  </p>
                )}
              </CardHeader>
              {cat.synthesisPrompt && (
                <CardContent className="pt-0">
                  <p className="text-xs text-muted-foreground line-clamp-2">{cat.synthesisPrompt}</p>
                </CardContent>
              )}
              {!cat.synthesisPrompt && (
                <CardContent className="pt-0">
                  <p className="text-xs text-amber-500/70 italic">
                    Sem prompt de síntese — esta categoria não será usada na página Síntese
                  </p>
                </CardContent>
              )}
              {cat.productionRole && (
                <CardContent className="pt-0">
                  <p className="text-xs text-muted-foreground/70">
                    <span className="text-foreground/50 font-medium">Produção:</span>{" "}
                    <span className="line-clamp-1">{cat.productionRole}</span>
                  </p>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg flex flex-col max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar categoria" : "Nova categoria"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 flex-1 overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Slug (interno)</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="ex: storytelling"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Nome de exibição</Label>
                <Input
                  value={form.displayName}
                  onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
                  placeholder="ex: Storytelling"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Papel na síntese (1 linha)</Label>
              <Input
                value={form.synthesisRole}
                onChange={(e) => setForm((f) => ({ ...f, synthesisRole: e.target.value }))}
                placeholder="ex: Técnicas de narrativa e emoção"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Prompt de síntese</Label>
              <Textarea
                value={form.synthesisPrompt}
                onChange={(e) => setForm((f) => ({ ...f, synthesisPrompt: e.target.value }))}
                placeholder="O que o Claude deve aprender com estes criadores e como aplicar à tua marca..."
                rows={5}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Papel na Produção</Label>
              <Textarea
                value={form.productionRole}
                onChange={(e) => setForm((f) => ({ ...f, productionRole: e.target.value }))}
                placeholder="Descreve o que se extrai desta categoria para os production briefs: que formatos, que ritmos, que padrões visuais são relevantes para a DOORS."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving || !form.name || !form.displayName}>
              {saving ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
