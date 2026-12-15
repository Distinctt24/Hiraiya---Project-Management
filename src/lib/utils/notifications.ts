/**
 * Pure helper that filters out the acting user, nulls, and duplicate recipient IDs
 * so a user never receives self-notifications or duplicate alerts for one event.
 */
export function dedupeNotificationRecipients(
  candidateIds: (string | null | undefined)[],
  actorId: string
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const id of candidateIds) {
    if (!id || id === actorId || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }

  return result;
}
