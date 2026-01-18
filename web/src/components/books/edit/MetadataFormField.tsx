import { Button, Stack } from "@mantine/core"
import { type ReactNode } from "react"

export interface Alternative<T> {
  key: string
  label: string
  value: T
}

interface Props<T> {
  children: ReactNode
  alternatives: Alternative<T>[]
  onSelect: (value: T) => void
}

export function MetadataFormField<T>({
  children,
  alternatives,
  onSelect,
}: Props<T>) {
  if (!alternatives.length) {
    return <>{children}</>
  }

  return (
    <Stack gap={4}>
      {children}
      {alternatives.map((alt) => (
        <Button
          key={alt.key}
          variant="outline"
          className="border-gray-200 bg-gray-100 font-normal text-gray-800"
          classNames={{ inner: "justify-start" }}
          onClick={() => {
            onSelect(alt.value)
          }}
        >
          {alt.label}
        </Button>
      ))}
    </Stack>
  )
}
