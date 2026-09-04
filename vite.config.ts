import { defineConfig } from "vite";

export default defineConfig({
  // Ate a etapa 3, o que ha para ver e o harness — nao a cena vazia.
  server: { open: "/harness.html" },
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        // Ferramenta de playtest, removida na etapa 5.
        harness: "harness.html",
        cards: "cards.html",
      },
    },
  },
});
