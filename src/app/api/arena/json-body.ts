import { LIMITS } from "@/contracts/arena-api";

export async function readArenaJson(request: Request) {
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "application/json") return { ok: false, code: "UNSUPPORTED_MEDIA_TYPE" } as const;

  const length = request.headers.get("content-length");
  if (length && /^\d+$/.test(length) && Number(length) > LIMITS.bodyBytes) {
    return { ok: false, code: "PAYLOAD_TOO_LARGE" } as const;
  }
  if (!request.body) return { ok: false, code: "INVALID_JSON" } as const;

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > LIMITS.bodyBytes) {
        void reader.cancel().catch(() => {});
        return { ok: false, code: "PAYLOAD_TOO_LARGE" } as const;
      }
      text += decoder.decode(value, { stream: true });
    }
    const json: unknown = JSON.parse(text + decoder.decode());
    return { ok: true, json } as const;
  } catch {
    void reader.cancel().catch(() => {});
    return { ok: false, code: "INVALID_JSON" } as const;
  } finally {
    reader.releaseLock();
  }
}
