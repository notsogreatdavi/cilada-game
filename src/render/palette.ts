/**
 * Paleta do jogo.
 *
 * Deliberadamente NAO e Nord. O tema Nord vale para as ferramentas do
 * ambiente, onde ser frio e dessaturado e virtude. Um jogo de mesa precisa
 * do oposto: feltro saturado, vermelho e azul que brigam entre si, e
 * dourado nos destaques.
 */
export const PALETTE = {
  feltGreen: "#2f6b4f",
  feltShadow: "#26543f",

  cardFace: "#f4ecd8",
  cardEdge: "#c9bfa4",
  ink: "#1a1a24",

  red: "#d1344a",
  blue: "#2b4c9b",
  gold: "#e8b84b",

  backField: "#b02a3c",
  backPattern: "#e8b84b",
  backBorder: "#f4ecd8",
} as const;

export type PaletteColor = (typeof PALETTE)[keyof typeof PALETTE];
