/// <reference types="jest" />

import {
  buildPublicBusinessOrderBy,
  buildPublicBusinessWhere,
} from "./business-query";
import { randomPublicCode } from "./public-code";

describe("buildPublicBusinessWhere", () => {
  it("searches by business name, manager name and owner full name", () => {
    const where = buildPublicBusinessWhere({ search: "رضایی" });

    expect(where.status).toBe("ACTIVE");
    expect(where.OR).toEqual(
      expect.arrayContaining([
        { name: { contains: "رضایی", mode: "insensitive" } },
        { managerName: { contains: "رضایی", mode: "insensitive" } },
        {
          owner: {
            fullName: { contains: "رضایی", mode: "insensitive" },
          },
        },
      ]),
    );
  });

  it("filters by city and category slugs", () => {
    const where = buildPublicBusinessWhere({
      city: "rasht",
      category: "cafe",
    });

    expect(where.city).toEqual({ slug: "rasht" });
    expect(where.category).toEqual({ slug: "cafe" });
  });
});

describe("buildPublicBusinessOrderBy", () => {
  it("defaults to newest first", () => {
    expect(buildPublicBusinessOrderBy()).toEqual([{ createdAt: "desc" }]);
  });

  it("sorts by rating for popular and review count for reviews", () => {
    expect(buildPublicBusinessOrderBy("popular")[0]).toEqual({
      ratingAverage: "desc",
    });
    expect(buildPublicBusinessOrderBy("reviews")[0]).toEqual({
      reviewCount: "desc",
    });
  });

  it("sorts alphabetically by name", () => {
    expect(buildPublicBusinessOrderBy("alphabet")).toEqual([{ name: "asc" }]);
  });
});

describe("randomPublicCode", () => {
  it("returns a five digit numeric string", () => {
    for (let index = 0; index < 50; index += 1) {
      expect(randomPublicCode()).toMatch(/^[1-9]\d{4}$/);
    }
  });
});
