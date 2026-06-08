import { redirect } from "next/navigation";

export default function CreatorsRedirectPage() {
  redirect("/configuracoes?tab=criadores");
}
