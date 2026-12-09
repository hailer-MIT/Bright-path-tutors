import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("uses the purchased root domain as the production account origin", () => {
  const source = readFileSync("wrangler.jsonc", "utf8");
  const configuration = JSON.parse(source.replace(/^\s*\/\/.*$/gm, "")) as {
    vars: { BETTER_AUTH_URL: string };
  };
  expect(configuration.vars.BETTER_AUTH_URL).toBe("https://raeytutors.com");
});
