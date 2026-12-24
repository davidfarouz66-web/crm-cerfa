import Image from "next/image";
import signature from "@/public/trouma-signature.png";

export default function BrandMark({ width = 186 }: { width?: number }) {
  return (
    <Image
      src={signature}
      alt="Trouma Pro"
      width={width}
      height={Math.round(width / 3)}
      loading="eager"
      className="block h-auto max-w-full object-contain"
    />
  );
}
