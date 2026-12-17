import type { Challenge } from "@/types/arena";

export const challengeFixtures = [
  {
    id: "campus-room-pilot",
    title: "Campus Room Booking Pilot",
    description: "Propose a two-week pilot to reduce double bookings for shared campus rooms. Defend what you would build, how you would measure success, and when you would stop the pilot.",
    domain: "product",
    difficulty: "intermediate",
    durationMinutes: 35,
    context: "In this fictional scenario, six student clubs share three rooms and request slots through a group chat. A volunteer reconciles requests with a spreadsheet. In a synthetic baseline of 40 requests, eight required manual conflict resolution. One developer and one volunteer can spend at most 12 hours each preparing and running a two-week pilot.",
    expectedOutput: [
      "Submit a text proposal under 700 words explaining the target users, failure in the current workflow, and proposed booking flow.",
      "Describe one booking conflict, how the proposed flow handles it, and what the volunteer does if the system fails.",
      "Specify a pilot metric with a numerator, denominator, target, and a decision rule for continuing or stopping. Separate supplied baseline figures from assumptions.",
    ],
    constraints: [
      "Keep the pilot to the three rooms, six clubs, and stated time budget. No paid services or campus-wide rollout.",
      "Use synthetic schedules and aggregate counts only. Do not collect names, contact details, or real participant records.",
      "A clickable prototype is optional. The submission is a proposal, so describe planned outcomes as hypotheses.",
    ],
    source: {
      title: "HUSTLY SHADOW-ARENA original simulation",
      kind: "synthetic",
      rights: "synthetic",
      rightsNote: "Original fictional exercise for practice and demo use. All figures are synthetic. No official contest materials are used.",
    },
    rubric: {
      status: "simulation",
      criteria: [
        {
          id: "problem-and-evidence",
          name: "Problem and evidence",
          description: "Explain who experiences the conflict, what causes it, and what the supplied baseline can support.",
          weight: 25,
          scale: { min: 0, max: 5 },
          levels: [
            { score: 0, description: "No specific user problem or supporting evidence." },
            { score: 3, description: "Identifies the users and failure, and cites the baseline with limited discussion of assumptions." },
            { score: 5, description: "Explains the conflict mechanism using the supplied counts and identifies what the baseline cannot establish." },
          ],
        },
        {
          id: "feasibility",
          name: "Feasibility and safeguards",
          description: "Fit the proposed flow to the pilot budget, resolve conflicts, and preserve a workable fallback.",
          weight: 35,
          scale: { min: 0, max: 5 },
          levels: [
            { score: 0, description: "No implementable flow within the constraints." },
            { score: 3, description: "Proposes a feasible flow and addresses a conflict, with an incomplete fallback or workload estimate." },
            { score: 5, description: "Shows who does what within the time budget, handles a concrete conflict and failure, and respects the data constraints." },
          ],
        },
        {
          id: "measurement-and-decision",
          name: "Measurement and decision",
          description: "Define a measurable pilot outcome and explain how it informs a decision under uncertainty.",
          weight: 40,
          scale: { min: 0, max: 5 },
          levels: [
            { score: 0, description: "No measurable outcome or decision rule." },
            { score: 3, description: "Defines a metric and target, with an incomplete comparison plan or stop rule." },
            { score: 5, description: "Defines numerator, denominator, target and decision rule, compares against the supplied baseline, and explains one limitation of the pilot evidence." },
          ],
        },
      ],
    },
  },
] satisfies Challenge[];
