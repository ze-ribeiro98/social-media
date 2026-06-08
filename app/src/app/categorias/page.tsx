import { redirect } from "next/navigation";

export default function CategoriasRedirectPage() {
  redirect("/configuracoes?tab=categorias");
}
