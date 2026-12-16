// "há 34 min", "há 2 h", "há 3 dias"
export const atras = (d) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.floor(min / 60)} h`;
  return `há ${Math.floor(min / 1440)} dia${min >= 2880 ? "s" : ""}`;
};
// "17:10" (ou "28/11 17:10" se nao for hoje)
export const hm = (d) => {
  const x = new Date(d);
  const hoje = new Date().toDateString() === x.toDateString();
  return x.toLocaleString("pt-BR", hoje ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};
// so a hora ("09:01"), no relogio de Brasilia
export const horaBR = (d) => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
