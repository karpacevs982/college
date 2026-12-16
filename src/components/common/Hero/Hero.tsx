"use client";

import { useRef } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import useParallax from "@/hooks/useParallax";
import Link from "next/link";
import { ArrowRight, Phone, Plane } from "lucide-react";

interface HeroProps {
  imgPath: string;
}

const highlights = [
  { value: "з 1951", label: "Року готуємо авіафахівців" },
  { value: "Part-147", label: "Сертифікована підготовка" },
  { value: "Бюджет", label: "Державні місця та стипендії" },
  { value: "Онлайн + база", label: "Теорія та жива практика" },
];

const Hero = ({ imgPath }: HeroProps) => {
  const bgRef = useRef<HTMLDivElement>(null);
  const { offsetY } = useParallax(bgRef);

  return (
    <section className="relative overflow-hidden p-0">
      {/* Background Image with Rich Gradient Overlay */}
      <div
        ref={bgRef}
        className="absolute inset-0 z-0 will-change-transform"
        style={{
          transform: `translateY(${offsetY}px)`,
        }}
      >
        <Image
          src={imgPath || "/placeholder.svg"}
          alt="Aviation students with aircraft"
          fill
          className="object-cover scale-105 transition-transform duration-100"
          priority
          quality={100}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-900/55 to-slate-950/90" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.18),transparent_60%)]" />
      </div>

      <div className="container relative z-10 mx-auto flex flex-col items-center justify-center px-4 pt-24 pb-14 text-center md:pt-36 md:pb-20 lg:pt-44 lg:pb-24">
        <div className="flex max-w-3xl flex-col items-center text-center">
          <h1 className="text-base font-medium leading-relaxed text-slate-100/95 sm:text-lg md:text-xl">
            Криворізький фаховий коледж
            <br />
            Національного університету «Київський авіаційний інститут»
          </h1>
          <div className="my-3.5 h-px w-28 bg-gradient-to-r from-transparent via-sky-300/80 to-transparent sm:w-44" />
          <p className="text-sm font-normal leading-relaxed tracking-wide text-sky-100/80 sm:text-base md:text-lg">
            Kryvyi Rih Professional College
            <br />
            of National University «Kyiv Aviation Institute»
          </p>
        </div>

        <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:gap-4">
          <Button
            asChild
            size="lg"
            className="h-12 rounded-xl bg-blue-600 px-7 text-base font-semibold text-white shadow-lg shadow-blue-600/30 transition-all hover:-translate-y-0.5 hover:bg-blue-500"
          >
            <Link href="/about-us" className="inline-flex items-center gap-2">
              Дізнатися більше
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>

          <Button
            asChild
            size="lg"
            variant="outline"
            className="h-12 rounded-xl border-white/35 bg-white/10 px-7 text-base font-semibold text-white backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-white hover:bg-white hover:text-slate-900"
          >
            <Link href="/contacts" className="inline-flex items-center gap-2">
              <Phone className="h-4 w-4" />
              Контакти
            </Link>
          </Button>
        </div>

        {/* Bottom Glassmorphism Highlights Strip */}
        <div className="mt-14 grid w-full max-w-4xl grid-cols-2 gap-3 md:mt-20 md:grid-cols-4 md:gap-4">
          {highlights.map((item) => (
            <div
              key={item.value}
              className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 text-left backdrop-blur-md transition-colors hover:bg-white/15"
            >
              <div className="text-base font-bold text-white sm:text-lg">
                {item.value}
              </div>
              <div className="mt-0.5 text-xs leading-snug text-slate-200/85">
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Hero;
