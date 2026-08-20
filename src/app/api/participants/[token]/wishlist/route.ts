import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const VALID_PRIORITIES = ["HIGH", "MEDIUM", "LOW"];
const MAX_WISHLIST_ITEMS = 3;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const body = await request.json();

  const title: string = body?.title?.trim();
  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  if (!VALID_PRIORITIES.includes(body?.priority)) {
    return NextResponse.json({ error: "Elegí un rango válido (1, 2 o 3)" }, { status: 400 });
  }
  const priority = body.priority;
  const link: string | null = body?.link?.trim() || null;
  const price: string | null = body?.price?.trim() || null;

  const participant = await prisma.participant.findUnique({
    where: { token },
    include: { wishlistItems: true },
  });
  if (!participant) {
    return NextResponse.json({ error: "Invalid link" }, { status: 404 });
  }

  if (participant.wishlistItems.length >= MAX_WISHLIST_ITEMS) {
    return NextResponse.json(
      { error: "Ya tienes tu top 3 completo" },
      { status: 400 },
    );
  }

  if (participant.wishlistItems.some((item) => item.priority === priority)) {
    return NextResponse.json({ error: "Ese rango ya está en uso" }, { status: 400 });
  }

  const item = await prisma.wishlistItem.create({
    data: {
      title,
      link,
      price,
      priority,
      participantId: participant.id,
    },
  });

  return NextResponse.json({ item }, { status: 201 });
}
