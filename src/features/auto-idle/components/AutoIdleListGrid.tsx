import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core'
import type { CellComponentProps } from 'react-window'
import type { AutoIdleEntry } from '../types'
import { useEffect, useRef, useState } from 'react'
import { Grid, useGridCallbackRef } from 'react-window'
import { AutoIdleListCard } from './AutoIdleListCard'
import { SortableAutoIdleListCard } from './SortableAutoIdleListCard'
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, SortableContext } from '@dnd-kit/sortable'
import { BackToTopButton } from '@/shared/components/BackToTopButton'
import { GameCardDragContext } from '@/shared/components/GamePosterCard'
import { useBackToTop } from '@/shared/hooks/useBackToTop'
import { GAME_GRID_GAP as GAP, useResponsiveColumnCount } from '@/shared/hooks/useGameGridColumns'
import { useGameCardMetrics } from '@/shared/stores/gameCardStyleStore'

// See VirtualizedGameGrid.tsx's top comment for why horizontal padding is a spacer column instead
// of CSS padding on the Grid itself.
const PADDING = 24

interface AutoIdleListGridProps {
  games: AutoIdleEntry[]
  pendingAppIds: Set<number>
  onToggleEnabled: (appId: number, enabled: boolean) => void
  onRemove: (appId: number) => void
  onReorder: (newOrder: AutoIdleEntry[]) => void
}

interface CellProps {
  games: AutoIdleEntry[]
  realColumnCount: number
  cardWidth: number
  cardHeight: number
  activeId: number | null
  pendingAppIds: Set<number>
  onToggleEnabled: (appId: number, enabled: boolean) => void
  onRemove: (appId: number) => void
}

// Same cell sizing as AchievementUnlockerListGrid.tsx's `Cell` - see its comment.
const Cell = ({
  ariaAttributes,
  columnIndex,
  rowIndex,
  style,
  games,
  realColumnCount,
  cardWidth,
  cardHeight,
  activeId,
  pendingAppIds,
  onToggleEnabled,
  onRemove,
}: CellComponentProps<CellProps>) => {
  // Column 0 and the last column are PADDING-wide spacers, not real cards.
  if (columnIndex === 0 || columnIndex === realColumnCount + 1) return null
  const game = games[rowIndex * realColumnCount + (columnIndex - 1)]
  if (!game) return null
  return (
    <div {...ariaAttributes} style={{ ...style, width: cardWidth, height: cardHeight }}>
      {/* Keyed by appId so a reorder remounts the sortable card instead of rebinding a recycled
          one - see AchievementUnlockerListGrid.tsx's matching comment. */}
      <SortableAutoIdleListCard
        key={game.appId}
        game={game}
        isDragging={activeId === game.appId}
        isPending={pendingAppIds.has(game.appId)}
        onRemove={() => onRemove(game.appId)}
        onToggleEnabled={() => onToggleEnabled(game.appId, !game.enabled)}
      />
    </div>
  )
}

// Virtualized now that "Add all" (AutoIdlePage.tsx) can put a whole library in the queue - a copy
// of AchievementUnlockerListGrid.tsx's react-window + dnd-kit setup (see that file for the
// tradeoffs: only mounted cards are drop targets, and dragging near an edge auto-scrolls).
export const AutoIdleListGrid = ({
  games,
  pendingAppIds,
  onToggleEnabled,
  onRemove,
  onReorder,
}: AutoIdleListGridProps) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))
  const activeItem = games.find(item => item.appId === activeId) ?? null
  const [gridApi, setGridApi] = useGridCallbackRef()
  const { setScrollElement, isVisible, scrollToTop } = useBackToTop()
  useEffect(() => setScrollElement(gridApi?.element ?? null), [gridApi, setScrollElement])
  const {
    width,
    height,
    usableWidth,
    columnCount: realColumnCount,
  } = useResponsiveColumnCount(containerRef)
  const cardWidth = (usableWidth - GAP * (realColumnCount - 1)) / realColumnCount
  const { heightRatio } = useGameCardMetrics()
  const cardHeight = Math.round(cardWidth * heightRatio)
  const rowCount = Math.ceil(games.length / realColumnCount)

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as number)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = event
    if (over && active.id !== over.id) {
      const oldIndex = games.findIndex(item => item.appId === active.id)
      const newIndex = games.findIndex(item => item.appId === over.id)
      onReorder(arrayMove(games, oldIndex, newIndex))
    }
  }

  return (
    <GameCardDragContext.Provider value={activeId !== null}>
      <DndContext sensors={sensors} onDragEnd={handleDragEnd} onDragStart={handleDragStart}>
        <SortableContext items={games.map(item => item.appId)}>
          <div ref={containerRef} className='virtual-grid-host relative h-full w-full'>
            {width > 0 && (
              <Grid
                cellComponent={Cell}
                defaultHeight={height}
                defaultWidth={width}
                cellProps={{
                  games,
                  realColumnCount,
                  cardWidth,
                  cardHeight,
                  activeId,
                  pendingAppIds,
                  onToggleEnabled,
                  onRemove,
                }}
                className='page-toolbar-offset pb-6'
                columnCount={realColumnCount + 2}
                gridRef={setGridApi}
                columnWidth={index => {
                  if (index === 0 || index === realColumnCount + 1) return PADDING
                  if (index === realColumnCount) return cardWidth
                  return cardWidth + GAP
                }}
                rowCount={rowCount}
                rowHeight={index => (index === rowCount - 1 ? cardHeight : cardHeight + GAP)}
                style={{ height: '100%', width: '100%' }}
              />
            )}
            <BackToTopButton visible={isVisible} onPress={scrollToTop} />
          </div>
        </SortableContext>
        <DragOverlay dropAnimation={null}>
          {activeItem ? (
            <AutoIdleListCard
              game={activeItem}
              isPending={false}
              onRemove={() => {}}
              onToggleEnabled={() => {}}
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </GameCardDragContext.Provider>
  )
}
