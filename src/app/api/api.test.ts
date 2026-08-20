import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import type { NextRequest } from "next/server";

const testDbPath = path.resolve(__dirname, "../../../prisma/test.db");
process.env.DATABASE_URL = `file:${testDbPath}`;

beforeAll(() => {
  if (fs.existsSync(testDbPath)) fs.rmSync(testDbPath);
  execSync("npx prisma migrate deploy", {
    cwd: path.resolve(__dirname, "../../.."),
    env: { ...process.env, DATABASE_URL: `file:${testDbPath}` },
    stdio: "ignore",
  });
});

const { prisma } = await import("@/lib/db");

afterAll(async () => {
  await prisma.$disconnect();
  try {
    if (fs.existsSync(testDbPath)) fs.rmSync(testDbPath);
  } catch {
    // Windows may keep a brief file lock after disconnect; leftover test.db is harmless.
  }
});
const { POST: createGroup } = await import("./groups/route");
const { GET: getGroup } = await import("./groups/[groupId]/route");
const { POST: drawGroup } = await import("./groups/[groupId]/draw/route");
const { GET: getParticipant } = await import("./participants/[token]/route");
const { POST: addWishlistItem } = await import("./participants/[token]/wishlist/route");
const {
  PATCH: updateWishlistItem,
  DELETE: deleteWishlistItem,
} = await import("./participants/[token]/wishlist/[itemId]/route");

beforeEach(async () => {
  await prisma.wishlistItem.deleteMany();
  await prisma.participant.updateMany({ data: { assignedToId: null } });
  await prisma.participant.deleteMany();
  await prisma.group.deleteMany();
});

