import { defineConfig } from "vite";

export default defineConfig({
  server: { open: true },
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
