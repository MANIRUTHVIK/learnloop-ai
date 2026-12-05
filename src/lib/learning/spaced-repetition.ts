export type RecallRating = "again" | "hard" | "good" | "easy";

const RATING_QUALITY: Record<RecallRating, number> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
};

export function computeNextReview(params: {
  rating: RecallRating;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
}) {
  const quality = RATING_QUALITY[params.rating];
  let repetitions = params.repetitions;
  let intervalDays = params.intervalDays;
  let easeFactor = params.easeFactor;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    if (params.rating === "easy") {
      intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * 1.3));
    }
    repetitions += 1;
  }

  easeFactor =
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;

  const nextReviewAt = new Date();
  nextReviewAt.setDate(nextReviewAt.getDate() + intervalDays);

  return {
    intervalDays,
    easeFactor: Math.round(easeFactor * 100) / 100,
    repetitions,
    nextReviewAt,
  };
}
