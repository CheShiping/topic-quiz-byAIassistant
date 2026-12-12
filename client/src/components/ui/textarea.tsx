import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "w-full min-w-0 rounded-[8px] border border-[#bdbdbd] bg-canvas px-3 py-2.5 text-base text-ink transition-[color,box-shadow] outline-none placeholder:text-muted-ink-soft disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-ink",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
