import * as React from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}

export function PageHeader({
  title,
  description,
  actions,
  className,
  children,
  ...props
}: PageHeaderProps) {
  return (
    <div
      data-slot="page-header"
      className={cn(
        "flex flex-col sm:flex-row sm:items-end justify-between gap-4",
        className
      )}
      {...props}
    >
      <div className="space-y-1 min-w-0">
        {typeof title === "string" ? (
          <h1 className="font-heading text-2xl font-semibold tracking-tight leading-tight text-zinc-900 dark:text-white">
            {title}
          </h1>
        ) : (
          title
        )}
        {description && (
          typeof description === "string" ? (
            <p className="text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
              {description}
            </p>
          ) : (
            description
          )
        )}
      </div>

      {(actions || children) && (
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {actions}
          {children}
        </div>
      )}
    </div>
  );
}
