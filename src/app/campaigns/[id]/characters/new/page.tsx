"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useParams } from "next/navigation";

const ATTRIBUTES = [
  { key: "strength", label: "Força" },
  { key: "dexterity", label: "Destreza" },
  { key: "constitution", label: "Constituição" },
  { key: "intelligence", label: "Inteligência" },
  { key: "wisdom", label: "Sabedoria" },
  { key: "charisma", label: "Carisma" },
] as const;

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
      ATTRIBUTES.map(({ key }) => [key, Number(formData.get(key))])
    );

    const response = await fetch(`/api/campaigns/${params.id}/characters`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        class: formData.get("class"),
        race: formData.get("race") || undefined,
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
      <form className="form" onSubmit={handleSubmit} style={{ marginTop: "1.5rem", maxWidth: 480 }}>
        <div className="field">
          <label htmlFor="name">Nome</label>
          <input className="input" id="name" name="name" type="text" required />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="class">Classe</label>
            <input className="input" id="class" name="class" type="text" required />
          </div>
          <div className="field">
            <label htmlFor="race">Raça</label>
            <input className="input" id="race" name="race" type="text" />
          </div>
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="level">Nível</label>
            <input className="input" id="level" name="level" type="number" defaultValue={1} min={1} max={20} required />
          </div>
          <div className="field">
            <label htmlFor="hpMax">PV máximo</label>
            <input className="input" id="hpMax" name="hpMax" type="number" defaultValue={10} min={1} required />
          </div>
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="armorClass">CA</label>
            <input className="input" id="armorClass" name="armorClass" type="number" defaultValue={10} min={1} required />
          </div>
          <div className="field">
            <label htmlFor="speed">Deslocamento</label>
            <input className="input" id="speed" name="speed" type="number" defaultValue={30} min={0} required />
          </div>
        </div>

        <h3 style={{ marginTop: "0.5rem" }}>Atributos</h3>
        <div className="grid-2">
          {ATTRIBUTES.map(({ key, label }) => (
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
    </main>
  );
}
