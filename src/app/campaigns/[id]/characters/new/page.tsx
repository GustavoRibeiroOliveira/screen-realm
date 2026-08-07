"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useParams } from "next/navigation";
import { ABILITIES } from "@/lib/dnd";
import { CLASSES } from "@/data/dnd5e/classes";

export default function NewCharacterPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const attributes = Object.fromEntries(
      ABILITIES.map(({ key }) => [key, Number(formData.get(key))])
    );

    const response = await fetch(`/api/campaigns/${params.id}/characters`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        class: formData.get("class"),
        race: formData.get("race") || undefined,
        background: formData.get("background") || undefined,
        alignment: formData.get("alignment") || undefined,
        level: Number(formData.get("level")),
        hpMax: Number(formData.get("hpMax")),
        armorClass: Number(formData.get("armorClass")),
        speed: Number(formData.get("speed")),
        attributes,
      }),
    });

    setLoading(false);

    if (!response.ok) {
      setError("Não foi possível criar o personagem. Verifique os dados.");
      return;
    }

    const { character } = await response.json();
    router.push(`/campaigns/${params.id}/characters/${character.id}`);
  }

  return (
    <main className="page">
      <h1>Novo personagem</h1>
      <p className="muted" style={{ marginBottom: "1.5rem" }}>
        Comece com o essencial — o resto da ficha (personalidade, equipamento, conjuração...) você
        preenche depois, na ficha completa.
      </p>
      <div className="card" style={{ maxWidth: 560 }}>
        <form className="form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="name">Nome do personagem</label>
            <input className="input" id="name" name="name" type="text" required />
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="class">Classe</label>
              <select className="input" id="class" name="class" defaultValue={CLASSES[0].name} required>
                {CLASSES.map((c) => (
                  <option key={c.key} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="race">Raça</label>
              <input className="input" id="race" name="race" type="text" />
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="background">Antecedente</label>
              <input className="input" id="background" name="background" type="text" />
            </div>
            <div className="field">
              <label htmlFor="alignment">Alinhamento</label>
              <input className="input" id="alignment" name="alignment" type="text" />
            </div>
          </div>
          <div className="grid-3">
            <div className="field">
              <label htmlFor="level">Nível</label>
              <input className="input" id="level" name="level" type="number" defaultValue={1} min={1} max={20} required />
            </div>
            <div className="field">
              <label htmlFor="hpMax">PV máximo</label>
              <input className="input" id="hpMax" name="hpMax" type="number" defaultValue={10} min={1} required />
            </div>
            <div className="field">
              <label htmlFor="armorClass">CA</label>
              <input className="input" id="armorClass" name="armorClass" type="number" defaultValue={10} min={1} required />
            </div>
          </div>
          <div className="field" style={{ maxWidth: 160 }}>
            <label htmlFor="speed">Deslocamento</label>
            <input className="input" id="speed" name="speed" type="number" defaultValue={30} min={0} required />
          </div>

          <h3 style={{ marginTop: "0.5rem" }}>Atributos</h3>
          <div className="grid-3">
            {ABILITIES.map(({ key, label }) => (
              <div className="field" key={key}>
                <label htmlFor={key}>{label}</label>
                <input className="input" id={key} name={key} type="number" defaultValue={10} min={1} max={30} required />
              </div>
            ))}
          </div>

          {error && <p className="error">{error}</p>}
          <button className="button" type="submit" disabled={loading}>
            {loading ? "Criando..." : "Criar personagem"}
          </button>
        </form>
      </div>
    </main>
  );
}
