import { http } from "msw";
import { effectScope } from "vue";
import { useQuery } from "@tanstack/vue-query";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { queryClient } from "src/queryClient";
import { categoryQuery } from "src/api/query/category";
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
  });
});
