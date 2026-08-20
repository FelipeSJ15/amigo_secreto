import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const VALID_PRIORITIES = ["HIGH", "MEDIUM", "LOW"];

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

  const priority = VALID_PRIORITIES.includes(body?.priority) ? body.priority : "MEDIUM";
  const link: string | null = body?.link?.trim() || null;
  const price: string | null = body?.price?.trim() || null;

  const participant = await prisma.participant.findUnique({ where: { token } });
  if (!participant) {
    return NextResponse.json({ error: "Invalid link" }, { status: 404 });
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
