import i18n from "../i18n";

const locale = () => i18n.language || "pt-BR";

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(locale());
export const fmtPrice = (p: string | number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(p));
