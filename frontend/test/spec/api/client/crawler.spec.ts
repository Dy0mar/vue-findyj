import { describe, expect, it } from "vitest";
import { crawlerClient } from "src/api/client/crawler";
import { serveEndpoint } from "test/utils/endpoint";

describe("crawlerClient", () => {
  it("should GET run-parse without parameters and return the counts", async () => {
    const onRequest = serveEndpoint("get", "/v1/api/crawler/run-parse", { created: 3, removed: 1 });

    const response = await crawlerClient.runParse();

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/v1/api/crawler/run-parse",
      query: {},
      body: undefined,
    });
    expect(response.data).toEqual({ created: 3, removed: 1 });
  });

  it("should send the category as the only query parameter of run-parse", async () => {
    const onRequest = serveEndpoint("get", "/v1/api/crawler/run-parse", { created: 3, removed: 1 });

    await crawlerClient.runParse({ data: { category: "Python" } });

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/v1/api/crawler/run-parse",
      query: { category: "Python" },
      body: undefined,
    });
  });
});
