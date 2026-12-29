import { useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const themes = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

export default function ThemeMenu() {
  const [theme, setTheme] = useState(() =>
    typeof document === "undefined" ? "system" : document.documentElement.dataset.theme ?? "system"
  );

  function selectTheme(value: string) {
    setTheme(value);
    document.documentElement.dataset.theme = value;
    window.dispatchEvent(new Event("uniso:theme"));
    try {
      localStorage.setItem("uniso-theme", value);
    } catch {
      return;
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11" aria-label="Change theme" title="Change theme">
          <Sun aria-hidden="true" className="dark:hidden" />
          <Moon aria-hidden="true" className="hidden dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={selectTheme}>
          {themes.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem value={value} key={value} className="min-h-11 gap-2">
              <Icon aria-hidden="true" className="size-4" /> {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}