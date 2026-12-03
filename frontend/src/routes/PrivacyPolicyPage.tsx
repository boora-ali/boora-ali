import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { Footer } from "../components/layout/Footer";
import { BackButton } from "../components/ui/BackButton";

export default function PrivacyPolicyPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Helmet>
        <title>Política de privacidade — Boora Ali</title>
        <meta name="description" content="Saiba como o Boora Ali coleta, usa e protege seus dados pessoais." />
        <link rel="canonical" href="https://booraali.com.br/politica-de-privacidade" />
      </Helmet>
      <main className="mx-auto w-full max-w-[62ch] flex-1 px-4 py-8 text-base leading-[1.6] sm:px-6 sm:py-12">
        <div className="mb-6">
          <BackButton fallbackTo="/" />
        </div>

        <h1 className="mb-2 text-3xl font-semibold leading-tight text-text">
          Política de privacidade
        </h1>
        <p className="mb-8 text-sm text-muted">Última atualização: maio de 2026</p>

        <nav aria-labelledby="toc-title" className="mb-10 rounded-lg border border-border bg-surface p-5">
          <h2 id="toc-title" className="mb-3 text-base font-semibold text-text">Nesta página</h2>
          <ol className="space-y-1.5 text-base">
              <li><a href="#secao-1" className="text-primary underline-offset-4 hover:underline">1. Sobre o Boora Ali</a></li>
              <li><a href="#secao-2" className="text-primary underline-offset-4 hover:underline">{t("privacy.lgpd.categories.title")}</a></li>
              <li><a href="#secao-3" className="text-primary underline-offset-4 hover:underline">{t("privacy.lgpd.operators.title")}</a></li>
              <li><a href="#secao-4" className="text-primary underline-offset-4 hover:underline">{t("privacy.lgpd.retention.title")}</a></li>
              <li><a href="#secao-5" className="text-primary underline-offset-4 hover:underline">{t("privacy.lgpd.rights.title")}</a></li>
              <li><a href="#secao-6" className="text-primary underline-offset-4 hover:underline">6. Armazenamento e segurança</a></li>
              <li><a href="#secao-7" className="text-primary underline-offset-4 hover:underline">7. Exercício de direitos</a></li>
              <li><a href="#secao-8" className="text-primary underline-offset-4 hover:underline">8. Cookies e armazenamento local</a></li>
              <li><a href="#secao-9" className="text-primary underline-offset-4 hover:underline">9. Contato</a></li>
          </ol>
        </nav>

        <div className="space-y-10 text-text">
          <section id="secao-1" aria-labelledby="secao-1-title" className="scroll-mt-24">
            <h2 id="secao-1-title" className="mb-3 text-xl font-semibold text-text">1. Sobre o Boora Ali</h2>
            <p>
              O <strong>Boora Ali</strong> é um diário pessoal de lugares que permite registrar e
              organizar lugares, visitas, avaliações e consumíveis — como refeições, bebidas e
              petiscos — de uso exclusivamente pessoal. Este documento descreve como tratamos os
              dados dos usuários da plataforma.
            </p>
          </section>

          <section id="secao-2" aria-labelledby="secao-2-title" className="scroll-mt-24">
            <h2 id="secao-2-title" className="mb-3 text-xl font-semibold text-text">{t("privacy.lgpd.categories.title")}</h2>
            <p className="mb-2">{t("privacy.lgpd.categories.intro")}</p>
            <ul className="list-disc space-y-1.5 pl-5 text-text">
              <li><strong>{t("privacy.lgpd.categories.account.label")}:</strong> {t("privacy.lgpd.categories.account.detail")}</li>
              <li><strong>{t("privacy.lgpd.categories.profile.label")}:</strong> {t("privacy.lgpd.categories.profile.detail")}</li>
              <li><strong>{t("privacy.lgpd.categories.content.label")}:</strong> {t("privacy.lgpd.categories.content.detail")}</li>
              <li><strong>{t("privacy.lgpd.categories.technical.label")}:</strong> {t("privacy.lgpd.categories.technical.detail")}</li>
              <li><strong>{t("privacy.lgpd.categories.consent.label")}:</strong> {t("privacy.lgpd.categories.consent.detail")}</li>
            </ul>
          </section>

          <section id="secao-3" aria-labelledby="secao-3-title" className="scroll-mt-24">
            <h2 id="secao-3-title" className="mb-3 text-xl font-semibold text-text">{t("privacy.lgpd.operators.title")}</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-text">
              <li><strong>{t("privacy.lgpd.operators.cloudflare.label")}:</strong> {t("privacy.lgpd.operators.cloudflare.detail")}</li>
              <li><strong>{t("privacy.lgpd.operators.r2.label")}:</strong> {t("privacy.lgpd.operators.r2.detail")}</li>
              <li><strong>{t("privacy.lgpd.operators.resend.label")}:</strong> {t("privacy.lgpd.operators.resend.detail")}</li>
              <li><strong>{t("privacy.lgpd.operators.google.label")}:</strong> {t("privacy.lgpd.operators.google.detail")}</li>
              <li><strong>{t("privacy.lgpd.operators.geoapify.label")}:</strong> {t("privacy.lgpd.operators.geoapify.detail")}</li>
            </ul>
          </section>

          <section id="secao-4" aria-labelledby="secao-4-title" className="scroll-mt-24">
            <h2 id="secao-4-title" className="mb-3 text-xl font-semibold text-text">{t("privacy.lgpd.retention.title")}</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-text">
              <li>{t("privacy.lgpd.retention.account")}</li>
              <li>{t("privacy.lgpd.retention.content")}</li>
              <li>{t("privacy.lgpd.retention.technical")}</li>
              <li>{t("privacy.lgpd.retention.consent")}</li>
            </ul>
          </section>

          <section id="secao-5" aria-labelledby="secao-5-title" className="scroll-mt-24">
            <h2 id="secao-5-title" className="mb-3 text-xl font-semibold text-text">{t("privacy.lgpd.rights.title")}</h2>
            <p className="mb-2">{t("privacy.lgpd.rights.intro")}</p>
            <ul className="list-disc space-y-1.5 pl-5 text-text">
              <li>{t("privacy.lgpd.rights.editProfile")}</li>
              <li>{t("privacy.lgpd.rights.exportData")}</li>
              <li>{t("privacy.lgpd.rights.withdrawConsent")}</li>
              <li>{t("privacy.lgpd.rights.deleteAccount")}</li>
            </ul>
          </section>

          <section id="secao-6" aria-labelledby="secao-6-title" className="scroll-mt-24">
            <h2 id="secao-6-title" className="mb-3 text-xl font-semibold text-text">6. Armazenamento e segurança</h2>
            <p>
              Os dados são armazenados em servidores na Europa (Contabo VPS, Alemanha). Adotamos
              práticas de segurança como criptografia em trânsito (HTTPS/TLS), hashing de senhas
              com Argon2, tokens JWT com expiração curta e controles de acesso por função.
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-text mt-3">
              <li>Conta ativa: enquanto a conta estiver ativa.</li>
              <li>Conta solicitada para exclusão: 7 dias de graça antes da exclusão permanente.</li>
              <li>Registros de consentimento: mantidos enquanto necessário para prova e auditoria.</li>
            </ul>
          </section>

          <section id="secao-7" aria-labelledby="secao-7-title" className="scroll-mt-24">
            <h2 id="secao-7-title" className="mb-3 text-xl font-semibold text-text">7. Exercício de direitos</h2>
            <p className="mb-2">
              Para pedidos e reclamações, use o e-mail do encarregado ou o canal público da ANPD em{" "}
              <a href="https://www.gov.br/anpd" className="text-primary underline underline-offset-4">
                gov.br/anpd
              </a>
              .
            </p>
          </section>

          <section id="secao-8" aria-labelledby="secao-8-title" className="scroll-mt-24">
            <h2 id="secao-8-title" className="mb-3 text-xl font-semibold text-text">8. Cookies e armazenamento local</h2>
            <p>
              Utilizamos <em>localStorage</em> do navegador para manter sua sessão autenticada e
              preferências de idioma e tema. Não utilizamos cookies de rastreamento ou publicidade.
            </p>
          </section>

          <section id="secao-9" aria-labelledby="secao-9-title" className="scroll-mt-24">
            <h2 id="secao-9-title" className="mb-3 text-xl font-semibold text-text">9. Contato</h2>
            <p>
              Para dúvidas, solicitações ou exercício dos seus direitos, entre em contato pelo e-mail:{" "}
              <a
                href="mailto:samuelviana.dev@gmail.com"
                className="text-primary underline underline-offset-4"
              >
                samuelviana.dev@gmail.com
              </a>
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
