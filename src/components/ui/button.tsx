import { cva, type VariantProps } from "class-variance-authority";
import { type ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 text-sm font-semibold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
  {
    variants: {
      variant: {
        default: "rounded-full bg-primary text-primary-fg shadow-sm hover:bg-primary-700",
        secondary:
          "rounded-full border border-primary-200 bg-surface text-primary-700 hover:bg-primary-25",
        ghost: "rounded-full text-ink-muted hover:bg-primary-25 hover:text-primary-700",
        danger: "rounded-full bg-crit text-primary-fg hover:bg-crit/90",
        outline: "rounded-full border border-border bg-surface text-ink hover:bg-primary-25",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-3 text-xs",
        lg: "h-11 px-6",
        icon: "size-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>
>(({ className, variant, size, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
));
Button.displayName = "Button";
