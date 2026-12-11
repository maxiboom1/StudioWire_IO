import { useState } from 'react';
import type { Device } from '../../domain/types';
import { getFrameCards, getFramePlacementError } from '../../domain/frameOperations';
import { useProject } from '../../state/ProjectContext';
import { HorizontalTabs } from '../common/AppTabs';
import { Button } from '../ui/button';
import { DeviceDiagram } from '../devices/DeviceDiagram';

export function FrameWorkspace({
  frame,
  onOpenDevice,
}: {
  frame: Device;
  onOpenDevice: (id: string) => void;
}) {
  const { project, assignFrameCard, unassignFrameCard } = useProject();
  const [tab, setTab] = useState<'slots' | 'io'>('slots');
  const [selectedSlot, setSelectedSlot] = useState(1);
  const [cardId, setCardId] = useState('');
  const cards = getFrameCards(project, frame.id);
  const selectedCard = cards.find(
    (card) =>
      (card.frameStartSlot ?? 0) <= selectedSlot &&
      (card.frameStartSlot ?? 0) + card.slotSpan - 1 >= selectedSlot,
  );
  const candidates = project.devices.filter(
    (card) => card.equipmentType === 'frame_card' && card.frameTypeId === frame.frameTypeId && !card.frameId,
  );
  const placementError = cardId
    ? getFramePlacementError(project, { cardId, frameId: frame.id, startSlot: selectedSlot })
    : 'Select a card.';
  const type = project.settings.frameTypes.find((item) => item.id === frame.frameTypeId);
  return (
    <section className="workspace" aria-label="Frame workspace">
      <div className="section-heading">
        <div>
          <h1>{frame.name}</h1>
          <p>
            {type?.name} · {cards.length} card(s) · {frame.slotCount} slots
          </p>
        </div>
      </div>
      <HorizontalTabs
        activeTab={tab}
        ariaLabel="Frame sections"
        tabs={[
          { id: 'slots', label: 'Slots' },
          { id: 'io', label: 'I/O' },
        ]}
        onTabChange={setTab}
      />
      {tab === 'io' ? (
        <DeviceDiagram device={frame} project={project} />
      ) : (
        <>
          <div
            className="my-6 flex flex-wrap gap-2 rounded-xl border-2 border-slate-400 bg-slate-50 p-4"
            aria-label="Frame slots"
          >
            {Array.from({ length: frame.slotCount ?? 0 }, (_, index) => {
              const slot = index + 1;
              const card = cards.find(
                (item) =>
                  (item.frameStartSlot ?? 0) <= slot &&
                  (item.frameStartSlot ?? 0) + item.slotSpan - 1 >= slot,
              );
              return (
                <button
                  type="button"
                  key={slot}
                  aria-label={`Slot ${slot}: ${card?.name ?? 'Empty'}`}
                  aria-pressed={selectedSlot === slot}
                  onClick={() => {
                    setSelectedSlot(slot);
                    setCardId('');
                  }}
                  className={`flex min-h-40 w-24 flex-col items-center gap-4 rounded border p-2 ${selectedSlot === slot ? 'border-blue-600 ring-2 ring-blue-200' : 'border-slate-400'} ${card ? 'bg-slate-200' : 'bg-white'}`}
                >
                  <strong>{slot}</strong>
                  <span className="break-all text-sm">{card?.name ?? 'Empty'}</span>
                  {card && card.slotSpan > 1 ? (
                    <span className="text-xs">
                      Slots {card.frameStartSlot}–{(card.frameStartSlot ?? 1) + card.slotSpan - 1}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <div className="rounded-lg border border-studio-border bg-white p-4">
            <h2>Slot {selectedSlot}</h2>
            {selectedCard ? (
              <div className="flex flex-wrap items-center gap-3">
                <span>{selectedCard.name}</span>
                <Button type="button" onClick={() => onOpenDevice(selectedCard.id)}>
                  Open Device
                </Button>
                <Button type="button" variant="outline" onClick={() => unassignFrameCard(selectedCard.id)}>
                  Unassign Card
                </Button>
              </div>
            ) : (
              <div className="grid gap-3">
                <label htmlFor="frame-card-picker">Compatible card</label>
                <select
                  id="frame-card-picker"
                  value={cardId}
                  onChange={(event) => setCardId(event.target.value)}
                >
                  <option value="">Select a card</option>
                  {candidates.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.name} · {card.slotSpan} slot(s){card.frameId ? ' · installed' : ''}
                    </option>
                  ))}
                </select>
                {placementError && cardId ? <p role="alert">{placementError}</p> : null}
                {candidates.length === 0 ? (
                  <p>Create a Frame Card device with this frame type to assign it here.</p>
                ) : null}
                <Button
                  type="button"
                  disabled={Boolean(placementError)}
                  onClick={() => {
                    assignFrameCard({ cardId, frameId: frame.id, startSlot: selectedSlot });
                    setCardId('');
                  }}
                >
                  Assign Card
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
