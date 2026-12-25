import { describe, expect, it } from "vitest";
import { EDITED } from "./constants.js";
import { editedBase, renderedOption, selectedOption, variantChoices } from "./store.js";

const entry = { id: "title", options: ["after", "before"] };
const changeInVariant = {
  kind: "text" as const,
  id: "t",
  url: "/ja",
  selector: "h1",
  components: ["Title"],
  before: "見出し",
  after: "新しい見出し",
  variant: { id: "title", option: "after" },
};

describe("variant selection", () => {
  it("adds the edited pseudo-option only when trial changes exist inside", () => {
    const s = { changes: [changeInVariant], variants: [entry], selection: {} };
    expect(editedBase(s, entry)).toBe("after");
    expect(variantChoices(s, entry)).toEqual(["after", "before", EDITED]);
    expect(variantChoices({ ...s, changes: [] }, entry)).toEqual(["after", "before"]);
  });

  it("renders the base option while edited is selected", () => {
    const s = { changes: [changeInVariant], variants: [entry], selection: { title: EDITED } };
    expect(selectedOption(s, entry)).toBe(EDITED);
    expect(renderedOption(s, entry)).toBe("after");
  });

  it("falls back to the first option for unset or unknown selections", () => {
    const s = { changes: [], variants: [entry], selection: { title: "removed" } };
    expect(selectedOption(s, entry)).toBe("after");
    expect(renderedOption({ ...s, selection: {} }, entry)).toBe("after");
  });

  it("the edited value cannot collide with a user option named like the label", () => {
    const named = { id: "x", options: ["編集後", "Edited"] };
    const s = { changes: [], variants: [named], selection: { x: "編集後" } };
    expect(selectedOption(s, named)).toBe("編集後");
    expect(variantChoices(s, named)).toEqual(["編集後", "Edited"]);
  });
});
