import { createTableScene, handleResize } from "./render/scene";

const canvas = document.querySelector<HTMLCanvasElement>("#table");
if (!canvas) throw new Error("Canvas #table nao encontrado no index.html");

const table = createTableScene(canvas);

window.addEventListener("resize", () => handleResize(table));

function renderLoop(): void {
  requestAnimationFrame(renderLoop);
  table.renderer.render(table.scene, table.camera);
}

renderLoop();
