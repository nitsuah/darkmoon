import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import lock from "../../package-lock.json";

const dir = ".github/workflows";

describe("Playwright browser image", () => {
  it("matches the installed @playwright/test in every workflow", () => {
    const version = lock.packages["node_modules/@playwright/test"].version;
    const tags = readdirSync(dir).flatMap((file) =>
      Array.from(
        readFileSync(`${dir}/${file}`, "utf8").matchAll(
          /mcr\.microsoft\.com\/playwright:v([\d.]+)-/g,
        ),
        (match) => `${file}: ${match[1]}`,
      ),
    );
    expect(tags.length).toBeGreaterThan(0);
    expect(tags.filter((tag) => !tag.endsWith(` ${version}`))).toEqual([]);
  });
});
