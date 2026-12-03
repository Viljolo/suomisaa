import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseAllDocuments } from "yaml";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "e2e", "maestro");
const files = readdirSync(root).filter((name) => name.endsWith(".yaml"));
if (!files.length) {
  console.error("No Maestro flows found");
  process.exit(1);
}

for (const name of files) {
  const raw = readFileSync(join(root, name), "utf8");
  const documents = parseAllDocuments(raw);
  const header = documents[0]?.toJS();
  if (!header || typeof header !== "object" || Array.isArray(header)) {
    throw new Error(`${name} must be a YAML mapping with appId`);
  }
  if (header.appId !== "com.leaplaboratory.suomisaa") {
    throw new Error(`${name} appId must be com.leaplaboratory.suomisaa`);
  }
  if (documents.length < 2 || !Array.isArray(documents[1]?.toJS())) {
    throw new Error(`${name} must list Maestro steps after the separator`);
  }
  if (!raw.includes("\n---\n")) {
    throw new Error(`${name} is missing the Maestro document separator`);
  }
  const steps = raw.split("\n---\n")[1];
  if (!steps.includes("- ")) {
    throw new Error(`${name} has no steps`);
  }
  console.log(`ok ${name}`);
}
