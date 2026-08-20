"use client";

import { use, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { BASE_PATH } from "@/lib/basePath";

type Priority = "HIGH" | "MEDIUM" | "LOW";

type WishlistItem = {
  id: string;
  title: string;
  link: string | null;
  price: string | null;
  priority: Priority;
};

type Participant = {
  id: string;
  name: string;
  token: string;
  group: { name: string; status: "DRAFT" | "DRAWN" };
  wishlistItems: WishlistItem[];
  assignedTo: (Pick<Participant, "id" | "name"> & { wishlistItems: WishlistItem[] }) | null;
};

const PRIORITY_ORDER: Priority[] = ["HIGH", "MEDIUM", "LOW"];

const PRIORITY_LABEL: Record<Priority, string> = {
  HIGH: "1",
  MEDIUM: "2",
  LOW: "3",
};

const PRIORITY_GEM: Record<Priority, string> = {
  HIGH: "bg-accent-magenta",
  MEDIUM: "bg-accent-yellow",
  LOW: "bg-accent-cyan",
};

const MAX_WISHLIST_ITEMS = 3;

function sortByPriority(items: WishlistItem[]): WishlistItem[] {
  return [...items].sort(
    (a, b) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority),
  );
}

async function fetchParticipant(token: string): Promise<Participant> {
  const res = await fetch(`${BASE_PATH}/api/participants/${token}`);
  if (!res.ok) {
    throw new Error("Invalid link");
  }
  const { participant } = await res.json();
  return participant;
}

function ItemCard({ item }: { item: WishlistItem; }) {
  return (
    <li className="flex items-center justify-between gap-3 border-2 border-border-hard bg-surface-alt p-3">
      <div className="flex items-center gap-3">
        <span
          className={`flex h-6 w-6 flex-shrink-0 items-center justify-center border border-black/40 font-pixel text-[9px] text-[#0d0221] ${PRIORITY_GEM[item.priority]}`}
          aria-label={`Rango ${PRIORITY_LABEL[item.priority]}`}
        >
          {PRIORITY_LABEL[item.priority]}
        </span>
        <div>
          <div className="text-sm font-medium">{item.title}</div>
          {item.link && (
            <a
              href={item.link}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-foreground/60 underline"
            >
              Ver link
            </a>
          )}
        </div>
      </div>
      {item.price && (
        <span className="font-pixel text-[10px] text-accent-cyan">${item.price}</span>
      )}
    </li>
  );
}

