import { surface } from '@/components/deck'
import { cn } from '@/lib/utils'
import { PAGE_FRAME } from './frame'

function Block({ className }: { className: string }) {
  return <div className={cn('bg-line-soft motion-safe:animate-pulse', className)} />
}

export function HomeSkeleton() {
  return (
    <div className={PAGE_FRAME} aria-busy="true">
      <div className="h-[clamp(17rem,42dvh,27rem)] shrink-0 bg-surface-inverse" />
      <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_clamp(17rem,24vw,22rem)]">
        {[0, 1].map((i) => (
          <div key={i} className={cn(surface, 'flex flex-col gap-4 p-5')}>
            <Block className="h-4 w-32" />
            <Block className="h-10" />
            <Block className="h-10" />
          </div>
        ))}
      </div>
    </div>
  )
}
