"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FloatingPanel } from "@/components/FloatingPanel";
import { GiftIcon } from "@/components/SessionIcons";

export type GiftCharacterOption = {
  id: string;
  name: string;
};

export function SessionGiftControls({ campaignCharacters }: { campaignCharacters: GiftCharacterOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<{ x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [targetCharacterId, setTargetCharacterId] = useState(campaignCharacters[0]?.id ?? "");
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [weight, setWeight] = useState(0);
  const [category, setCategory] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  function toggle() {
    setOpen((prev) => {
      if (prev) return null;
      return { x: Math.max(0, window.innerWidth / 2 - 170), y: Math.max(0, window.innerHeight / 2 - 160) };
    });
  }

  async function handleSend() {
    if (!targetCharacterId || !itemName.trim()) return;
    setBusy(true);
    const formData = new FormData();
    formData.set("name", itemName.trim());
    formData.set("quantity", String(quantity));
    formData.set("weight", String(weight));
    formData.set("category", category);
    const file = fileInputRef.current?.files?.[0];
    if (file) formData.set("file", file);

    await fetch(`/api/characters/${targetCharacterId}/inventory/gift`, {
      method: "POST",
      body: formData,
    });

    setBusy(false);
    setItemName("");
    setQuantity(1);
    setWeight(0);
    setCategory("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    router.refresh();
  }

  return (
    <>
      <button className="icon-btn" title="Mandar item" onClick={toggle}>
        <GiftIcon />
      </button>

      {open && (
        <FloatingPanel title="Mandar item" initialPosition={open} onClose={() => setOpen(null)}>
          {campaignCharacters.length === 0 ? (
            <p className="muted">Nenhum personagem nessa campanha ainda.</p>
          ) : (
            <>
              <div className="field">
                <label htmlFor="giftTarget">Pra quem</label>
                <select
                  className="input"
                  id="giftTarget"
                  value={targetCharacterId}
                  disabled={busy}
                  onChange={(e) => setTargetCharacterId(e.target.value)}
                >
                  {campaignCharacters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="giftItemName">Item</label>
                <input
                  className="input"
                  id="giftItemName"
                  placeholder="Ex: Bilhete misterioso"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                />
              </div>

              <div className="row" style={{ gap: "0.35rem" }}>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="giftQuantity">Qtd</label>
                  <input
                    className="input input-sm"
                    id="giftQuantity"
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                  />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="giftWeight">Peso</label>
                  <input
                    className="input input-sm"
                    id="giftWeight"
                    type="number"
                    min={0}
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                  />
                </div>
                <div className="field" style={{ flex: 1.4 }}>
                  <label htmlFor="giftCategory">Categoria</label>
                  <input
                    className="input input-sm"
                    id="giftCategory"
                    placeholder="Opcional"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="giftImage">Imagem (opcional)</label>
                <input
                  className="input"
                  id="giftImage"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  ref={fileInputRef}
                  disabled={busy}
                />
              </div>

              <button
                type="button"
                className="button button-sm"
                disabled={busy || !targetCharacterId || !itemName.trim()}
                onClick={handleSend}
                style={{ marginTop: "0.5rem" }}
              >
                Enviar
              </button>
            </>
          )}
        </FloatingPanel>
      )}
    </>
  );
}
