import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const VALID_PRIORITIES = ["HIGH", "MEDIUM", "LOW"];

async function getOwnedItem(token: string, itemId: string) {
  const participant = await prisma.participant.findUnique({ where: { token } });
  if (!participant) return { error: "Invalid link" as const, status: 404 as const };

  const item = await prisma.wishlistItem.findUnique({ where: { id: itemId } });
  if (!item || item.participantId !== participant.id) {
    return { error: "Item not found" as const, status: 404 as const };
  }

  return { participant, item };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ token: string; itemId: string }> },
) {
  const { token, itemId } = await params;
  const owned = await getOwnedItem(token, itemId);
  if ("error" in owned) {
    return NextResponse.json({ error: owned.error }, { status: owned.status });
  }

  const body = await request.json();
  const data: Record<string, unknown> = {};

  if (typeof body?.title === "string" && body.title.trim()) data.title = body.title.trim();
  if (typeof body?.link === "string") data.link = body.link.trim() || null;
  if (typeof body?.price === "string") data.price = body.price.trim() || null;
  if (VALID_PRIORITIES.includes(body?.priority)) {
    const siblings = await prisma.wishlistItem.findMany({
      where: { participantId: owned.participant.id, id: { not: itemId } },
    });
    if (siblings.some((item) => item.priority === body.priority)) {
      return NextResponse.json({ error: "Ese rango ya está en uso" }, { status: 400 });
    }
    data.priority = body.priority;
  }

  const item = await prisma.wishlistItem.update({ where: { id: itemId }, data });
  return NextResponse.json({ item });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string; itemId: string }> },
) {
  const { token, itemId } = await params;
  const owned = await getOwnedItem(token, itemId);
  if ("error" in owned) {
    return NextResponse.json({ error: owned.error }, { status: owned.status });
  }

  await prisma.wishlistItem.delete({ where: { id: itemId } });
  return NextResponse.json({ ok: true });
}
