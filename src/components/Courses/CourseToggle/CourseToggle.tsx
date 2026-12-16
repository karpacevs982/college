"use client";
import { Button } from "@/components/ui/button";
import { GraduationCap, Award } from "lucide-react";

const options = [
  { value: "fmb", label: "Фаховий молодший бакалавр", icon: GraduationCap, short: "ФМБ" },
  { value: "bachelor", label: "Бакалавр", icon: Award, short: "Бакалавр" },
];

export default function CourseToggle({
  current,
  onSelect,
}: {
  current: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-full border border-border/70 bg-muted/70 p-1.5 shadow-xs backdrop-blur-sm">
      {options.map(({ value, label, icon: Icon, short }) => {
        const isActive = value === current;
        return (
          <Button
            key={value}
            variant="ghost"
            className={`
              cursor-pointer rounded-full px-5 py-2 text-sm font-medium transition-all duration-200
              ${isActive
                ? "bg-blue-600 text-white shadow-sm hover:bg-blue-600 hover:text-white dark:bg-blue-500"
                : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
              }
            `}
            onClick={() => onSelect(value)}
          >
            <Icon className="mr-2 h-4 w-4" />
            <span className="hidden sm:inline">{label}</span>
            <span className="sm:hidden">{short}</span>
          </Button>
        );
      })}
    </div>
  );
}
