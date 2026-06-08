import { redirect } from "next/navigation";

export default function MarcaRedirectPage() {
  redirect("/configuracoes?tab=marca");
}
