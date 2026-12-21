// Execute pelo Agendador de Tarefas do Windows: npm run sync
import { criarDb } from "@/db";
import { criarProvider } from "@/modules/rh/providers";
import { sincronizarRh } from "@/modules/rh/sync";

sincronizarRh(criarDb(), criarProvider())
  .then((r) => { console.log(JSON.stringify(r)); process.exit(0); })
  .catch((e) => { console.error(e); process.exit(1); });
