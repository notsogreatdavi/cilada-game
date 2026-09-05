import { defineConfig } from "vite";

export default defineConfig({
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
});
