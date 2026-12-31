import * as React from 'react'
import * as HoverCardPrimitive from '@radix-ui/react-hover-card'

import { cn } from '@/lib'
import { ZIndex } from '@/config/zIndex'

/**
 * A card that opens while the pointer, or focus, rests on its trigger
 * (CON-637, CON-671).
 *
 * **Supplementary, always**: it never takes focus and is never the only way
 * to anything — a keyboard user reaches the same facts another way (on the
 * calendar, the peek). So nothing interactive goes inside it; its content is
 * read, not used. The delays are the point: 400ms means a pointer crossing
 * the week opens nothing, and the short close lets it travel onto the card.
 */
function HoverCard({
  openDelay = 400,
  closeDelay = 100,
  ...props
}: React.ComponentProps<typeof HoverCardPrimitive.Root>) {
  return (
    <HoverCardPrimitive.Root
      data-slot="hover-card"
      openDelay={openDelay}
      closeDelay={closeDelay}
      {...props}
    />
  )
}

function HoverCardTrigger({
  ...props
}: React.ComponentProps<typeof HoverCardPrimitive.Trigger>) {
  return (
    <HoverCardPrimitive.Trigger data-slot="hover-card-trigger" {...props} />
  )
}

/**
 * `PopoverContent`'s surface without the arrow: portalled for the same reason
 * (CON-443), under the trigger at its start edge and moved to fit the screen.
 * It appears without the slide and zoom under reduced motion.
 */
function HoverCardContent({
  className,
  side = 'bottom',
  align = 'start',
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof HoverCardPrimitive.Content>) {
  return (
    <HoverCardPrimitive.Portal>
      <HoverCardPrimitive.Content
        data-slot="hover-card-content"
        side={side}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={8}
        style={{ zIndex: ZIndex.popover }}
        className={cn(
          'bg-popover text-popover-foreground rounded-sm border border-border p-3 shadow-lg outline-none',
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
          'motion-reduce:animate-none',
          'max-w-[calc(100vw-32px)] origin-(--radix-hover-card-content-transform-origin)',
          className,
        )}
        {...props}
      />
    </HoverCardPrimitive.Portal>
  )
}

export { HoverCard, HoverCardTrigger, HoverCardContent }
