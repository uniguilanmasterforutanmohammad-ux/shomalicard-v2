/// <reference types="jest" />

import {
  attachInteractionFlags,
  normalizeReportInput,
} from "./business-interactions";

describe("attachInteractionFlags", () => {
  it("adds saved and liked flags for each business", () => {
    const items = [
      { id: "b1", name: "اول" },
      { id: "b2", name: "دوم" },
    ];

    expect(attachInteractionFlags(items, ["b1"], ["b2"])).toEqual([
      { id: "b1", name: "اول", isSaved: true, isLiked: false },
      { id: "b2", name: "دوم", isSaved: false, isLiked: true },
    ]);
  });
});

describe("normalizeReportInput", () => {
  it("trims reason and details and stores empty details as null", () => {
    expect(
      normalizeReportInput({
        reason: "  اطلاعات نادرست  ",
        details: "  شماره تماس اشتباه است  ",
      }),
    ).toEqual({
      reason: "اطلاعات نادرست",
      details: "شماره تماس اشتباه است",
    });
    expect(normalizeReportInput({ reason: "سایر", details: "   " })).toEqual({
      reason: "سایر",
      details: null,
    });
  });
});
