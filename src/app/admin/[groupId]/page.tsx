"use client";

import { use, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { BASE_PATH } from "@/lib/basePath";

type Participant = {
  id: string;
  name: string;
  token: string;
  assignedToId: string | null;
};

type Group = {
  id: string;
  name: string;
  status: "DRAFT" | "DRAWN";
  participants: Participant[];
};

const AVATAR_COLORS = ["bg-accent-magenta", "bg-accent-cyan", "bg-accent-yellow"];

async function fetchGroup(groupId: string): Promise<Group> {
  const res = await fetch(`${BASE_PATH}/api/groups/${groupId}`);
  if (!res.ok) {
    throw new Error("Grupo no encontrado");
  }
  const { group } = await res.json();
  return group;
}

const SPIN_DURATION_MS = 1500;
const SPIN_TICK_MS = 90;

function fireConfetti() {
  confetti({
    particleCount: 120,
    spread: 80,
    origin: { y: 0.6 },
    colors: ["#ff2e9a", "#22f0ff", "#ffe94f"],
  });
}

export default function AdminPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = use(params);
  const [group, setGroup] = useState<Group | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [rollingName, setRollingName] = useState<string | null>(null);
  const [origin] = useState(() => (typeof window !== "undefined" ? window.location.origin : ""));
  const spinIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchGroup(groupId)
      .then((loaded) => {
        if (!cancelled) setGroup(loaded);
      })
      .catch(() => {
        if (!cancelled) setError("Grupo no encontrado");
      });
    return () => {
      cancelled = true;
    };
  }, [groupId]);

  useEffect(() => {
    return () => {
      if (spinIntervalRef.current) clearInterval(spinIntervalRef.current);
    };
  }, []);

  async function handleDraw() {
    if (!group) return;
    setDrawing(true);
    setError(null);

    const names = group.participants.map((p) => p.name);
    spinIntervalRef.current = setInterval(() => {
      setRollingName(names[Math.floor(Math.random() * names.length)]);
    }, SPIN_TICK_MS);

    const [res] = await Promise.all([
      fetch(`${BASE_PATH}/api/groups/${groupId}/draw`, { method: "POST" }),
      new Promise((resolve) => setTimeout(resolve, SPIN_DURATION_MS)),
    ]);

    if (spinIntervalRef.current) clearInterval(spinIntervalRef.current);
    setRollingName(null);
    setDrawing(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body?.error ?? "No se pudo sortear");
      return;
    }
    const { group: updatedGroup } = await res.json();
    setGroup(updatedGroup);
    fireConfetti();
  }

  if (error && !group) {
    return <p className="font-pixel text-xs text-accent-magenta">{error}</p>;
  }
  if (!group) {
    return <p className="font-pixel text-xs text-foreground/60">CARGANDO...</p>;
  }

  const canDraw = group.participants.length >= 3;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-pixel text-lg text-accent-yellow drop-shadow-[0_0_8px_rgba(255,233,79,0.5)]">
          {group.name}
        </h1>
        <p className="mt-2 text-sm text-foreground/70">
          {group.status === "DRAWN" ? "✅ SORTEO REALIZADO" : "AÚN SIN SORTEAR"}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="font-pixel text-[10px] text-accent-cyan">ROSTER</h2>
        <p className="text-xs text-foreground/60">
          Copia y comparte cada link con la persona correspondiente.
        </p>
        <div className="flex flex-col gap-2">
          {group.participants.map((p, index) => {
            const link = origin
              ? `${origin}${BASE_PATH}/g/${p.token}`
              : `${BASE_PATH}/g/${p.token}`;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 border-2 border-border-hard bg-surface px-3 py-2 shadow-[3px_3px_0_#000]"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-8 w-8 items-center justify-center border-2 border-border-hard font-pixel text-[10px] text-[#0d0221] ${AVATAR_COLORS[index % AVATAR_COLORS.length]}`}
                  >
                    {p.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-sm font-medium">{p.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <code className="max-w-[160px] truncate text-xs text-foreground/50">{link}</code>
                  <button
                    onClick={() => navigator.clipboard.writeText(link)}
                    className="border-2 border-border-hard bg-surface-alt px-2 py-1 text-xs transition active:translate-x-0.5 active:translate-y-0.5"
                  >
                    Copiar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {error && <p className="text-sm text-accent-magenta">{error}</p>}

      {drawing && rollingName && (
        <div className="border-2 border-border-hard bg-surface-alt px-4 py-3 text-center font-pixel text-sm text-accent-cyan">
          {rollingName}
        </div>
      )}

      <button
        onClick={handleDraw}
        disabled={!canDraw || drawing}
        className="self-start border-2 border-border-hard bg-accent-yellow px-5 py-3 font-pixel text-[11px] text-[#0d0221] shadow-[4px_4px_0_#000] transition active:translate-x-1 active:translate-y-1 active:shadow-none disabled:opacity-50"
      >
        {drawing
          ? "SORTEANDO..."
          : group.status === "DRAWN"
            ? "RE-ROLL 🎲"
            : "SORTEAR ▸"}
      </button>
      {!canDraw && (
        <p className="text-xs text-foreground/60">Se necesitan al menos 3 participantes para sortear.</p>
      )}
    </div>
  );
}
