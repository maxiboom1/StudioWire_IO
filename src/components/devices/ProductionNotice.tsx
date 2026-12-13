import { useStartUpgrade } from '../layout/useStartUpgrade';
import { Button } from '../ui/button';

export function ProductionNotice({ onClose }: { onClose?: () => void }) {
  const startUpgrade = useStartUpgrade();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
      <span>Production protects existing equipment and cable numbers.</span>
      {startUpgrade ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            onClose?.();
            startUpgrade();
          }}
        >
          Start Upgrade
        </Button>
      ) : (
        <span>Use Project actions → Start Upgrade to make changes.</span>
      )}
    </div>
  );
}
