import { CheckIcon, CodeXmlIcon } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { Flyout } from '@/components/nav/Flyout'
import { pressable } from '@/components/nav/navItems'
import { cn } from '@/lib/utils'
import { demoOn, setDemo } from './demo/install'

const ITEM =
  'flex cursor-pointer items-center gap-2.5 px-2.5 py-2 text-sm text-fg outline-none select-none data-highlighted:bg-surface-sunken'

export function DevTools({ row = false }: { row?: boolean }) {
  if (!import.meta.env.DEV) return null
  const demo = demoOn()
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={row ? undefined : 'Devtools'}
        className={pressable(false, row ? 'row' : 'icon')}
      >
        <CodeXmlIcon />
        {row ? 'Devtools' : <Flyout>Devtools</Flyout>}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={row ? 'top' : 'right'}
          align="end"
          sideOffset={row ? 8 : 20}
          collisionPadding={12}
          className="deck z-60 w-60 border border-fg bg-surface p-1 [--deck-shadow:var(--fg-subtle)]"
        >
          <DropdownMenu.Label className="px-2.5 pt-1.5 pb-1 text-xs text-fg-subtle">
            Devtools
          </DropdownMenu.Label>
          <DropdownMenu.CheckboxItem
            checked={demo}
            onCheckedChange={(on) => setDemo(on)}
            className={ITEM}
          >
            <span
              className={cn(
                'flex size-4 shrink-0 items-center justify-center border [&_svg]:size-3',
                demo ? 'border-fg bg-fg text-fg-inverse' : 'border-line'
              )}
            >
              <DropdownMenu.ItemIndicator>
                <CheckIcon />
              </DropdownMenu.ItemIndicator>
            </span>
            Dane przykładowe
          </DropdownMenu.CheckboxItem>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
