import { redirect } from "next/navigation";

// proximoSeguro() usa /mirrory/painel como destino por omissão.
export default function Painel() {
  redirect("/mirrory/testes");
}
