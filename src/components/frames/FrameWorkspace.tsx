import { useState } from 'react';
import type { Device } from '../../domain/types';
import { getFrameCards, getFramePlacementError } from '../../domain/frameOperations';
import { canPlaceDevice } from '../../domain/modePolicy';
import { useProject } from '../../state/ProjectContext';
import { HorizontalTabs } from '../common/AppTabs';
import { Button } from '../ui/button';
import { DeviceDiagram } from '../devices/DeviceDiagram';
import { FrameSlotGrid } from './FrameSlotGrid';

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
    (card) =>
      card.equipmentType === 'frame_card' &&
      card.frameTypeId === frame.frameTypeId &&
      !card.frameId &&
      canPlaceDevice(project, card),
  );
  const placementError = cardId
    ? getFramePlacementError(project, { cardId, frameId: frame.id, startSlot: selectedSlot })
    : 'Select a card.';
  return (
    <section className="workspace" aria-label="Frame workspace">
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
          <FrameSlotGrid
            frame={frame}
            cards={cards}
            selectedSlot={selectedSlot}
            onSelectSlot={(slot) => {
              setSelectedSlot(slot);
              setCardId('');
            }}
          />
          <div className="rounded-lg border border-studio-border bg-white p-4">
            <h2>Slot {selectedSlot}</h2>
            {selectedCard ? (
              <div className="flex flex-wrap items-center gap-3">
                <span>{selectedCard.name}</span>
                <Button type="button" onClick={() => onOpenDevice(selectedCard.id)}>
                  Open Device
                </Button>
                {canPlaceDevice(project, selectedCard) ? (
                  <Button type="button" variant="outline" onClick={() => unassignFrameCard(selectedCard.id)}>
                    Unassign Card
                  </Button>
                ) : null}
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
