import { Button } from "@/components/ui/button";
import { Mail, ArrowRight } from "lucide-react";
import Link from "next/link";
import React from "react";

const CTA = () => {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-sky-600 dark:from-slate-900 dark:via-blue-950 dark:to-slate-900">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.16),transparent_55%)]" />
      <div className="container relative mx-auto px-4">
        <div className="flex flex-col items-center space-y-6 py-16 text-center text-white md:py-20">
          <h2 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            Готові запустити свою авіаційну кар&apos;єру?
          </h2>
          <p className="max-w-[660px] text-base text-blue-50/90 sm:text-lg md:text-xl">
            Зараз відкрито набір на наступний семестр. Зробіть перший крок до
            своєї майбутньої авіаційної кар&apos;єри.
          </p>
          <div className="flex flex-col gap-3.5 pt-2 sm:flex-row">
            <Button
              asChild
              size="lg"
              className="h-12 cursor-pointer rounded-xl bg-white px-7 text-base font-semibold text-blue-700 shadow-lg transition-all hover:-translate-y-0.5 hover:bg-blue-50"
            >
              <a
                href="mailto:vstup.aviacollege@gmail.com"
                className="inline-flex items-center gap-2"
              >
                <Mail className="h-4 w-4" />
                Записатися
              </a>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-12 cursor-pointer rounded-xl border-white/35 bg-white/10 px-7 text-base font-semibold text-white backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-white hover:text-blue-700"
            >
              <Link href="/entrants" className="inline-flex items-center gap-2">
                Вступникам
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CTA;
