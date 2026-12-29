import {prisma} from "@/lib/db";
import Link from "next/link";
import { CheckCircle2, Heart } from "lucide-react";

export default async function ThankYouPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
 const info=await prisma.lienPaiement.findUnique({where:{slug},select:{design:true}});
  return <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#ddf1ea_0,#f7f8f5_45%)] p-5"><div className="w-full max-w-md rounded-3xl border border-white bg-white p-8 text-center shadow-xl"><CheckCircle2 className="mx-auto text-emerald-500" size={58} /><h1 className="mt-5 text-3xl font-extrabold text-slate-950">Merci pour votre don !</h1><p className="mt-3 leading-relaxed text-slate-600">{(info?.design as {thanks?:string})?.thanks||"Votre générosité fait une vraie différence."}</p><Link className="block mt-4 font-bold text-teal-800" href="/espace-donateur">Mes reçus fiscaux</Link><div className="mx-auto my-6 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600"><Heart size={23} /></div><Link href={`/don/${slug}`} className="text-sm font-semibold text-brand-700 hover:underline">Retour à la page de don</Link></div></main>;
}
