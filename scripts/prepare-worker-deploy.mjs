import { readFile, writeFile } from "node:fs/promises";

const configPath = new URL("../dist/server/wrangler.json", import.meta.url);
const config = JSON.parse(await readFile(configPath, "utf8"));

config.name = "moi-karty-byn-rub";
config.d1_databases = [
  {
    binding: "DB",
    database_name: "moi-karty-savings",
    database_id: "c7ccdf3b-13b1-4006-9d6a-87d7d5ecd75b",
    migrations_dir: "../../drizzle",
  },
];
config.triggers = { crons: ["0 17 * * *"] };
config.observability = { enabled: true };

await writeFile(configPath, `${JSON.stringify(config)}\n`);
