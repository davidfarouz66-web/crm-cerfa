import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
export default async function ShortLink({
  params,
  searchParams,
}: {
  params: Promise<{ alias: string }>;
  searchParams: Promise<{ a?: string }>;
}) {
  const { alias } = await params;
  const { a } = await searchParams;
  const gala = await prisma.gala.findUnique({
    where: { alias },
    select: { id: true },
  });
  if (!gala) notFound();
  redirect(
    "/campagnes/" + gala.id + "/don" + (a ? "?a=" + encodeURIComponent(a) : ""),
  );
}
