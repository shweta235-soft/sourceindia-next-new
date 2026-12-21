import type { NextRequest } from "next/server";
import { removeSellerImage } from "@/lib/localBulk189ProductWrites";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; imageId: string }> },
) {
  const { id, imageId } = await params;
  return removeSellerImage(request, id, imageId);
}
