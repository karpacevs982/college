import { Button } from "@/components/ui/button";
import { CheckCircle2, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const Benefits = () => {
  return (
    <section className="bg-background py-16 md:py-24">
      <div className="container mx-auto px-4">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="flex flex-col justify-center space-y-5">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-300">
              <MapPin className="h-4 w-4" />
              <span>Навчальний процес</span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.5rem] lg:leading-tight">
              Авіаційна освіта, <br /> яка не зупиняється
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground">
              Попри часткове знищення інфраструктури внаслідок ракетного удару,
              коледж продовжує підготовку авіаційних фахівців. Ми поєднуємо
              дистанційне навчання з практикою на авіаційно-технічній базі,
              забезпечуючи студентам гідну освіту навіть у надскладних умовах.
            </p>

            <ul className="space-y-3 pt-1">
              {[
                "Онлайн-навчання через Google Classroom та цифрові ресурси",
                "Практика на авіаційній технічній базі коледжу",
                "Супровід досвідченими викладачами з багаторічним досвідом",
                "Підтримка студентів у воєнний час — стипендії, гнучкі умови",
                "Виховання незламного покоління авіаційних спеціалістів",
              ].map((item, index) => (
                <li key={index} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <span className="text-sm sm:text-base">{item}</span>
                </li>
              ))}
            </ul>

            <div className="pt-3">
              <Button
                asChild
                size="lg"
                className="cursor-pointer rounded-xl bg-blue-600 px-6 text-white shadow-md shadow-blue-600/20 hover:bg-blue-700"
              >
                <Link href="/about-us">Дізнатися більше</Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-4">
              <div
                className="group relative aspect-square overflow-hidden rounded-2xl border border-border/60 shadow-sm transition-shadow hover:shadow-lg"
                style={{ background: "#0D8044" }}
              >
                <Image
                  src="/google-class.png"
                  alt="Google Classroom"
                  fill
                  className="object-contain p-4 transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="group relative aspect-video overflow-hidden rounded-2xl border border-border/60 shadow-sm transition-shadow hover:shadow-lg">
                <Image
                  src="/avia-park.jpg"
                  alt="Технічна база"
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            </div>
            <div className="space-y-4 pt-8">
              <div className="group relative aspect-video overflow-hidden rounded-2xl border border-border/60 shadow-sm transition-shadow hover:shadow-lg">
                <Image
                  src="/part-147-logo.jpg"
                  alt="Part-147"
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="group relative aspect-square overflow-hidden rounded-2xl border border-border/60 shadow-sm transition-shadow hover:shadow-lg">
                <Image
                  src="/online-lab.png"
                  alt="Онлайн лабараторія"
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Benefits;
