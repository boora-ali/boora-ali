import { Link } from "react-router";
import { Helmet } from "react-helmet-async";
import { Footer } from "../components/layout/Footer";
import { BackButton } from "../components/ui/BackButton";

export default function TermsOfUsePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Helmet>
        <title>Termos de uso — Boora Ali</title>
        <meta name="description" content="Leia os termos e condições de uso do Boora Ali." />
        <link rel="canonical" href="https://booraali.com.br/termos-de-uso" />
      </Helmet>
      <main className="mx-auto w-full max-w-[62ch] flex-1 px-4 py-8 text-base leading-[1.6] sm:px-6 sm:py-12">
        <div className="mb-6">
          <BackButton fallbackTo="/" />
        </div>

        <h1 className="mb-2 text-3xl font-semibold leading-tight text-text">
          Termos de uso
        </h1>
        <p className="mb-8 text-sm text-muted">Última atualização: maio de 2026</p>

        <nav aria-labelledby="toc-title" className="mb-10 rounded-lg border border-border bg-surface p-5">
          <h2 id="toc-title" className="mb-3 text-base font-semibold text-text">Nesta página</h2>
          <ol className="space-y-1.5 text-base">
              <li><a href="#secao-1" className="text-primary underline-offset-4 hover:underline">1. Aceitação dos termos</a></li>
              <li><a href="#secao-2" className="text-primary underline-offset-4 hover:underline">2. O que é o Boora Ali</a></li>
              <li><a href="#secao-3" className="text-primary underline-offset-4 hover:underline">3. Cadastro e conta</a></li>
              <li><a href="#secao-4" className="text-primary underline-offset-4 hover:underline">4. Uso permitido</a></li>
              <li><a href="#secao-5" className="text-primary underline-offset-4 hover:underline">5. Uso proibido</a></li>
              <li><a href="#secao-6" className="text-primary underline-offset-4 hover:underline">6. Conteúdo do usuário</a></li>
              <li><a href="#secao-7" className="text-primary underline-offset-4 hover:underline">7. Disponibilidade do serviço</a></li>
              <li><a href="#secao-8" className="text-primary underline-offset-4 hover:underline">8. Encerramento de conta</a></li>
              <li><a href="#secao-9" className="text-primary underline-offset-4 hover:underline">9. Limitação de responsabilidade</a></li>
              <li><a href="#secao-10" className="text-primary underline-offset-4 hover:underline">10. Alterações nos Termos</a></li>
              <li><a href="#secao-11" className="text-primary underline-offset-4 hover:underline">11. Contato</a></li>
          </ol>
        </nav>

        <div className="space-y-10 text-text">
          <section id="secao-1" aria-labelledby="secao-1-title" className="scroll-mt-24">
            <h2 id="secao-1-title" className="mb-3 text-xl font-semibold text-text">1. Aceitação dos termos</h2>
            <p>
              Ao criar uma conta no <strong>Boora Ali</strong>, você concorda com estes Termos de uso
              e com nossa{" "}
              <Link to="/politica-de-privacidade" className="text-primary underline underline-offset-4">
                Política de privacidade
              </Link>
              . Se não concordar, não utilize o serviço.
            </p>
          </section>

          <section id="secao-2" aria-labelledby="secao-2-title" className="scroll-mt-24">
            <h2 id="secao-2-title" className="mb-3 text-xl font-semibold text-text">2. O que é o Boora Ali</h2>
            <p>
              O Boora Ali é uma plataforma de uso pessoal para registro de experiências
              gastronômicas — restaurantes, bares, cafeterias, padarias e outros estabelecimentos.
              Você pode registrar lugares, visitas, avaliações de ambiente e atendimento, consumíveis
              (pratos, bebidas, doces etc.) com preços e notas, além de fotos e localização geográfica.
            </p>
          </section>

          <section id="secao-3" aria-labelledby="secao-3-title" className="scroll-mt-24">
            <h2 id="secao-3-title" className="mb-3 text-xl font-semibold text-text">3. Cadastro e conta</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-text">
              <li>Você deve ter pelo menos 13 anos para criar uma conta.</li>
              <li>As informações de cadastro devem ser verdadeiras e atualizadas.</li>
              <li>Você é responsável por manter a segurança da sua senha e por todas as atividades realizadas na sua conta.</li>
              <li>Em caso de uso não autorizado da sua conta, notifique-nos imediatamente.</li>
            </ul>
          </section>

          <section id="secao-4" aria-labelledby="secao-4-title" className="scroll-mt-24">
            <h2 id="secao-4-title" className="mb-3 text-xl font-semibold text-text">4. Uso permitido</h2>
            <p className="mb-2">Você pode usar o Boora Ali para:</p>
            <ul className="list-disc space-y-1.5 pl-5 text-text">
              <li>Registrar e organizar suas experiências gastronômicas pessoais.</li>
              <li>Fazer upload de fotos dos lugares e pratos que você consumiu.</li>
              <li>Avaliar e anotar suas impressões sobre estabelecimentos.</li>
            </ul>
          </section>

          <section id="secao-5" aria-labelledby="secao-5-title" className="scroll-mt-24">
            <h2 id="secao-5-title" className="mb-3 text-xl font-semibold text-text">5. Uso proibido</h2>
            <p className="mb-2">É vedado:</p>
            <ul className="list-disc space-y-1.5 pl-5 text-text">
              <li>Usar o serviço para fins comerciais sem autorização prévia por escrito.</li>
              <li>Fazer upload de conteúdo ilegal, ofensivo, difamatório ou que viole direitos de terceiros.</li>
              <li>Tentar acessar dados de outros usuários ou sistemas internos da plataforma.</li>
              <li>Utilizar bots, scrapers ou automações para interagir com o serviço.</li>
              <li>Compartilhar credenciais de acesso com terceiros.</li>
            </ul>
          </section>

          <section id="secao-6" aria-labelledby="secao-6-title" className="scroll-mt-24">
            <h2 id="secao-6-title" className="mb-3 text-xl font-semibold text-text">6. Conteúdo do usuário</h2>
            <p>
              Todo conteúdo que você inserir (textos, avaliações, fotos, localizações) permanece
              de sua propriedade. Ao fazer upload, você nos concede uma licença limitada e não
              exclusiva para armazenar e exibir esse conteúdo exclusivamente para você, dentro da
              plataforma. Não compartilhamos seu conteúdo com outros usuários ou publicamente.
            </p>
          </section>

          <section id="secao-7" aria-labelledby="secao-7-title" className="scroll-mt-24">
            <h2 id="secao-7-title" className="mb-3 text-xl font-semibold text-text">7. Disponibilidade do serviço</h2>
            <p>
              O Boora Ali é oferecido como está, sem garantia de disponibilidade contínua. Podemos
              realizar manutenções, atualizações ou encerrar o serviço com aviso prévio razoável.
              Recomendamos exportar seus dados periodicamente.
            </p>
          </section>

          <section id="secao-8" aria-labelledby="secao-8-title" className="scroll-mt-24">
            <h2 id="secao-8-title" className="mb-3 text-xl font-semibold text-text">8. Encerramento de conta</h2>
            <p>
              Você pode solicitar a exclusão da sua conta a qualquer momento pelo e-mail de contato.
              Reservamo-nos o direito de suspender contas que violem estes termos, sem aviso prévio
              em casos de violações graves.
            </p>
          </section>

          <section id="secao-9" aria-labelledby="secao-9-title" className="scroll-mt-24">
            <h2 id="secao-9-title" className="mb-3 text-xl font-semibold text-text">9. Limitação de responsabilidade</h2>
            <p>
              O Boora Ali não se responsabiliza por perdas de dados decorrentes de falhas técnicas,
              nem pela precisão de informações de estabelecimentos cadastrados pelos usuários. As
              avaliações e notas são de caráter pessoal e subjetivo.
            </p>
          </section>

          <section id="secao-10" aria-labelledby="secao-10-title" className="scroll-mt-24">
            <h2 id="secao-10-title" className="mb-3 text-xl font-semibold text-text">10. Alterações nos Termos</h2>
            <p>
              Podemos atualizar estes Termos periodicamente. Comunicaremos alterações relevantes
              por e-mail ou notificação na plataforma. O uso continuado do serviço após as
              alterações implica na aceitação dos novos Termos.
            </p>
          </section>

          <section id="secao-11" aria-labelledby="secao-11-title" className="scroll-mt-24">
            <h2 id="secao-11-title" className="mb-3 text-xl font-semibold text-text">11. Contato</h2>
            <p>
              Dúvidas sobre estes Termos? Entre em contato:{" "}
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
