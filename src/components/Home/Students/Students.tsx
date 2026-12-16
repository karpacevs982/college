import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Quote, Users } from "lucide-react";

const testimonials = [
  {
    name: "Іван Тараненко",
    initials: "ІТ",
    role: "Авіаелектронік",
    gradient: "from-blue-600 to-sky-500",
    quote:
      "Навчання на практиці та зв'язки з промисловістю в коледжі дозволили мені перейти до роботи моєї мрії.",
  },
  {
    name: "Олександр Мазур",
    initials: "ОМ",
    role: "IT-спеціаліст",
    gradient: "from-indigo-600 to-blue-500",
    quote:
      "Технічні знання та практичний досвід, які я отримав, дали мені конкурентну перевагу на ринку праці.",
  },
  {
    name: "Олена Сидоровчук",
    initials: "ОС",
    role: "Менеджер авіаційних операцій",
    gradient: "from-sky-600 to-cyan-500",
    quote:
      "Програма керування авіацією надала мені навички та впевненість для успішного керування авіаційними операціями.",
  },
];

const Students = () => {
  return (
    <section className="bg-muted/30 py-16 md:py-24">
      <div className="container mx-auto space-y-12 px-4">
        <div className="flex flex-col items-center space-y-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-300">
            <Users className="h-4 w-4" />
            <span>Випускники</span>
          </div>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            Історії успіху наших випускників
          </h2>
          <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
            Наші випускники знайшли собі роботу в найбільших авіакомпаніях та
            організаціях по всьому світу.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((testimonial) => (
            <Card
              key={testimonial.name}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-border/70 transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-500/5 dark:hover:border-blue-700/60"
            >
              <CardHeader className="space-y-4 pb-2">
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${testimonial.gradient} text-lg font-bold text-white shadow-md`}
                  >
                    {testimonial.initials}
                  </div>
                  <Quote className="h-8 w-8 text-blue-500/15 transition-colors group-hover:text-blue-500/30" />
                </div>
                <div>
                  <CardTitle className="text-lg">{testimonial.name}</CardTitle>
                  <CardDescription className="text-sm font-medium text-blue-600 dark:text-blue-400">
                    {testimonial.role}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="pt-2">
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  «{testimonial.quote}»
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Students;