export default function ParticipantPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState({ title: "", link: "", price: "", priority: "MEDIUM" as Priority });
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const revealTriggeredRef = useRef(false);

  async function load() {
    try {
      const loaded = await fetchParticipant(token);
      setParticipant(loaded);
    } catch {
      setNotFound(true);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetchParticipant(token)
      .then((loaded) => {
        if (!cancelled) setParticipant(loaded);
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (
      participant?.group.status === "DRAWN" &&
      participant.assignedTo &&
      !revealTriggeredRef.current
    ) {
      revealTriggeredRef.current = true;
      const timer = setTimeout(() => {
        setRevealed(true);
        confetti({
          particleCount: 100,
          spread: 75,
          origin: { y: 0.4 },
          colors: ["#ff2e9a", "#22f0ff", "#ffe94f"],
        });
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [participant]);

  const usedPriorities = new Set(participant?.wishlistItems.map((item) => item.priority) ?? []);
  const availablePriorities = PRIORITY_ORDER.filter((p) => !usedPriorities.has(p));
  const selectedPriority = availablePriorities.includes(form.priority)
    ? form.priority
    : availablePriorities[0];

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.title.trim()) {
      setError("Ponle un nombre al regalo");
      return;
    }
    if (!selectedPriority) {
      setError("Ya tienes tu top 3 completo");
      return;
    }
    const res = await fetch(`${BASE_PATH}/api/participants/${token}/wishlist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, priority: selectedPriority }),
    });
    if (!res.ok) {
      setError("No se pudo agregar el ítem");
      return;
    }
    setForm({ title: "", link: "", price: "", priority: "MEDIUM" });
    load();
  }

  async function deleteItem(itemId: string) {
    await fetch(`${BASE_PATH}/api/participants/${token}/wishlist/${itemId}`, { method: "DELETE" });
    load();
  }

  if (notFound) {
    return (
      <div className="flex flex-col gap-2 border-4 border-border-hard bg-surface p-6 shadow-[6px_6px_0_#000]">
        <h1 className="font-pixel text-sm text-accent-magenta">LINK NO VÁLIDO</h1>
        <p className="text-sm text-foreground/70">
          Este link de amigo secreto no existe o ya no es válido.
        </p>
      </div>
    );
  }

  if (!participant) {
    return <p className="font-pixel text-xs text-foreground/60">CARGANDO...</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="font-pixel text-[9px] text-accent-cyan">{participant.group.name}</p>
        <h1 className="mt-2 text-2xl font-bold">Hola, {participant.name} 👋</h1>
      </div>

      {participant.group.status === "DRAWN" && participant.assignedTo && (
        <section
          className={`flex flex-col gap-3 border-4 border-border-hard p-5 shadow-[6px_6px_0_#000] ${
            revealed
              ? "animate-crt-flicker bg-gradient-to-br from-accent-magenta to-accent-cyan text-[#0d0221]"
              : "bg-surface"
          }`}
        >
          {!revealed ? (
            <h2 className="font-pixel text-sm text-foreground/60">🔒 ??? LOCKED</h2>
          ) : (
            <>
              <h2 className="font-pixel text-sm">
                🎯 TU AMIGO SECRETO ES: {participant.assignedTo.name.toUpperCase()}
              </h2>
              {participant.assignedTo.wishlistItems.length === 0 ? (
                <p className="text-sm">Todavía no agrega ítems a su wishlist.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {sortByPriority(participant.assignedTo.wishlistItems).map((item) => (
                    <ItemCard key={item.id} item={item} />
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-pixel text-[11px] text-accent-yellow">
          TU TOP {MAX_WISHLIST_ITEMS}
        </h2>
        {participant.wishlistItems.length === 0 ? (
          <p className="text-sm text-foreground/60">Aún no agregas ítems.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sortByPriority(participant.wishlistItems).map((item) => (
              <li key={item.id} className="flex items-center gap-2">
                <div className="flex-1">
                  <ItemCard item={item} />
                </div>
                <button
                  onClick={() => deleteItem(item.id)}
                  className="border-2 border-border-hard bg-surface px-2 py-1 text-xs transition active:translate-x-0.5 active:translate-y-0.5"
                >
                  Borrar
                </button>
              </li>
            ))}
          </ul>
        )}

        {availablePriorities.length === 0 ? (
          <p className="text-sm text-foreground/60">Ya tienes tu top {MAX_WISHLIST_ITEMS} completo 🏆</p>
        ) : (
          <form
            onSubmit={addItem}
            className="flex flex-col gap-2 border-2 border-border-hard bg-surface p-3"
          >
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Nombre del regalo"
              className="border-2 border-border-hard bg-surface-alt px-3 py-2 placeholder:text-foreground/40 focus:outline-none focus:ring-2 focus:ring-accent-cyan"
            />
            <div className="flex gap-2">
              <input
                value={form.link}
                onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))}
                placeholder="Link (opcional)"
                className="flex-1 border-2 border-border-hard bg-surface-alt px-3 py-2 placeholder:text-foreground/40 focus:outline-none focus:ring-2 focus:ring-accent-cyan"
              />
              <input
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="Precio (opcional)"
                className="w-28 border-2 border-border-hard bg-surface-alt px-3 py-2 placeholder:text-foreground/40 focus:outline-none focus:ring-2 focus:ring-accent-cyan"
              />
            </div>
            <select
              value={selectedPriority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as Priority }))}
              className="border-2 border-border-hard bg-surface-alt px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent-cyan"
            >
              {availablePriorities.map((p) => (
                <option key={p} value={p}>
                  Rango {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
            {error && <p className="text-sm text-accent-magenta">{error}</p>}
            <button
              type="submit"
              className="self-start border-2 border-border-hard bg-accent-cyan px-4 py-2 font-pixel text-[10px] text-[#0d0221] shadow-[3px_3px_0_#000] transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
            >
              AGREGAR
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
