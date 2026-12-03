import { Link } from "react-router";
import { Button } from "@/components/ui/button";

/** Calm landing hero (design D14): tagline, one sentence, one primary + one secondary action. */
export function CalmHero() {
  return (
    <section
      aria-labelledby="calm-hero-title"
      className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20"
    >
      <div className="space-y-5">
        <h1 id="calm-hero-title" className="text-4xl font-semibold leading-tight text-text sm:text-5xl">
          Seu diário de lugares
        </h1>
        <p className="max-w-[46ch] text-lg leading-relaxed text-muted">
          Guarde os lugares que você quer conhecer e lembre dos que já visitou, com notas e fotos, no seu ritmo.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Button asChild size="lg">
            <Link to="/register">Criar meu diário</Link>
          </Button>
          <Button asChild size="lg" variant="ghost">
            <Link to="/login">Entrar</Link>
          </Button>
        </div>
      </div>

      <div data-decorative className="overflow-hidden rounded-lg border border-border bg-surface shadow-soft">
        <img
          src="/landing-assets/hero-diary.png"
          alt="Diário aberto com foto de café e mapa de lugares salvos"
          decoding="async"
          className="aspect-[4/3] w-full object-cover"
        />
      </div>
    </section>
  );
}
