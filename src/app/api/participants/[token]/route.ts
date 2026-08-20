import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const participant = await prisma.participant.findUnique({
    where: { token },
    include: {
      group: true,
      wishlistItems: { orderBy: { createdAt: "asc" } },
      assignedTo: {
        include: { wishlistItems: { orderBy: { createdAt: "asc" } } },
      },
    },
  });

  if (!participant) {
    return NextResponse.json({ error: "Invalid link" }, { status: 404 });
  }

  return NextResponse.json({ participant });
}
