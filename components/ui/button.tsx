import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-colors duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "bg-emerald-700 text-white hover:bg-emerald-800 active:bg-emerald-900 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400",
        default:
          "bg-emerald-700 text-white hover:bg-emerald-800 active:bg-emerald-900 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400",
        secondary:
          "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700",
        outline:
          "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-transparent hover:bg-zinc-50 dark:hover:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100",
        ghost:
          "bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white data-[active=true]:text-emerald-600 dark:data-[active=true]:text-emerald-400 data-[state=open]:text-emerald-600 dark:data-[state=open]:text-emerald-400 aria-expanded:text-emerald-600 dark:aria-expanded:text-emerald-400 aria-pressed:text-emerald-600 dark:aria-pressed:text-emerald-400 data-[active=true]:[&_svg]:text-emerald-600 dark:data-[active=true]:[&_svg]:text-emerald-400 data-[state=open]:[&_svg]:text-emerald-600 dark:data-[state=open]:[&_svg]:text-emerald-400 aria-expanded:[&_svg]:text-emerald-600 dark:aria-expanded:[&_svg]:text-emerald-400 aria-pressed:[&_svg]:text-emerald-600 dark:aria-pressed:[&_svg]:text-emerald-400",
        tertiary:
          "hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white data-[active=true]:text-emerald-600 dark:data-[active=true]:text-emerald-400 data-[state=open]:text-emerald-600 dark:data-[state=open]:text-emerald-400 aria-expanded:text-emerald-600 dark:aria-expanded:text-emerald-400 aria-pressed:text-emerald-600 dark:aria-pressed:text-emerald-400 data-[active=true]:[&_svg]:text-emerald-600 dark:data-[active=true]:[&_svg]:text-emerald-400 data-[state=open]:[&_svg]:text-emerald-600 dark:data-[state=open]:[&_svg]:text-emerald-400 aria-expanded:[&_svg]:text-emerald-600 dark:aria-expanded:[&_svg]:text-emerald-400 aria-pressed:[&_svg]:text-emerald-600 dark:aria-pressed:[&_svg]:text-emerald-400",
        destructive:
          "bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800",
        link: "text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 font-medium",
      },
      size: {
        default: "h-10 gap-2 px-4",
        xs: "h-7 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1.5 px-3 text-sm [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 gap-2 px-5 text-base",
        icon: "size-10",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends ButtonPrimitive.Props,
    VariantProps<typeof buttonVariants> {
  isActive?: boolean
}

function Button({
  className,
  variant = "primary",
  size = "default",
  isActive,
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-active={isActive ? "true" : undefined}
      className={cn(
        buttonVariants({ variant, size, className }),
        isActive && variant === "ghost" && "text-emerald-600 dark:text-emerald-400 [&_svg]:text-emerald-600 dark:[&_svg]:text-emerald-400"
      )}
      {...props}
    />
  )
}

export { Button, buttonVariants }
