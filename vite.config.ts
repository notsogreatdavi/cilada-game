import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  /**
   * O GitHub Pages serve o site em /<repo>/. Sem esta base os assets apontam
   * para a raiz e a pagina publicada abre em branco — o erro classico deste
   * deploy. Local continua em "/", entao `npm run dev` nao muda.
   */
  base: mode === "pages" ? "/cilada-game/" : "/",

  server: { open: true },

  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        // A galeria fica: e onde se confere a arte das cartas.
        cards: "cards.html",
      },
    },
  },
}));
