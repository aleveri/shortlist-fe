import { z } from "zod";
import { writeResult } from "./contract.ts";
export { rosterSchema, profileSchema } from "./contract.ts";

export function confirmWrite(path: string, data: unknown) {
  const route = path.split("?")[0];
  if (route === "/api/demos") return z.object({ id: z.string().uuid() }).parse(data);
  const parsed = writeResult.parse(data);
  const parts = route.split("/");
  const action = parts.at(-1) === "applications" ? "add" : parts.at(-1);
  if (parsed.action !== action ||
      (action === "summary") !== (parsed.applicationId === null) ||
      ((action === "present" || action === "withdraw") && parsed.applicationId !== parts.at(-2))) {
    throw new Error("The API did not confirm the requested change.");
  }
  return { id: undefined, ...parsed };
}
