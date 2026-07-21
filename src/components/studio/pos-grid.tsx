"use client"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

interface PosGridProps {
  label: string
  value: string
  onChange: (v: string) => void
}

export function PosGrid({ label, value, onChange }: PosGridProps) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="mt-1.5 grid grid-cols-2 gap-1">
        {["top-left", "top-right", "bottom-left", "bottom-right"].map((p) => (
          <Button key={p} size="xs" variant={value === p ? "default" : "outline"}
            onClick={() => onChange(p)} className="text-[10px] capitalize">{p.replace("-", " ")}</Button>
        ))}
      </div>
    </div>
  )
}
