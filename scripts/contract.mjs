import process from "node:process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const backend = process.env.SHORTLIST_BE || "../shortlist-be";
const source = readFileSync(resolve(backend, "contracts/api.ts"), "utf8").replaceAll("\r\n", "\n");
const target = "app/api/contract.ts";
if (process.argv.includes("--sync")) writeFileSync(target, source);
else if (source !== readFileSync(target, "utf8").replaceAll("\r\n", "\n")) {
  throw new Error("Contract mismatch. Review the backend changes and run npm run sync-contract.");
}
