import { describe, expect, it } from "vitest";
import { categoryClient } from "src/api/client/category";
import { serveEndpoint } from "test/utils/endpoint";

describe("categoryClient", () => {
  it("should GET the categories without parameters and return them", async () => {
    const categories = [{ id: 1, name: "Python" }];
    const onRequest = serveEndpoint("get", "/v1/api/categories", categories);

    const response = await categoryClient.categoryList();

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/v1/api/categories",
      query: {},
      body: undefined,
    });
    expect(response.data).toEqual(categories);
  });
});
