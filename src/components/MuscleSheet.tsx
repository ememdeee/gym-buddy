import type { MuscleStatus } from "../coach/volume";
import { NEARLY_READY_H } from "../coach/volume";
import { fmtKg } from "../coach/progression";
import { MUSCLE_LABEL } from "../data/muscles";
import { Progress, Sheet } from "./ui";

function readyText(hoursLeft: number): string {
  if (hoursLeft <= NEARLY_READY_H) return "siap";
  return hoursLeft < 24 ? `pulih ± ${Math.round(hoursLeft)} jam lagi` : `pulih ± ${Math.round(hoursLeft / 24)} hari lagi`;
}

/** Optional details behind the recommendation: which muscles are ready, and sets this week. */
export function MuscleSheet({ muscles, fullBodyPerWeek, onClose }: { muscles: MuscleStatus[]; fullBodyPerWeek: number | null; onClose: () => void }) {
  return (
    <Sheet onClose={onClose}>
      <div>
        <div className="title">Kondisi otot</div>
        <div className="small muted">Set dalam 7 hari terakhir dibanding target. Otot yang cuma membantu dihitung setengah set.</div>
      </div>
      <div className="col" style={{ gap: 12 }}>
        {muscles.map((m) => (
          <div key={m.muscle}>
            <div className="between" style={{ marginBottom: 4 }}>
              <span className="bold strong" style={{ textTransform: "capitalize" }}>{MUSCLE_LABEL[m.muscle]}</span>
              <span className="small muted tabnum">
                {readyText(m.hoursLeft)} · <b className="strong">{fmtKg(m.sets)}/{m.target}</b> set
              </span>
            </div>
            <Progress value={m.sets / m.target} />
          </div>
        ))}
      </div>
      {fullBodyPerWeek != null && (
        <div className="card tip small">
          6 minggu terakhir kamu latihan sekitar {fmtKg(Math.round(fullBodyPerWeek * 10) / 10)}x seminggu. Dengan frekuensi segitu, program full body bisa lebih pas daripada Push/Pull/Leg, karena tiap otot kena lebih sering. Programnya belum ada di app ini.
        </div>
      )}
      <button className="btn block" onClick={onClose}>Oke</button>
    </Sheet>
  );
}
