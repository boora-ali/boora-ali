import i18n from "../i18n";

const locale = () => i18n.language || "pt-BR";

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(locale());
export const fmtRating = (n: number) =>
  new Intl.NumberFormat(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Number(n));
export const fmtPrice = (p: string | number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(p));
