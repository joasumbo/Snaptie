import { Brain, Briefcase, Compass, Eye, Fingerprint, Heart, Lightbulb, Moon, Smile, Users } from "lucide-react";

// Um ícone de linha por área (renderizado aqui, nunca passado como prop).
export function IconeArea({ id, className }: { id: number; className?: string }) {
  const p = { className, strokeWidth: 1.75, "aria-hidden": true } as const;
  switch (id) {
    case 1:
      return <Fingerprint {...p} />;
    case 2:
      return <Compass {...p} />;
    case 3:
      return <Smile {...p} />;
    case 4:
      return <Heart {...p} />;
    case 5:
      return <Users {...p} />;
    case 6:
      return <Lightbulb {...p} />;
    case 7:
      return <Brain {...p} />;
    case 8:
      return <Briefcase {...p} />;
    case 9:
      return <Moon {...p} />;
    default:
      return <Eye {...p} />;
  }
}
