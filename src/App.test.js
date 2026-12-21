const fs = require("fs");
const path = require("path");

test("links to Multimatch from Games and keeps the original route working", () => {
  const routes = fs.readFileSync(path.join(__dirname, "App.js"), "utf8");
  const home = fs.readFileSync(path.join(__dirname, "pages/Home.tsx"), "utf8");
  expect(home).toMatch(/path: "\/multimatch",\s+title: "Multimatch",[^}]+category: "game"/);
  for (const route of ["/multimatch", "/mutimatch"]) {
    expect(routes).toContain(`path="${route}" element={<Multimatch />}`);
  }
});

test("registers the Vocabulary Shadow Boxing route", () => {
  const source = fs.readFileSync(path.join(__dirname, "App.js"), "utf8");
  expect(source).toContain('/games/vocab/shadow-boxing');
});

test("registers the Soccer Typing route", () => {
  const source = fs.readFileSync(path.join(__dirname, "App.js"), "utf8");
  expect(source).toContain("/typing/soccer");
  expect(source).toContain("SoccerTypingGame");
});
