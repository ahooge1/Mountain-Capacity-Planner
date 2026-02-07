"use client";

import React, { useMemo, useState } from "react";

/**
 * Time-based capacity planner (with optional point conversion)
 * - Plan using delivery hours early (before velocity stabilizes)
 * - Make risk reserves explicit
 * - Optional: convert commit hours → points as a temporary bridge
 *   (points should ultimately represent complexity, not time)
 */

const fmtHours = (n: number) => `${Math.round(n)}h`;
const fmtPct = (n: number) => `${Math.round(n * 100)}%`;
const fmtPts = (n: number) => `${Math.round(n * 10) / 10} pts`;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

function calcRow(people: number, hrsPerPerson: number, reservePct: number) {
  const gross = people * hrsPerPerson;
  const reserved = gross * reservePct;
  const commit = Math.max(0, gross - reserved);
  return { gross, reserved, commit };
}

function Pill({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string;
  sublabel?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      {sublabel ? <div className="mt-1 text-xs text-slate-500">{sublabel}</div> : null}
    </div>
  );
}

function NumInput({
  value,
  onChange,
  min,
  max,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
}) {
  return (
    <input
      type="number"
      value={value}
      onChange={(e) => onChange(clamp(parseFloat(e.target.value || "0"), min, max))}
      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none focus:ring-2 focus:ring-slate-200"
    />
  );
}

function Btn({
  children,
  onClick,
  variant = "secondary",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "secondary" | "outline";
}) {
  const base =
    "rounded-xl px-3 py-2 text-sm font-medium transition shadow-sm";
  const styles =
    variant === "outline"
      ? "border border-slate-200 bg-white text-slate-900 hover:bg-slate-50"
      : "bg-slate-100 text-slate-900 hover:bg-slate-200";
  return (
    <button type="button" onClick={onClick} className={`${base} ${styles}`}>
      {children}
    </button>
  );
}

