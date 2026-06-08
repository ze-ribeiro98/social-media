import { redirect } from "next/navigation";

export default function ImportarRedirectPage() {
  redirect("/recolher?tab=url");
}
