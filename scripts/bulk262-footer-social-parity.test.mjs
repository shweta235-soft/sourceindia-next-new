import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const footer = readFileSync("src/components/layout/FrontFooter.tsx", "utf8");
const icons = ["BsFacebook", "BsTwitterX", "BsLinkedin", "BsYoutube", "BsInstagram"];
const fields = ["facebook_url", "twitter_url", "linkedin_url", "youtube_url", "instagram_url"];

test("React footer's five platforms stay in exact order", () => {
  assert.deepEqual(
    [...footer.matchAll(/\{ key: "(facebook_url|twitter_url|linkedin_url|youtube_url|instagram_url)", Icon: (Bs\w+), label: "[^"]+" \}/g)]
      .map(m => [m[1], m[2]]),
    fields.map((field, index) => [field, icons[index]])
  );
});

test("All five brand symbols render even when URL is unset", () => {
  assert.match(footer, /socialLinks\.map\(\(\{ key, Icon, label \}\) => \{/);
  assert.match(footer, /return href \? \(/);
  assert.match(footer, /<span key=\{key\} role="img"/);
  assert.doesNotMatch(footer, /\) => h\[key\] \?/);
});

test("External social links require http(s), are accessible and protected", () => {
  assert.match(footer, /parsed\.protocol === "https:" \|\| parsed\.protocol === "http:"/);
  assert.match(footer, /href=\{href\} target="_blank" rel="noopener noreferrer" aria-label=\{label\}/);
  assert.match(footer, /aria-label=\{`\$\{label\} link not configured`\}/);
});

test("Explicit 16px icons, fixed spacing, original footer unaffected", () => {
  assert.match(footer, /width: 16, height: 16, display: "block"/);
  assert.match(footer, /marginRight: 10/);
  assert.match(footer, /className="social-icons"/);
  assert.match(footer, /className="copyrightsection bg-white"/);
  assert.match(footer, /const helpLinks = /);
});