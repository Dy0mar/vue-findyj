import { http } from "msw";
import { effectScope, ref } from "vue";
import { useQuery } from "@tanstack/vue-query";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { queryClient } from "src/queryClient";
import { categoryQuery } from "src/api/query/category";
import { stopWordsTitleQuery } from "src/api/query/stop-words-title";
import { stopWordsDescriptionQuery } from "src/api/query/stop-words-description";
import { HttpResponse, server } from "test/utils/server";
import { waitForSideEffects } from "test/utils/misc";

const categories = [
  { id: 1, name: "Python" },
  { id: 2, name: "Front-end" },
];

function serveCategories() {
  const onRequest = vi.fn();
  server.use(
    http.get("/v1/api/categories", () => {
      onRequest();
      return HttpResponse.json(categories);
    }),
  );
  return onRequest;
}

async function loadCategoryList() {
  const scope = effectScope();
  const query = scope.run(() => useQuery(categoryQuery.categoryList(), queryClient))!;
  onTestFinished(() => scope.stop());
  await query.suspense();
  return { query, scope };
}

describe("categoryQuery", () => {
  describe("categoryList", () => {
    it("should give the consumer the categories from the server", async () => {
      serveCategories();

      const { query } = await loadCategoryList();

      expect(query.data.value).toEqual(categories);
    });

    it("should give a second consumer the loaded categories without another request", async () => {
      const onRequest = serveCategories();
      await loadCategoryList();

      const { query } = await loadCategoryList();
      await waitForSideEffects();

      expect(query.data.value).toEqual(categories);
      expect(onRequest).toHaveBeenCalledOnce();
    });

    it("should not request the categories again after the consumer is mounted again", async () => {
      const onRequest = serveCategories();
      const first = await loadCategoryList();
      first.scope.stop();
      await waitForSideEffects();

      const { query } = await loadCategoryList();
      await waitForSideEffects();

      expect(query.data.value).toEqual(categories);
      expect(onRequest).toHaveBeenCalledOnce();
    });

    it("should report an error when the server fails to load the categories", async () => {
      server.use(http.get("/v1/api/categories", () => new HttpResponse(null, { status: 500 })));
      const scope = effectScope();
      onTestFinished(() => scope.stop());

      const query = scope.run(() => useQuery(categoryQuery.categoryList(), queryClient))!;

      await vi.waitFor(() => expect(query.error.value).toMatchObject({ response: { status: 500 } }));
    });

    it.each([
      { list: "title", stopWords: stopWordsTitleQuery },
      { list: "description", stopWords: stopWordsDescriptionQuery },
    ])("should keep the categories apart from the $list stop words", async ({ list, stopWords }) => {
      const words = [{ id: 3, word: "junior" }];
      serveCategories();
      server.use(http.get(`/v1/api/stop-words/${list}`, () => HttpResponse.json(words)));
      const { query } = await loadCategoryList();
      const scope = effectScope();
      onTestFinished(() => scope.stop());

      const other = scope.run(() => useQuery((stopWords as typeof stopWordsTitleQuery).list(ref(true)), queryClient))!;
      await other.suspense();

      expect(other.data.value).toEqual(words);
      expect(query.data.value).toEqual(categories);
    });
  });
});
