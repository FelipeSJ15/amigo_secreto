import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { drawNames } from "@/lib/draw";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> },
) {
  const { groupId } = await params;

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: { participants: true },
  });

  if (!group) {
    return NextResponse.json({ error: "Group not found" }, { status: 404 });
  }

  if (group.participants.length < 3) {
    return NextResponse.json(
      { error: "At least 3 participants are required to draw" },
      { status: 400 },
    );
  }

  const assignment = drawNames(group.participants.map((p) => p.id));

  await prisma.$transaction([
    ...group.participants.map((p) =>
      prisma.participant.update({
        where: { id: p.id },
        data: { assignedToId: null },
      }),
    ),
    ...Object.entries(assignment).map(([giverId, recipientId]) =>
      prisma.participant.update({
        where: { id: giverId },
        data: { assignedToId: recipientId },
      }),
    ),
    prisma.group.update({
      where: { id: groupId },
      data: { status: "DRAWN" },
    }),
  ]);

  const updatedGroup = await prisma.group.findUnique({
    where: { id: groupId },
    include: { participants: { orderBy: { name: "asc" } } },
  });

  return NextResponse.json({ group: updatedGroup });
}
