import { describe, expect, it } from "vitest";
import { stopWordsTitleClient } from "src/api/client/stop-words-title";
import { serveEndpoint } from "test/utils/endpoint";

describe("stopWordsTitleClient", () => {
  it("should GET the words without parameters and return them", async () => {
    const words = [{ id: 1, word: "junior" }];
    const onRequest = serveEndpoint("get", "/v1/api/stop-words/title", words);

    const response = await stopWordsTitleClient.list();

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/v1/api/stop-words/title",
      query: {},
      body: undefined,
    });
    expect(response.data).toEqual(words);
  });

  it("should POST the new word as the JSON body and return the answer", async () => {
    const onRequest = serveEndpoint("post", "/v1/api/stop-words/title", { id: 3, word: "junior" });

    const response = await stopWordsTitleClient.create({ data: { word: "junior" } });

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "POST",
      path: "/v1/api/stop-words/title",
      query: {},
      contentType: "application/json",
      body: { word: "junior" },
    });
    expect(response.data).toEqual({ id: 3, word: "junior" });
  });

  it("should DELETE the URL of the word and return the answer", async () => {
    const onRequest = serveEndpoint("delete", "/v1/api/stop-words/title/7", { deleted: 7 });

    const response = await stopWordsTitleClient.delete({ params: { id: 7 } });

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "DELETE",
      path: "/v1/api/stop-words/title/7",
      query: {},
      body: undefined,
    });
    expect(response.data).toEqual({ deleted: 7 });
  });

  it("should GET apply without parameters and return the answer", async () => {
    const onRequest = serveEndpoint("get", "/v1/api/stop-words/title/apply", { banned: 2 });

    const response = await stopWordsTitleClient.apply();

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/v1/api/stop-words/title/apply",
      query: {},
      body: undefined,
    });
    expect(response.data).toEqual({ banned: 2 });
  });
});
