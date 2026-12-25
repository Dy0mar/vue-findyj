import { describe, expect, it } from "vitest";
import { stopWordsDescriptionClient } from "src/api/client/stop-words-description";
import { serveEndpoint } from "test/utils/endpoint";

describe("stopWordsDescriptionClient", () => {
  it("should GET the words without parameters and return them", async () => {
    const words = [{ id: 1, word: "gambling" }];
    const onRequest = serveEndpoint("get", "/v1/api/stop-words/description", words);

    const response = await stopWordsDescriptionClient.list();

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/v1/api/stop-words/description",
      query: {},
      body: undefined,
    });
    expect(response.data).toEqual(words);
  });

  it("should POST the new word as the JSON body and return the answer", async () => {
    const onRequest = serveEndpoint("post", "/v1/api/stop-words/description", { id: 3, word: "gambling" });

    const response = await stopWordsDescriptionClient.create({ data: { word: "gambling" } });

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "POST",
      path: "/v1/api/stop-words/description",
      query: {},
      contentType: "application/json",
      body: { word: "gambling" },
    });
    expect(response.data).toEqual({ id: 3, word: "gambling" });
  });

  it("should DELETE the URL of the word and return the answer", async () => {
    const onRequest = serveEndpoint("delete", "/v1/api/stop-words/description/7", { deleted: 7 });

    const response = await stopWordsDescriptionClient.delete({ params: { id: 7 } });

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "DELETE",
      path: "/v1/api/stop-words/description/7",
      query: {},
      body: undefined,
    });
    expect(response.data).toEqual({ deleted: 7 });
  });

  it("should GET apply without parameters and return the answer", async () => {
    const onRequest = serveEndpoint("get", "/v1/api/stop-words/description/apply", { banned: 2 });

    const response = await stopWordsDescriptionClient.apply();

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/v1/api/stop-words/description/apply",
      query: {},
      body: undefined,
    });
    expect(response.data).toEqual({ banned: 2 });
  });

  it("should send the category as the only query parameter of apply", async () => {
    const onRequest = serveEndpoint("get", "/v1/api/stop-words/description/apply", { banned: 2 });

    await stopWordsDescriptionClient.apply({ data: { category: "Python" } });

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/v1/api/stop-words/description/apply",
      query: { category: "Python" },
      body: undefined,
    });
  });
});
