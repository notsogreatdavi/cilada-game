import type { Card } from "../game/cards";

/**
 * O texto das telas de regras, separado da apresentacao.
 *
 * E data pura de proposito: o teste trava o que importa (tamanho da linha,
 * ausencia de travessao, os fatos do motor) sem precisar de navegador.
 *
 * As linhas sao curtas porque o texto pixelizado e uma imagem: ele nao
 * quebra sozinho, e uma linha longa estouraria a tela de 360px. Os fatos
 * seguem o motor, nao o README: blefe nao gasta carta, defesa exige copas
 * de verdade e repoe na hora, acusacao errada custa ficha a quem acusa.
 */

export interface RuleLine {
  /** Selo de carta na frente do texto: naipe nunca vira mancha de texto. */
  card?: Card;
  text: string;
}

export interface RulePage {
  title: string;
  lines: RuleLine[];
}

export const RULES: readonly RulePage[] = [
  {
    title: "a partida",
    lines: [
      { text: "cada um comeca com 3" },
      { text: "fichas e 5 cartas." },
      { text: "no seu turno, compre" },
      { text: "1, aja com 1, e a mao" },
      { text: "volta a 5: sobrou," },
      { text: "descarte 1." },
      { text: "quem perde as fichas" },
      { text: "sai. o ultimo de pe" },
      { text: "vence a mesa." },
    ],
  },
  {
    title: "os naipes",
    lines: [
      { text: "cada naipe e uma acao:" },
      { card: { suit: "spades", rank: "A" }, text: "ataca um jogador" },
      { card: { suit: "clubs", rank: "7" }, text: "rouba 1 do alvo" },
      { card: { suit: "diamonds", rank: "10" }, text: "troca 1 com o alvo" },
      { card: { suit: "hearts", rank: "3" }, text: "defende de um ataque" },
      { text: "a carta usada vai ao" },
      { text: "descarte. blefe nao" },
      { text: "gasta carta nenhuma." },
      { text: "o valor nao tem forca:" },
      { text: "vale na espada que" },
      { text: "voce declarar." },
    ],
  },
  {
    title: "o blefe",
    lines: [
      { text: "ao atacar, voce" },
      { text: "declara uma espada" },
      { text: "qualquer, mesmo sem" },
      { text: "te-la na mao." },
      { text: "o alvo escolhe:" },
      { text: "aceitar e perder" },
      { text: "1 ficha, ou acusar" },
      { text: "blefe." },
      { text: "acusou certo: quem" },
      { text: "mentiu perde 1 ficha." },
      { text: "acusou errado: quem" },
      { text: "acusou perde 1 ficha." },
    ],
  },
  {
    title: "copas e a mesa",
    lines: [
      { text: "copas na mao anula" },
      { text: "o ataque: ninguem" },
      { text: "perde ficha, e ninguem" },
      { text: "ve qual copas foi." },
      { text: "a copas gasta e voce" },
      { text: "compra outra na hora." },
      { text: "aqui todo mundo joga" },
      { text: "no mesmo aparelho:" },
      { text: "a vez passa escondida" },
      { text: "e a mesa so abre" },
      { text: "para quem joga." },
    ],
  },
];
