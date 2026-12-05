import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

  describe("seguir o ponteiro", () => {
    function caixaFalsa(svg) {
      svg.getBoundingClientRect = () => ({ left: 100, top: 100, width: 200, height: 200 });
    }

    it("move os olhos na direcao do ponteiro quando seguir esta ligado", () => {
      render(<Robo pose="acenando" seguir />);
      const svg = screen.getByRole("img");
      caixaFalsa(svg);
      fireEvent.mouseMove(window, { clientX: 1200, clientY: 200 });
      expect(svg.style.getPropertyValue("--olho-x")).toBe("7px");
      expect(svg.style.getPropertyValue("--olho-y")).toBe("0px");
      fireEvent.mouseMove(window, { clientX: 200, clientY: -900 });
      expect(svg.style.getPropertyValue("--olho-x")).toBe("0px");
      expect(svg.style.getPropertyValue("--olho-y")).toBe("-7px");
    });

    it("nao move os olhos quando seguir esta desligado", () => {
      render(<Robo pose="acenando" />);
      const svg = screen.getByRole("img");
      caixaFalsa(svg);
      fireEvent.mouseMove(window, { clientX: 1200, clientY: 200 });
      expect(svg.style.getPropertyValue("--olho-x")).toBe("");
    });

    it("para de escutar o ponteiro ao sair da tela", () => {
      const remover = vi.spyOn(window, "removeEventListener");
      const { unmount } = render(<Robo seguir />);
      unmount();
      expect(remover.mock.calls.some(([tipo]) => tipo === "mousemove")).toBe(true);
      remover.mockRestore();
    });
  });
});
