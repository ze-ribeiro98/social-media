import { redirect } from "next/navigation";

export default function ConfigsRedirectPage() {
  redirect("/configuracoes?tab=configs");
}
