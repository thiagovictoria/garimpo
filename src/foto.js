import { sb } from "./config.js";

// Foto do perfil: guardada no Storage PRIVADO do Supabase (bucket "perfil"), em <id do usuario>/avatar.jpg.
// So o proprio usuario logado le e grava (regras no banco: supabase/016_foto_perfil.sql no repo busca-vagas).
const BUCKET = "perfil";
const caminho = (uid) => `${uid}/avatar.jpg`;

export async function urlFoto(uid) {
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(caminho(uid), 3600);
  return error || !data ? null : data.signedUrl;
}

// Reduz para 256x256 (recorte central, JPEG) antes de enviar: fica leve e quadrada.
function reduzir(arquivo, lado = 256) {
  return new Promise((ok, falha) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);
    img.onload = () => {
      const m = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = c.height = lado;
      c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, lado, lado);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? ok(b) : falha(new Error("não consegui ler a imagem"))), "image/jpeg", 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error("arquivo não é uma imagem")); };
    img.src = url;
  });
}

export async function enviarFoto(uid, arquivo) {
  const blob = await reduzir(arquivo);
  const { error } = await sb.storage.from(BUCKET).upload(caminho(uid), blob, { upsert: true, contentType: "image/jpeg" });
  if (error) throw error;
  return urlFoto(uid);
}

export async function removerFoto(uid) {
  const { error } = await sb.storage.from(BUCKET).remove([caminho(uid)]);
  if (error) throw error;
}
