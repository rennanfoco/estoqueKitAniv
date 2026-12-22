import { criarDb } from "@/db";
import { usuarios } from "@/db/schema";
import { hashSenha } from "@/modules/auth/senha";

// uso: npm run admin:criar -- email@empresa.com "Nome" senha-com-8+
const [email, nome, senha] = process.argv.slice(2);
if (!email || !nome || !senha || senha.length < 8) { console.error("uso: criar-admin <email> <nome> <senha(8+)>"); process.exit(1); }

criarDb().insert(usuarios).values({ email: email.toLowerCase(), nome, senhaHash: hashSenha(senha), papel: "admin" })
  .onConflictDoUpdate({ target: usuarios.email, set: { senhaHash: hashSenha(senha), papel: "admin", ativo: true } })
  .then(() => console.log("Administrador criado/atualizado:", email))
  .catch((e) => { console.error(e); process.exit(1); });
