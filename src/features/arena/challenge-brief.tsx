import type { Challenge } from "@/types/arena";
import { Card } from "@/components/ui";

export function ChallengeSource({ source }: { source: Challenge["source"] }) {
  return (
    <div className="space-y-1 text-sm text-[var(--arena-text-secondary)]">
      <p>Source: {source.title} ({source.kind})</p>
      <p>Rights: {source.rights.replaceAll("_", " ")}. {source.rightsNote}</p>
      {source.url && <p className="break-all">{source.url}</p>}
    </div>
  );
}

export function ChallengeBrief({ challenge }: { challenge: Challenge }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h2 className="text-xl font-semibold text-[var(--arena-text-primary)]">
            Challenge Brief
          </h2>
          <p className="mt-3 leading-relaxed text-[var(--arena-text-secondary)]">
            {challenge.context}
          </p>

          <h3 className="mt-6 text-base font-semibold text-[var(--arena-text-primary)]">
            Expected Output
          </h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--arena-text-secondary)]">
            {challenge.expectedOutput.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Card>

        <Card variant="subtle" className="p-6">
          <h2 className="text-xl font-semibold text-[var(--arena-text-primary)]">
            Constraints
          </h2>
          <ul className="mt-3 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-[var(--arena-text-secondary)]">
            {challenge.constraints.map((constraint) => (
              <li key={constraint}>{constraint}</li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-[var(--arena-text-primary)]">
              Evaluation Rubric
            </h2>
            <p className="text-sm text-[var(--arena-text-secondary)]">
              {challenge.rubric.status.replaceAll("_", " ")} rubric
            </p>
          </div>

        </div>

        <div className="mt-5 overflow-x-auto">
          <table aria-label="Rubric criteria and weights" className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--arena-border-strong)] text-[var(--arena-text-primary)]">
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Criterion
                </th>
                <th scope="col" className="py-3 pr-4 font-semibold">
                  What Judges Look For
                </th>
                <th scope="col" className="py-3 text-right font-semibold">
                  Weight
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--arena-border-subtle)]">
              {challenge.rubric.criteria.map((criterion) => (
                <tr key={criterion.id}>
                  <th scope="row" className="py-3.5 pr-4 text-left align-top font-medium text-[var(--arena-text-primary)]">
                    {criterion.name}
                  </th>
                  <td className="py-3.5 pr-4 align-top leading-relaxed text-[var(--arena-text-secondary)]">
                    {criterion.description}
                    <p className="mt-2 font-medium">Scale {criterion.scale.min}–{criterion.scale.max}</p>
                    <ul className="mt-1 space-y-1">
                      {criterion.levels.map(level => <li key={level.score}>{level.score} — {level.description}</li>)}
                    </ul>
                  </td>
                  <td className="tabular-nums py-3.5 text-right align-top font-medium text-[var(--arena-text-primary)]">
                    {criterion.weight}%
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[var(--arena-border-strong)] font-semibold text-[var(--arena-text-primary)]">
                <td colSpan={2} className="py-3.5 pr-4">
                  Total Rubric Weight
                </td>
                <td className="tabular-nums py-3.5 text-right">
                  {challenge.rubric.criteria.reduce((sum, criterion) => sum + criterion.weight, 0)}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </div>
  );
}