function jsonRequest(body: unknown): NextRequest {
  return new Request("http://localhost/api/test", {
    method: "POST",
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

function getRequest(): NextRequest {
  return new Request("http://localhost") as unknown as NextRequest;
}

describe("groups API", () => {
  it("creates a group with participants and unique tokens", async () => {
    const res = await createGroup(
      jsonRequest({ name: "Navidad 2026", participantNames: ["Ana", "Beto", "Caro"] }),
    );
    expect(res.status).toBe(201);
    const { group } = await res.json();
    expect(group.name).toBe("Navidad 2026");
    expect(group.status).toBe("DRAFT");
    expect(group.participants).toHaveLength(3);
    const tokens = new Set(group.participants.map((p: { token: string }) => p.token));
    expect(tokens.size).toBe(3);
  });

  it("rejects a group without participants", async () => {
    const res = await createGroup(jsonRequest({ name: "Vacío", participantNames: [] }));
    expect(res.status).toBe(400);
  });

  it("blocks drawing with fewer than 3 participants", async () => {
    const createRes = await createGroup(
      jsonRequest({ name: "Chico", participantNames: ["Ana", "Beto"] }),
    );
    const { group } = await createRes.json();

    const drawRes = await drawGroup(jsonRequest({}), {
      params: Promise.resolve({ groupId: group.id }),
    });
    expect(drawRes.status).toBe(400);
  });

  it("draws names so nobody is assigned to themselves and participants only see their own assignment", async () => {
    const createRes = await createGroup(
      jsonRequest({ name: "Amigos", participantNames: ["Ana", "Beto", "Caro", "Dani"] }),
    );
    const { group } = await createRes.json();

    const drawRes = await drawGroup(jsonRequest({}), {
      params: Promise.resolve({ groupId: group.id }),
    });
    expect(drawRes.status).toBe(200);
    const { group: drawnGroup } = await drawRes.json();
    expect(drawnGroup.status).toBe("DRAWN");

    for (const participant of drawnGroup.participants) {
      expect(participant.assignedToId).not.toBe(participant.id);
    }

    const ana = drawnGroup.participants.find(
      (p: { name: string }) => p.name === "Ana",
    );
    const viewRes = await getParticipant(getRequest(), {
      params: Promise.resolve({ token: ana.token }),
    });
    const { participant } = await viewRes.json();
    expect(participant.assignedTo).not.toBeNull();
    expect(participant.assignedTo.id).not.toBe(participant.id);
  });

  it("returns 404 for an unknown group id", async () => {
    const res = await getGroup(getRequest(), {
      params: Promise.resolve({ groupId: "does-not-exist" }),
    });
    expect(res.status).toBe(404);
  });
});

describe("participant + wishlist API", () => {
  it("returns 404 for an invalid token", async () => {
    const res = await getParticipant(getRequest(), {
      params: Promise.resolve({ token: "bad-token" }),
    });
    expect(res.status).toBe(404);
  });

  it("supports full wishlist CRUD scoped to the owning participant", async () => {
    const createRes = await createGroup(
      jsonRequest({ name: "CRUD", participantNames: ["Ana", "Beto", "Caro"] }),
    );
    const { group } = await createRes.json();
    const ana = group.participants.find((p: { name: string }) => p.name === "Ana");
    const beto = group.participants.find((p: { name: string }) => p.name === "Beto");

    const createItemRes = await addWishlistItem(
      jsonRequest({ title: "Libro", link: "https://example.com", price: "20", priority: "HIGH" }),
      { params: Promise.resolve({ token: ana.token }) },
    );
    expect(createItemRes.status).toBe(201);
    const { item } = await createItemRes.json();
    expect(item.title).toBe("Libro");

    const updateRes = await updateWishlistItem(jsonRequest({ title: "Libro nuevo" }), {
      params: Promise.resolve({ token: ana.token, itemId: item.id }),
    });
    expect(updateRes.status).toBe(200);
    const { item: updatedItem } = await updateRes.json();
    expect(updatedItem.title).toBe("Libro nuevo");

    const stolenUpdateRes = await updateWishlistItem(jsonRequest({ title: "Hackeado" }), {
      params: Promise.resolve({ token: beto.token, itemId: item.id }),
    });
    expect(stolenUpdateRes.status).toBe(404);

    const deleteRes = await deleteWishlistItem(getRequest(), {
      params: Promise.resolve({ token: ana.token, itemId: item.id }),
    });
    expect(deleteRes.status).toBe(200);

    const finalView = await getParticipant(getRequest(), {
      params: Promise.resolve({ token: ana.token }),
    });
    const { participant } = await finalView.json();
    expect(participant.wishlistItems).toHaveLength(0);
  });

  it("caps the wishlist at 3 items with unique priorities", async () => {
    const createRes = await createGroup(
      jsonRequest({ name: "Top3", participantNames: ["Ana", "Beto", "Caro"] }),
    );
    const { group } = await createRes.json();
    const ana = group.participants.find((p: { name: string }) => p.name === "Ana");

    const dup = await addWishlistItem(jsonRequest({ title: "Uno", priority: "HIGH" }), {
      params: Promise.resolve({ token: ana.token }),
    });
    expect(dup.status).toBe(201);

    const dupPriority = await addWishlistItem(
      jsonRequest({ title: "Otro", priority: "HIGH" }),
      { params: Promise.resolve({ token: ana.token }) },
    );
    expect(dupPriority.status).toBe(400);

    await addWishlistItem(jsonRequest({ title: "Dos", priority: "MEDIUM" }), {
      params: Promise.resolve({ token: ana.token }),
    });
    await addWishlistItem(jsonRequest({ title: "Tres", priority: "LOW" }), {
      params: Promise.resolve({ token: ana.token }),
    });

    const fourth = await addWishlistItem(
      jsonRequest({ title: "Cuatro", priority: "HIGH" }),
      { params: Promise.resolve({ token: ana.token }) },
    );
    expect(fourth.status).toBe(400);

    const view = await getParticipant(getRequest(), {
      params: Promise.resolve({ token: ana.token }),
    });
    const { participant } = await view.json();
    expect(participant.wishlistItems).toHaveLength(3);
  });
});
