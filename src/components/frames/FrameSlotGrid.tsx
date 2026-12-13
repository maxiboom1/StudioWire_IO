import type { Device } from '../../domain/types';
import { useProject } from '../../state/ProjectContext';
import { useStartUpgrade } from '../layout/useStartUpgrade';
import { Button } from '../ui/button';
import { buildFrameSlotItems } from './frameSlotDrag';
import { useFrameCardDrag } from './useFrameCardDrag';

export function FrameSlotGrid({
  frame,
  cards,
  selectedSlot,
  onSelectSlot,
}: {
  frame: Device;
  cards: Device[];
  selectedSlot: number;
  onSelectSlot: (slot: number) => void;
}) {
  const { project, projectLifecycleRevision = 0, assignFrameCard, swapFrameCards } = useProject();
  const production = project.project.mode === 'production';
  const startUpgrade = useStartUpgrade();
  const drag = useFrameCardDrag({
    project,
    frame,
    lifecycleRevision: projectLifecycleRevision,
    assignCard: assignFrameCard,
    swapCards: swapFrameCards,
    onMoved: onSelectSlot,
  });
  const slotCount = frame.slotCount ?? 0;
  const items = buildFrameSlotItems(frame, cards);
  const columns = {
    gridTemplateColumns: `repeat(${slotCount}, minmax(72px, 1fr))`,
    minWidth: slotCount * 72 + Math.max(0, slotCount - 1) * 8,
  };
  const previewStart = Math.max(1, drag.preview?.startSlot ?? 1);
  const previewEnd = Math.min(slotCount, (drag.preview?.startSlot ?? 1) + (drag.preview?.slotSpan ?? 1) - 1);
  const swapStart = Math.max(1, drag.preview?.target?.startSlot ?? 1);
  const swapEnd = Math.min(
    slotCount,
    (drag.preview?.target?.startSlot ?? 1) + (drag.preview?.target?.slotSpan ?? 1) - 1,
  );
  const type = project.settings.frameTypes.find((item) => item.id === frame.frameTypeId);
  return (
    <div className="my-6">
      {production ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-studio-muted">
          <span>Production allows first placement of new cards. Start Upgrade to move or remove cards.</span>
          {startUpgrade ? (
            <Button type="button" variant="outline" size="sm" onClick={startUpgrade}>
              Start Upgrade
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="mb-3 text-sm text-studio-muted">
          Drag to an empty slot to move, or onto another card to swap positions. Use Device Details to assign
          or move cards with the keyboard.
        </p>
      )}
      <div
        className="overflow-x-auto rounded-xl border-2 border-slate-400 bg-slate-50 p-4"
        aria-label="Frame slots"
      >
        <header className="frame-enclosure-header mb-3 border-b border-slate-300 pb-3">
          <h1 className="flex min-w-0 items-center gap-2 text-base font-semibold">
            <span className="shrink-0 text-studio-muted">[{type?.name ?? 'Unknown type'}]</span>{' '}
            <span className="truncate">{frame.name}</span>
          </h1>
        </header>
        <div
          className="mb-2 grid gap-2 text-center text-xs font-semibold text-slate-600"
          style={columns}
          aria-hidden="true"
        >
          {Array.from({ length: slotCount }, (_, index) => (
            <span key={index} data-frame-slot-number={index + 1}>
              {index + 1}
            </span>
          ))}
        </div>
        <div
          className="relative grid gap-2"
          style={columns}
          data-frame-slot-grid="true"
          onDragOver={production ? undefined : drag.over}
          onDrop={production ? undefined : drag.drop}
          onDragLeave={production ? undefined : drag.leave}
        >
          {items.map(({ startSlot, slotSpan, card }) => {
            const label =
              slotSpan > 1 ? `Slots ${startSlot}–${startSlot + slotSpan - 1}` : `Slot ${startSlot}`;
            const selected = selectedSlot >= startSlot && selectedSlot < startSlot + slotSpan;
            const movable = Boolean(card) && !production;
            return (
              <button
                type="button"
                key={card?.id ?? `slot-${startSlot}`}
                draggable={movable}
                aria-label={`${label}: ${card?.name ?? 'Empty'}`}
                aria-pressed={selected}
                data-frame-card-id={card?.id}
                data-frame-start-slot={startSlot}
                data-frame-slot-span={slotSpan}
                style={{ gridColumn: `${startSlot} / span ${slotSpan}`, gridRow: 1 }}
                className={`flex min-h-40 min-w-0 flex-col items-center gap-4 rounded border p-3 ${selected ? 'border-blue-600 ring-2 ring-blue-200' : 'border-slate-400'} ${card ? 'bg-slate-200' : 'bg-white'} ${movable ? 'cursor-grab active:cursor-grabbing' : ''} ${drag.draggingId === card?.id ? 'opacity-50' : ''}`}
                onClick={() => onSelectSlot(startSlot)}
                onDragStart={(event) => {
                  if (card && movable) drag.begin(event, card);
                  else event.preventDefault();
                }}
                onDragEnd={drag.cancel}
              >
                <strong className="text-xs text-slate-600">{label}</strong>
                <span className="break-words text-sm font-medium">{card?.name ?? 'Empty'}</span>
              </button>
            );
          })}
          {drag.preview && previewEnd >= previewStart ? (
            <div
              aria-hidden="true"
              data-frame-drop-preview={drag.preview.error ? 'invalid' : 'valid'}
              className={`pointer-events-none z-10 rounded border-2 ${drag.preview.error ? 'border-red-600 bg-red-100/60' : 'border-emerald-600 bg-emerald-100/60'}`}
              style={{ gridColumn: `${previewStart} / span ${previewEnd - previewStart + 1}`, gridRow: 1 }}
            />
          ) : null}
          {drag.preview?.target && swapEnd >= swapStart ? (
            <div
              aria-hidden="true"
              data-frame-swap-preview="true"
              className={`pointer-events-none z-10 rounded border-2 border-dashed ${drag.preview.error ? 'border-red-600 bg-red-100/60' : 'border-emerald-600 bg-emerald-100/60'}`}
              style={{ gridColumn: `${swapStart} / span ${swapEnd - swapStart + 1}`, gridRow: 1 }}
            />
          ) : null}
        </div>
      </div>
      {drag.preview ? (
        <p
          role="status"
          className={`mt-2 text-sm ${drag.preview.error ? 'text-red-700' : 'text-emerald-700'}`}
        >
          {drag.preview.error ??
            (drag.preview.target
              ? `Swap: moving card to slots ${drag.preview.startSlot}–${drag.preview.startSlot + drag.preview.slotSpan - 1}; ${drag.preview.target.name} to slots ${drag.preview.target.startSlot}–${drag.preview.target.startSlot + drag.preview.target.slotSpan - 1}.`
              : `Move card to slots ${drag.preview.startSlot}–${drag.preview.startSlot + drag.preview.slotSpan - 1}.`)}
        </p>
      ) : null}
      {drag.error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {drag.error}
        </p>
      ) : null}
    </div>
  );
}
