import { useEffect, useState } from "react";

export default function Carregando() {
  const [demora, setDemora] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setDemora(true), 8000);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="carregando" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>
        {demora
          ? "Ainda procurando. Neste servidor a busca pode levar até 30 segundos."
          : "Buscando nas normas..."}
      </span>
    </div>
  );
}
