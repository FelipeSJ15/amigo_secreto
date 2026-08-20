"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BASE_PATH } from "@/lib/basePath";
import { addMyGroup, getMyGroups, type MyGroup } from "@/lib/myGroups";

export default function CreateGroupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [participants, setParticipants] = useState(["", "", ""]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [myGroups, setMyGroups] = useState<MyGroup[]>([]);

  useEffect(() => {
    // Reading localStorage can only happen after mount; this necessarily
    // diverges from the server-rendered (empty) markup on first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMyGroups(getMyGroups());
  }, []);

  function updateParticipant(index: number, value: string) {
    setParticipants((prev) => prev.map((p, i) => (i === index ? value : p)));
  }

  function addParticipant() {
    setParticipants((prev) => [...prev, ""]);
  }

  function removeParticipant(index: number) {
    setParticipants((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const participantNames = participants.map((p) => p.trim()).filter(Boolean);
    if (!name.trim()) {
      setError("Ponle un nombre al evento");
      return;
    }
    if (participantNames.length === 0) {
      setError("Agrega al menos un participante");
      return;
    }

    setSubmitting(true);
    const res = await fetch(`${BASE_PATH}/api/groups`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), participantNames }),
    });
    setSubmitting(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body?.error ?? "Algo salió mal, intenta de nuevo");
      return;
    }

    const { group } = await res.json();
    addMyGroup({ id: group.id, name: group.name, createdAt: group.createdAt });
    router.push(`/admin/${group.id}`);
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="text-4xl">🎮</span>
        <h1 className="font-pixel text-xl leading-relaxed text-accent-cyan drop-shadow-[0_0_10px_rgba(34,240,255,0.6)]">
          AMIGO SECRETO
        </h1>
        <p className="text-sm text-foreground/70">
          Crea tu grupo, agrega jugadores y sortea. Cada quien arma su wishlist.
        </p>
      </div>

      {myGroups.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-pixel text-[10px] text-accent-yellow">MIS GRUPOS</h2>
          <div className="flex flex-col gap-2">
            {myGroups.map((g) => (
              <a
                key={g.id}
                href={`${BASE_PATH}/admin/${g.id}`}
                className="flex items-center justify-between border-2 border-border-hard bg-surface px-3 py-2 text-sm shadow-[3px_3px_0_#000] transition active:translate-x-0.5 active:translate-y-0.5"
              >
                <span>{g.name}</span>
                <span className="font-pixel text-[9px] text-accent-cyan">ADMIN ▸</span>
              </a>
            ))}
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-6 border-4 border-border-hard bg-surface p-5 shadow-[6px_6px_0_#000] sm:p-6"
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="name" className="font-pixel text-[10px] text-accent-yellow">
            NOMBRE DEL EVENTO
          </label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Navidad 2026"
            className="border-2 border-border-hard bg-surface-alt px-3 py-2 text-foreground placeholder:text-foreground/40 focus:outline-none focus:ring-2 focus:ring-accent-cyan"
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="font-pixel text-[10px] text-accent-yellow">JUGADORES</span>
          {participants.map((participant, index) => (
            <div key={index} className="flex items-center gap-2">
              <span className="font-pixel text-[9px] text-accent-magenta">
                P{index + 1}
              </span>
              <input
                value={participant}
                onChange={(e) => updateParticipant(index, e.target.value)}
                placeholder={`Jugador ${index + 1}`}
                className="flex-1 border-2 border-border-hard bg-surface-alt px-3 py-2 text-foreground placeholder:text-foreground/40 focus:outline-none focus:ring-2 focus:ring-accent-cyan"
              />
              {participants.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeParticipant(index)}
                  className="border-2 border-border-hard px-3 py-2 text-sm text-foreground/70 transition active:translate-x-0.5 active:translate-y-0.5"
                  aria-label={`Quitar jugador ${index + 1}`}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={addParticipant}
            className="self-start font-pixel text-[10px] text-accent-cyan hover:underline"
          >
            + AGREGAR JUGADOR
          </button>
        </div>

        {error && <p className="text-sm text-accent-magenta">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="border-2 border-border-hard bg-accent-yellow px-4 py-3 font-pixel text-[11px] text-[#0d0221] shadow-[4px_4px_0_#000] transition active:translate-x-1 active:translate-y-1 active:shadow-none disabled:opacity-50"
        >
          {submitting ? "CARGANDO..." : "INSERT COIN ▸ CREAR GRUPO"}
        </button>
      </form>
    </div>
  );
}
