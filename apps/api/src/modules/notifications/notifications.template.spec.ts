/// <reference types="jest" />

import {
  renderPositional,
  renderTemplate,
  resolveTemplateArg,
} from "./notifications.template";

describe("renderTemplate", () => {
  it("replaces known placeholders and keeps unknown ones empty", () => {
    const rendered = renderTemplate(
      "{{fullName}} عزیز، {{eventTitle}} انجام شد. {{missing}}",
      { fullName: "علی رضایی", eventTitle: "تأیید کسب‌وکار" },
    );
    expect(rendered).toBe(
      "علی رضایی عزیز، تأیید کسب‌وکار انجام شد. ",
    );
  });

  it("supports numeric context values", () => {
    expect(renderTemplate("کد {{code}}", { code: 12345 })).toBe("کد 12345");
  });
});

describe("renderPositional", () => {
  it("fills positional placeholders in order", () => {
    const rendered = renderPositional(
      "کاربر گرامی {0} ، شما {1} پیام دارید.",
      ["علی رضایی", "۲"],
    );
    expect(rendered).toBe("کاربر گرامی علی رضایی ، شما ۲ پیام دارید.");
  });

  it("replaces missing arguments with empty strings", () => {
    expect(renderPositional("مقدار: {0} و {1}", ["الف"])).toBe("مقدار: الف و ");
  });
});

describe("resolveTemplateArg", () => {
  const vars = { fullName: "علی رضایی" };

  it("resolves known context keys", () => {
    expect(resolveTemplateArg("fullName", vars)).toBe("علی رضایی");
  });

  it("keeps arbitrary literal text", () => {
    expect(resolveTemplateArg("شمالی کارت", vars)).toBe("شمالی کارت");
  });

  it("strips quotes from quoted literals", () => {
    expect(resolveTemplateArg('"متن ثابت"', vars)).toBe("متن ثابت");
  });

  it("returns empty for unknown identifiers", () => {
    expect(resolveTemplateArg("unknownKey", vars)).toBe("");
  });
});
