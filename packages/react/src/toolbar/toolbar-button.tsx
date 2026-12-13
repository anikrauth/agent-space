import type { LucideIcon } from "lucide-react";
import { cn } from "../lib/cn";

type ToolbarButtonProps = {
  label: string;
  icon: LucideIcon;
  title?: string;
  pressed?: boolean;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
};

export function ToolbarButton({
  label,
  icon: Icon,
  title = label,
  pressed,
  active = pressed,
  disabled,
  onClick,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      className={cn("as-tb-button", active && "as-active")}
      aria-label={label}
      aria-pressed={pressed}
      title={title}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon size={16} />
    </button>
  );
}
