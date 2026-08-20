function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function isDerangement<T>(ids: T[], candidate: T[]): boolean {
  return ids.every((id, index) => id !== candidate[index]);
}

/**
 * Assigns each participant a recipient such that nobody is assigned to themselves.
 * Requires at least 3 participants, otherwise the only derangement forces a fixed pair.
 */
export function drawNames(ids: string[]): Record<string, string> {
  if (ids.length < 3) {
    throw new Error("At least 3 participants are required to draw names");
  }

  let recipients = shuffle(ids);
  let attempts = 0;
  while (!isDerangement(ids, recipients)) {
    recipients = shuffle(ids);
    attempts++;
    if (attempts > 1000) {
      throw new Error("Failed to compute a valid draw");
    }
  }

  const assignment: Record<string, string> = {};
  ids.forEach((giver, index) => {
    assignment[giver] = recipients[index];
  });
  return assignment;
}