export default function Page() {
  // Inputs
  const [sprintWeeks, setSprintWeeks] = useState<number>(3);
  const [hrsPerPerson3w, setHrsPerPerson3w] = useState<number>(45);

  const [devCount, setDevCount] = useState<number>(5);
  const [qaCount, setQaCount] = useState<number>(2);
  const [designCount, setDesignCount] = useState<number>(1);

  // Reserve buckets
  const [bugPct, setBugPct] = useState<number>(0.15);
  const [techPct, setTechPct] = useState<number>(0.1);
  const [unplannedPct, setUnplannedPct] = useState<number>(0.1);
  const [maturityPct, setMaturityPct] = useState<number>(0.15);

  // Point conversion (temporary bridge)
  const [showPoints, setShowPoints] = useState<boolean>(true);
  const [hrsPerPointDev, setHrsPerPointDev] = useState<number>(4);
  const [hrsPerPointQa, setHrsPerPointQa] = useState<number>(4);
  const [hrsPerPointDesign, setHrsPerPointDesign] = useState<number>(6);

  const hrsPerPerson = useMemo(() => {
    const perWeek = hrsPerPerson3w / 3;
    return perWeek * sprintWeeks;
  }, [hrsPerPerson3w, sprintWeeks]);

  const reservePct = useMemo(
    () => clamp(bugPct + techPct + unplannedPct + maturityPct, 0, 0.85),
    [bugPct, techPct, unplannedPct, maturityPct]
  );

  const dev = useMemo(() => calcRow(devCount, hrsPerPerson, reservePct), [devCount, hrsPerPerson, reservePct]);
  const qa = useMemo(() => calcRow(qaCount, hrsPerPerson, reservePct), [qaCount, hrsPerPerson, reservePct]);
  const design = useMemo(() => calcRow(designCount, hrsPerPerson, reservePct), [designCount, hrsPerPerson, reservePct]);

  const total = useMemo(
    () => ({
      gross: dev.gross + qa.gross + design.gross,
      reserved: dev.reserved + qa.reserved + design.reserved,
      commit: dev.commit + qa.commit + design.commit,
    }),
    [dev, qa, design]
  );

  const points = useMemo(() => {
    const devPts = hrsPerPointDev > 0 ? dev.commit / hrsPerPointDev : 0;
    const qaPts = hrsPerPointQa > 0 ? qa.commit / hrsPerPointQa : 0;
    const designPts = hrsPerPointDesign > 0 ? design.commit / hrsPerPointDesign : 0;
    return { devPts, qaPts, designPts, totalPts: devPts + qaPts + designPts };
  }, [dev.commit, qa.commit, design.commit, hrsPerPointDev, hrsPerPointQa, hrsPerPointDesign]);

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-500">Capacity Planning (Time-Based + Optional Points)</div>
          <div className="text-3xl font-bold text-slate-900">Sprint capacity table you can actually use</div>
          <div className="max-w-3xl text-sm text-slate-600">
            Plan using delivery hours early, reserve capacity for reality, then optionally convert to points as a bridge while you
            establish true complexity-based velocity.
          </div>
        </div>

        <div className={`grid grid-cols-1 gap-4 ${showPoints ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          <Pill
            label="Total gross capacity"
            value={fmtHours(total.gross)}
            sublabel={`${sprintWeeks}-week sprint • ${fmtHours(hrsPerPerson)} per person`}
          />
          <Pill label="Reserved for risk" value={fmtHours(total.reserved)} sublabel={`${fmtPct(reservePct)} reserved`} />
          <Pill label="Commit capacity" value={fmtHours(total.commit)} sublabel="Use this for committed scope" />
          {showPoints ? (
            <Pill
              label="Commit capacity (proxy points)"
              value={fmtPts(points.totalPts)}
              sublabel="Temporary conversion • replace with velocity"
            />
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-sm font-semibold text-slate-900">Inputs</div>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-xs text-slate-600">Sprint length (weeks)</div>
                <NumInput value={sprintWeeks} onChange={(v) => setSprintWeeks(clamp(v, 1, 6))} min={1} max={6} />
              </div>

              <div className="space-y-2">
                <div className="text-xs text-slate-600">Delivery hrs / person (3 weeks)</div>
                <NumInput value={hrsPerPerson3w} onChange={(v) => setHrsPerPerson3w(clamp(v, 10, 120))} min={10} max={120} />
              </div>

              <div className="col-span-2 flex gap-2">
                <Btn onClick={() => { setSprintWeeks(2); setHrsPerPerson3w(45); }}>2-week preset</Btn>
                <Btn onClick={() => { setSprintWeeks(3); setHrsPerPerson3w(45); }}>3-week preset</Btn>
              </div>
            </div>

            <div className="mt-6 text-sm font-semibold text-slate-900">Team size</div>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <div className="text-xs text-slate-600">Dev</div>
                <NumInput value={devCount} onChange={(v) => setDevCount(clamp(v, 0, 50))} min={0} max={50} />
              </div>
              <div className="space-y-2">
                <div className="text-xs text-slate-600">QA</div>
                <NumInput value={qaCount} onChange={(v) => setQaCount(clamp(v, 0, 50))} min={0} max={50} />
              </div>
              <div className="space-y-2">
                <div className="text-xs text-slate-600">Design</div>
                <NumInput value={designCount} onChange={(v) => setDesignCount(clamp(v, 0, 20))} min={0} max={20} />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">Points conversion (optional)</div>
                <div className="mt-1 text-xs text-slate-500">
                  Temporary bridge to compare with points until velocity exists.
                </div>
              </div>

              <Btn variant={showPoints ? "secondary" : "outline"} onClick={() => setShowPoints((v) => !v)}>
                {showPoints ? "Hide points" : "Show points"}
              </Btn>
            </div>

            {showPoints ? (
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div className="space-y-2">
                  <div className="text-xs text-slate-600">Dev hrs / point</div>
                  <NumInput value={hrsPerPointDev} onChange={(v) => setHrsPerPointDev(clamp(v, 0.5, 40))} min={0.5} max={40} />
                </div>
                <div className="space-y-2">
                  <div className="text-xs text-slate-600">QA hrs / point</div>
                  <NumInput value={hrsPerPointQa} onChange={(v) => setHrsPerPointQa(clamp(v, 0.5, 40))} min={0.5} max={40} />
                </div>
                <div className="space-y-2">
                  <div className="text-xs text-slate-600">Design hrs / point</div>
                  <NumInput value={hrsPerPointDesign} onChange={(v) => setHrsPerPointDesign(clamp(v, 0.5, 60))} min={0.5} max={60} />
                </div>

                <div className="col-span-3 rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-700">
                  Proxy points → Dev: <span className="font-semibold text-slate-900">{fmtPts(points.devPts)}</span>, QA:{" "}
                  <span className="font-semibold text-slate-900">{fmtPts(points.qaPts)}</span>, Design:{" "}
                  <span className="font-semibold text-slate-900">{fmtPts(points.designPts)}</span>
                </div>
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-900">Reserve capacity (make it explicit)</div>
                <div className="mt-1 text-xs text-slate-500">
                  These buckets protect predictability while requirements + process mature.
                </div>
              </div>
              <div className="rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-700">
                Reserved: <span className="font-semibold text-slate-900">{fmtPct(reservePct)}</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="space-y-2">
                <div className="text-xs text-slate-600">Bugs/support (%)</div>
                <NumInput value={Math.round(bugPct * 100)} onChange={(v) => setBugPct(clamp(v / 100, 0, 0.5))} min={0} max={50} />
              </div>
              <div className="space-y-2">
                <div className="text-xs text-slate-600">Tech/infra (%)</div>
                <NumInput value={Math.round(techPct * 100)} onChange={(v) => setTechPct(clamp(v / 100, 0, 0.5))} min={0} max={50} />
              </div>
              <div className="space-y-2">
                <div className="text-xs text-slate-600">Unplanned (%)</div>
                <NumInput value={Math.round(unplannedPct * 100)} onChange={(v) => setUnplannedPct(clamp(v / 100, 0, 0.5))} min={0} max={50} />
              </div>
              <div className="space-y-2">
                <div className="text-xs text-slate-600">Maturity tax (%)</div>
                <NumInput value={Math.round(maturityPct * 100)} onChange={(v) => setMaturityPct(clamp(v / 100, 0, 0.5))} min={0} max={50} />
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <Btn onClick={() => { setBugPct(0.15); setTechPct(0.1); setUnplannedPct(0.1); setMaturityPct(0.15); }}>
                Default reserves
              </Btn>
              <Btn onClick={() => { setBugPct(0.1); setTechPct(0.1); setUnplannedPct(0.05); setMaturityPct(0.1); }}>
                Mature team reserves
              </Btn>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-sm font-semibold text-slate-900">Usable capacity table</div>
          <div className="mt-1 text-xs text-slate-500">
            Compute capacity separately for Dev and QA. Your commit line should be based on the constrained role (often QA).
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[980px] border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs text-slate-600">
                  <th className="border-b border-slate-200 py-3 px-4">Role</th>
                  <th className="border-b border-slate-200 py-3 px-4">People</th>
                  <th className="border-b border-slate-200 py-3 px-4">Gross</th>
                  <th className="border-b border-slate-200 py-3 px-4">Reserved ({fmtPct(reservePct)})</th>
                  <th className="border-b border-slate-200 py-3 px-4">Commit</th>
                  {showPoints ? <th className="border-b border-slate-200 py-3 px-4">Commit (proxy pts)</th> : null}
                </tr>
              </thead>

              <tbody>
                {[
                  { role: "Development", note: "Build + integrate", people: devCount, setPeople: setDevCount, hrsPerPoint: hrsPerPointDev },
                  { role: "QA", note: "Validate + regression + release confidence", people: qaCount, setPeople: setQaCount, hrsPerPoint: hrsPerPointQa },
                  { role: "Design", note: "UX + prototyping + specs", people: designCount, setPeople: setDesignCount, hrsPerPoint: hrsPerPointDesign },
                ].map((r) => {
                  const row = calcRow(r.people, hrsPerPerson, reservePct);
                  const commitPts = r.hrsPerPoint > 0 ? row.commit / r.hrsPerPoint : 0;
                  return (
                    <tr key={r.role} className="border-b border-slate-200 last:border-b-0">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{r.role}</div>
                        <div className="mt-0.5 text-xs text-slate-500">{r.note}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            value={r.people}
                            onChange={(e) => r.setPeople(clamp(parseInt(e.target.value || "0", 10), 0, 50))}
                            className="h-9 w-24 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:ring-2 focus:ring-slate-200"
                          />
                          <span className="text-xs text-slate-500">people</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm tabular-nums text-slate-900">{fmtHours(row.gross)}</td>
                      <td className="py-3 px-4 text-sm tabular-nums text-slate-900">{fmtHours(row.reserved)}</td>
                      <td className="py-3 px-4 text-sm font-semibold tabular-nums text-slate-900">{fmtHours(row.commit)}</td>
                      {showPoints ? (
                        <td className="py-3 px-4 text-sm font-semibold tabular-nums text-slate-900">{fmtPts(commitPts)}</td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>

              <tfoot>
                <tr>
                  <td className="py-3 px-4 text-sm font-semibold text-slate-900">Total</td>
                  <td className="py-3 px-4 text-sm tabular-nums text-slate-900">{devCount + qaCount + designCount}</td>
                  <td className="py-3 px-4 text-sm tabular-nums text-slate-900">{fmtHours(total.gross)}</td>
                  <td className="py-3 px-4 text-sm tabular-nums text-slate-900">{fmtHours(total.reserved)}</td>
                  <td className="py-3 px-4 text-sm font-bold tabular-nums text-slate-900">{fmtHours(total.commit)}</td>
                  {showPoints ? <td className="py-3 px-4 text-sm font-bold tabular-nums text-slate-900">{fmtPts(points.totalPts)}</td> : null}
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold text-slate-700">PM commit line (copy/paste)</div>
            <div className="mt-2 text-sm leading-relaxed text-slate-700">
              We’re planning with time-based capacity while velocity stabilizes. With the current team size, we have{" "}
              <span className="font-semibold">{fmtHours(total.commit)}</span> of commit capacity after reserving{" "}
              <span className="font-semibold">{fmtPct(reservePct)}</span> for bugs, tech, unplanned work, and maturity. We’ll commit to
              outcomes that fit within Dev + QA constraints; everything else remains stretch.
              {showPoints ? (
                <>
                  {" "}That’s roughly <span className="font-semibold">{fmtPts(points.totalPts)}</span> using the current hrs/pt proxy (temporary).
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
