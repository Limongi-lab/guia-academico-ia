import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import Robo from "../src/Robo.jsx";
import { POSES, ROTULOS_POSE } from "../src/poses.js";

afterEach(cleanup);

describe("Robo", () => {
  it.each(POSES)("expoe a pose %s como imagem com rotulo acessivel", (pose) => {
    render(<Robo pose={pose} />);
    const img = screen.getByRole("img", { name: ROTULOS_POSE[pose] });
    expect(img.getAttribute("data-pose")).toBe(pose);
  });

  it("usa acenando e pequeno por padrao", () => {
    render(<Robo />);
    const img = screen.getByRole("img", { name: ROTULOS_POSE.acenando });
    expect(img.getAttribute("data-pose")).toBe("acenando");
    expect(img.getAttribute("data-tamanho")).toBe("pequeno");
  });

  it("repassa o tamanho", () => {
    render(<Robo pose="pensando" tamanho="grande" />);
    expect(screen.getByRole("img", { name: ROTULOS_POSE.pensando }).getAttribute("data-tamanho")).toBe("grande");
  });

  it("cai em acenando quando a pose e desconhecida", () => {
    render(<Robo pose="dancando" />);
    const img = screen.getByRole("img", { name: ROTULOS_POSE.acenando });
    expect(img.getAttribute("data-pose")).toBe("acenando");
  });

  it("desenha um svg diferente para cada pose", () => {
    const desenhos = POSES.map((pose) => {
      const { container, unmount } = render(<Robo pose={pose} />);
      const svg = container.querySelector("svg");
      const html = svg.innerHTML;
      expect(svg.tagName.toLowerCase()).toBe("svg");
      unmount();
      return html;
    });
    expect(new Set(desenhos).size).toBe(POSES.length);
  });

  it("nao desenha nada alem de um svg", () => {
    const { container } = render(<Robo pose="erro" />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });
});
