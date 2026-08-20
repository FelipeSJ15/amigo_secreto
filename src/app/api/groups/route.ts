import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const name: string = body?.name?.trim();
  const participantNames: string[] = Array.isArray(body?.participantNames)
    ? body.participantNames.map((n: string) => n.trim()).filter(Boolean)
    : [];

  if (!name) {
    return NextResponse.json({ error: "Group name is required" }, { status: 400 });
  }
  if (participantNames.length === 0) {
    return NextResponse.json({ error: "At least one participant is required" }, { status: 400 });
  }

  const group = await prisma.group.create({
    data: {
      name,
      participants: {
        create: participantNames.map((participantName) => ({ name: participantName })),
      },
    },
    include: { participants: true },
  });

  return NextResponse.json({ group }, { status: 201 });
}
