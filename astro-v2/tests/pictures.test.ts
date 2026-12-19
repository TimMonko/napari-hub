import { expect, test } from "vitest";
import { pictureCandidates } from "../src/lib/pictures";

test("badges and logos are left out, relative addresses too", () => {
  const html = '<img src="https://img.shields.io/x.png"><img alt="a" src="https://a.org/logo.png"><img src="shot.png"><img src="https://a.org/shot.png?a=1&amp;b=2">';
  expect(pictureCandidates(html)).toEqual(["https://a.org/shot.png?a=1&b=2"]);
});
