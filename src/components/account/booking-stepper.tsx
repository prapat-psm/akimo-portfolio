import type { BookingStatus } from '@/generated/prisma/enums';
import { STAGES, STATUS_LABEL, clientAction, stageStates } from '@/lib/booking-status';

const dot = {
  done: 'bg-peach-deep text-surface border-peach-deep',
  current: 'bg-peach text-ink border-peach-ink ring-4 ring-peach/40',
  todo: 'bg-surface text-ink-muted border-peach-soft',
} as const;

/** Where a job is now: six stages, the current one highlighted, plus what the client must do. */
export function BookingStepper({ status }: { status: BookingStatus }) {
  const states = stageStates(status);
  if (!states) {
    return <p className="text-sm text-red-800">{STATUS_LABEL[status]}</p>;
  }
  const todo = clientAction(status);
  return (
    <div className="flex flex-col gap-2">
      <ol aria-label="ขั้นตอนงาน" className="grid grid-cols-6 gap-1">
        {STAGES.map((stage, i) => {
          const state = states[i];
          return (
            <li
              key={stage.status}
              aria-current={state === 'current' ? 'step' : undefined}
              className="flex flex-col items-center gap-1 text-center"
            >
              <span className={`grid size-7 place-items-center rounded-full border-2 text-xs font-medium ${dot[state]}`}>
                {state === 'done' ? '✓' : i + 1}
              </span>
              <span className={`text-[11px] leading-tight ${state === 'current' ? 'font-medium text-ink' : 'text-ink-muted'}`}>
                {stage.short}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-sm">
        ตอนนี้: <span className="font-medium">{STATUS_LABEL[status]}</span>
        {todo && <span className="text-peach-ink"> · สิ่งที่ต้องทำ: {todo}</span>}
      </p>
    </div>
  );
}
