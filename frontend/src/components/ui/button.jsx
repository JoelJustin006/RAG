import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva } from "class-variance-authority"
import { cn } from "../../lib/utils"

const buttonVariants = cva(
  "btn-floating group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap outline-none select-none cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-main)] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--accent-primary)] text-white shadow-[0_8px_22px_-4px_rgba(155,135,255,0.45)] hover:shadow-[0_12px_28px_-4px_rgba(155,135,255,0.6)] hover:brightness-110",
        aurora:
          "bg-gradient-to-r from-[#7C6BFF] via-[#9B87FF] to-[#43D9E8] text-white shadow-[0_8px_26px_-4px_rgba(155,135,255,0.5)] hover:shadow-[0_12px_32px_-4px_rgba(67,217,232,0.55)] hover:brightness-105",
        glass:
          "aurora-glass text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:shadow-[var(--glass-shadow-hover)]",
        outline:
          "border-[var(--border-subtle)] bg-[var(--surface-primary)]/80 text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--surface-secondary)]",
        secondary:
          "bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:bg-[var(--surface-elevated)]",
        ghost:
          "text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]/80 hover:text-[var(--text-primary)]",
        destructive:
          "bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25 hover:bg-rose-500/20",
        link: "text-[var(--accent-primary)] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 gap-2 px-4",
        xs: "h-7 gap-1 rounded-full px-3 text-xs",
        sm: "h-8 gap-1.5 rounded-full px-3.5 text-xs",
        lg: "h-11 gap-2 px-6 text-sm font-semibold",
        icon: "size-9",
        "icon-sm": "size-8 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({ className, variant = "default", size = "default", ...props }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
