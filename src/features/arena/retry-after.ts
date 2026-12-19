export function retryAfterDeadline(response: Response) {
  if (response.status !== 429 && response.status !== 503) return;
  const header = response.headers.get("Retry-After")?.trim();
  if (!header) return;
  const until = /^\d+$/.test(header) ? Date.now() + Number(header) * 1000 : Date.parse(header);
  if (Number.isSafeInteger(until) && until > Date.now()) return until;
}
