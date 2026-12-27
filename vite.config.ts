import { defineConfig } from "vite";

/**
 * Onde o jogo vai morar decide o prefixo dos assets.
 *
 * - pages: o GitHub Pages serve em /<repo>/. Sem esta base os assets apontam
 *   para a raiz e a pagina publicada abre em branco: o erro classico deste
 *   deploy.
 * - itch: o itch.io serve o jogo num caminho que nao controlamos, dentro de
 *   um iframe. So caminho relativo ("./") funciona em qualquer lugar.
 * - demais: raiz. `npm run dev` continua como sempre.
 */
function baseFor(mode: string): string {
  if (mode === "pages") return "/cilada-game/";
  if (mode === "itch") return "./";
  return "/";
}

export default defineConfig(({ mode }) => ({
  /** Ver baseFor: cada destino de publicacao tem o seu prefixo. */
  base: baseFor(mode),

  server: { open: true },

  build: {
    // O itch.io exige um zip com index.html na raiz: o build dele sai em
    // pasta propria, para nao sobrescrever o dist/ do Pages.
    outDir: mode === "itch" ? "dist-itch" : "dist",
    rollupOptions: {
      input: {
        main: "index.html",
        // A galeria fica, e onde se confere a arte das cartas.
        cards: "cards.html",
      },
    },
  },
}));
