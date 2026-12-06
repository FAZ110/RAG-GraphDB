import { cn } from '@/lib/utils'
import type { Headline as Story, Phrase } from './story'

const FIGURE = 'text-(--figure-on-inverse) whitespace-nowrap tabular-nums'

function Phrases({ phrases }: { phrases: Phrase[] }) {
  return phrases.map((phrase, index) => (
    <span key={index} className={cn(phrase.figure && FIGURE)}>
      {phrase.text}
    </span>
  ))
}

interface Props {
  story: Story | null
  title?: string
}

export function Headline({ story, title }: Props) {
  return (
    <div title={title}>
      <p className="max-w-[22ch] text-[clamp(1.75rem,3vw,3rem)] leading-tight font-bold tracking-tight text-balance text-fg-inverse/75">
        {story ? <Phrases phrases={story.phrases} /> : ' '}
      </p>
      {story?.note && (
        <p className="mt-3 text-[clamp(1.125rem,1.6vw,1.5rem)] font-semibold tracking-tight text-fg-inverse-muted">
          <Phrases phrases={story.note} />
        </p>
      )}
    </div>
  )
}
