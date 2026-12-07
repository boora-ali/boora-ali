import { Helmet } from "react-helmet-async";
import { Link } from "react-router";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CalmHero } from "../components/landing/CalmHero";
import { DarkModeToggle } from "../components/ui/DarkModeToggle";

const landingTitle = "Diário de lugares para salvar visitas, notas e fotos | Boora Ali";
const landingDescription =
  "Crie seu diário de lugares: salve endereços, registre visitas, notas e fotos. Organize o que quer conhecer e relembre o que já visitou.";

const faq = [
  {
    question: "Como salvar lugares que quero visitar?",
    answer: "Crie um lugar com nome, categoria, endereço e as anotações que ajudam você a escolher quando voltar.",
  },
  {
    question: "Posso registrar uma visita com notas e fotos?",
    answer: "Sim. Registre a visita e guarde notas, fotos e o contexto que vale lembrar sobre aquele lugar.",
  },
  {
    question: "Meu diário de lugares é privado?",
    answer: "Sim. Seus lugares ficam protegidos por conta e você decide o que quer compartilhar.",
  },
  {
    question: "Como compartilhar um lugar específico?",
    answer: "Gere um link de compartilhamento para um lugar sem expor toda a sua conta ou seu diário.",
  },
];

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

function LandingImage({ src, alt }: { src: string; alt: string }) {
  return (
    <div data-decorative className="overflow-hidden rounded-lg border border-border bg-surface shadow-soft">
      <img src={src} alt={alt} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
    </div>
  );
}

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-base text-text">
          <Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function LandingPage() {
  return (
    <>
      <Helmet>
        <title>{landingTitle}</title>
        <meta name="description" content={landingDescription} />
        <link rel="canonical" href="https://booraali.com.br/" />
        <meta name="robots" content="index, follow" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://booraali.com.br/" />
        <meta property="og:title" content={landingTitle} />
        <meta property="og:description" content={landingDescription} />
        <meta property="og:image" content="https://booraali.com.br/og-image.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:site_name" content="Boora Ali" />
        <meta property="og:locale" content="pt_BR" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={landingTitle} />
        <meta name="twitter:description" content={landingDescription} />
        <meta name="twitter:image" content="https://booraali.com.br/og-image.png" />
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>

      <div className="min-h-screen bg-background text-text">
        <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link to="/" className="flex items-center gap-2 text-lg font-semibold text-text">
              <img src="/bora-ali-mark.svg" alt="" className="h-7 w-7" />
              Boora Ali
            </Link>
            <nav aria-label="Navegação principal" className="hidden items-center gap-6 text-sm text-muted md:flex">
              <a href="#como-funciona" className="hover:text-text">Como funciona</a>
              <a href="#privacidade" className="hover:text-text">Privacidade</a>
              <a href="#perguntas" className="hover:text-text">Perguntas</a>
            </nav>
            <Button asChild variant="ghost" size="sm">
              <Link to="/login">Entrar</Link>
            </Button>
          </div>
        </header>

        <CalmHero />

        <main className="mx-auto max-w-5xl space-y-16 px-4 pb-16 sm:px-6 md:space-y-24">
          <section id="como-funciona" aria-labelledby="como-funciona-title" className="grid items-center gap-8 md:grid-cols-2">
            <div className="space-y-4">
              <h2 id="como-funciona-title" className="text-2xl font-semibold text-text sm:text-3xl">Como funciona</h2>
              <p className="text-lg leading-relaxed text-muted">
                Salve um lugar com o essencial. Depois registre cada visita com notas e fotos, e encontre tudo pelo mapa ou pela busca.
              </p>
              <CheckList
                items={[
                  "Nome, categoria, endereço e notas",
                  "Visitas com fotos e o que você pediu",
                  "Mapa e busca para voltar a um lugar",
                  "Coleções para agrupar do seu jeito",
                ]}
              />
            </div>
            <LandingImage
              src="/landing-assets/place-note.png"
              alt="Cartão de lugar com título, categoria, endereço, notas, foto e tags"
            />
          </section>

          <section id="privacidade" aria-labelledby="privacidade-title" className="grid items-center gap-8 md:grid-cols-2">
            <div className="space-y-4">
              <h2 id="privacidade-title" className="text-2xl font-semibold text-text sm:text-3xl">Seu diário é seu</h2>
              <p className="text-lg leading-relaxed text-muted">
                Privado por padrão. Você decide o que compartilhar, um lugar de cada vez, por link.
              </p>
              <CheckList
                items={[
                  "Conteúdo pessoal protegido pela sua conta",
                  "Compartilhamento por link de um lugar específico",
                  "Exporte ou exclua seus dados quando quiser",
                ]}
              />
            </div>
            <div className="md:order-first">
              <LandingImage src="/landing-assets/privacy-share.png" alt="Cartões de privacidade e compartilhamento de um lugar" />
            </div>
          </section>

          <section id="perguntas" aria-labelledby="perguntas-title" className="mx-auto max-w-[70ch] space-y-6">
            <h2 id="perguntas-title" className="text-2xl font-semibold text-text sm:text-3xl">Perguntas frequentes</h2>
            <div className="divide-y divide-border rounded-lg border border-border bg-surface">
              {faq.map((item) => (
                <article key={item.question} className="space-y-1.5 p-5">
                  <h3 className="text-base font-semibold text-text">{item.question}</h3>
                  <p className="text-base leading-relaxed text-muted">{item.answer}</p>
                </article>
              ))}
            </div>
            <div className="flex justify-center pt-2">
              <Button asChild variant="outline" size="lg">
                <Link to="/register">Criar meu diário</Link>
              </Button>
            </div>
          </section>
        </main>

        <footer className="border-t border-border">
          <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>Boora Ali · Seu diário de lugares</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/termos-de-uso" className="hover:text-text">Termos</Link>
              <Link to="/politica-de-privacidade" className="hover:text-text">Privacidade</Link>
              <DarkModeToggle />
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
