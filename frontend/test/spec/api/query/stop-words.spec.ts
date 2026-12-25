import { delay, http } from "msw";
import { effectScope, ref } from "vue";
import { useMutation, useQuery } from "@tanstack/vue-query";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import type { StopWord } from "src/types/models/vacancy/vacancy";
import { queryClient } from "src/queryClient";
import { stopWordsTitleQuery } from "src/api/query/stop-words-title";
import { stopWordsDescriptionQuery } from "src/api/query/stop-words-description";
import { HttpResponse, server } from "test/utils/server";
import { waitForSideEffects } from "test/utils/misc";

type StopWordsQuery = typeof stopWordsTitleQuery | typeof stopWordsDescriptionQuery;

const title = {
  name: "stopWordsTitleQuery",
  query: stopWordsTitleQuery,
  url: "/v1/api/stop-words/title",
  words: [
    { id: 1, word: "junior" },
    { id: 2, word: "lead" },
  ],
};

const description = {
  name: "stopWordsDescriptionQuery",
  query: stopWordsDescriptionQuery,
  url: "/v1/api/stop-words/description",
  words: [
    { id: 1, word: "php" },
    { id: 2, word: "gambling" },
  ],
};

function serveStopWords({ url, words }: { url: string; words: StopWord[] }) {
  let stored = words;
  const onList = vi.fn();
  const onCreate = vi.fn();
  const onDelete = vi.fn();
  server.use(
    http.get(url, () => {
      onList();
      return HttpResponse.json(stored);
    }),
    http.post(url, async ({ request }) => {
      const body = (await request.json()) as { word: string };
      onCreate(body);
      stored = [...stored, { id: 3, ...body }];
      return new HttpResponse(null, { status: 201 });
    }),
    http.delete(`${url}/:id`, ({ request, params }) => {
      onDelete(new URL(request.url).pathname);
      stored = stored.filter((item) => item.id !== Number(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return { onList, onCreate, onDelete };
}

function mountList(query: StopWordsQuery, isEnabled = true) {
  const enabled = ref(isEnabled);
  const scope = effectScope();
  const list = scope.run(() => useQuery((query as typeof stopWordsTitleQuery).list(enabled), queryClient))!;
  onTestFinished(() => scope.stop());
  return { list, enabled, scope };
}

async function loadList(query: StopWordsQuery) {
  const mounted = mountList(query);
  await mounted.list.suspense();
  return mounted;
}

async function createWord(query: StopWordsQuery, word: string) {
  const scope = effectScope();
  const { mutateAsync } = scope.run(() => useMutation(query.create(), queryClient))!;
  onTestFinished(() => scope.stop());
  await mutateAsync({ word });
}

async function deleteWord(query: StopWordsQuery, id: number) {
  const scope = effectScope();
  const { mutateAsync } = scope.run(() => useMutation(query.delete(), queryClient))!;
  onTestFinished(() => scope.stop());
  await mutateAsync(id);
}

describe.each([
  { ...title, other: description },
  { ...description, other: title },
])("$name", ({ query, url, words, other }) => {
  const mutations = [
    {
      mutation: "create",
      method: "post" as const,
      path: url,
      run: () => createWord(query, "remote"),
      expected: [...words, { id: 3, word: "remote" }],
    },
    {
      mutation: "delete",
      method: "delete" as const,
      path: `${url}/2`,
      run: () => deleteWord(query, 2),
      expected: words.slice(0, 1),
    },
  ];

  describe("list", () => {
    it("should return the words from the server", async () => {
      serveStopWords({ url, words });

      const { list } = await loadList(query);

      expect(list.data.value).toEqual(words);
    });

    it("should not request the words while disabled", async () => {
      const { onList } = serveStopWords({ url, words });

      mountList(query, false);
      await waitForSideEffects();

      expect(onList).not.toHaveBeenCalled();
    });

    it("should request the words once it becomes enabled", async () => {
      const { onList } = serveStopWords({ url, words });
      const { list, enabled } = mountList(query, false);

      enabled.value = true;

      await vi.waitFor(() => expect(list.data.value).toEqual(words));
      expect(onList).toHaveBeenCalledOnce();
    });

    it("should not request the words again after it is mounted again", async () => {
      const { onList } = serveStopWords({ url, words });
      const first = await loadList(query);
      first.scope.stop();
      await waitForSideEffects();

      const { list } = await loadList(query);
      await waitForSideEffects();

      expect(list.data.value).toEqual(words);
      expect(onList).toHaveBeenCalledOnce();
    });

    it("should keep its words apart from the other list", async () => {
      serveStopWords({ url, words });
      serveStopWords(other);
      const { list } = await loadList(query);

      const { list: otherList } = await loadList(other.query);

      expect(list.data.value).toEqual(words);
      expect(otherList.data.value).toEqual(other.words);
    });

    it("should report an error when the server fails to load the words", async () => {
      server.use(http.get(url, () => new HttpResponse(null, { status: 500 })));

      const { list } = mountList(query);

      await vi.waitFor(() => expect(list.error.value).toMatchObject({ response: { status: 500 } }));
    });
  });

  describe("create", () => {
    it("should post the new word to the list URL", async () => {
      const { onCreate } = serveStopWords({ url, words });

      await createWord(query, "remote");

      expect(onCreate).toHaveBeenCalledExactlyOnceWith({ word: "remote" });
    });

    it("should reject when the server fails", async () => {
      server.use(http.post(url, () => new HttpResponse(null, { status: 500 })));

      const result = createWord(query, "remote");

      await expect(result).rejects.toMatchObject({ response: { status: 500 } });
    });
  });

  describe("delete", () => {
    it("should send a DELETE to the URL of the word", async () => {
      const { onDelete } = serveStopWords({ url, words });

      await deleteWord(query, 2);

      expect(onDelete).toHaveBeenCalledExactlyOnceWith(`${url}/2`);
    });

    it("should reject when the server fails", async () => {
      server.use(http.delete(`${url}/2`, () => new HttpResponse(null, { status: 500 })));

      const result = deleteWord(query, 2);

      await expect(result).rejects.toMatchObject({ response: { status: 500 } });
    });
  });

  describe.each(mutations)("cache after $mutation", ({ method, path, run, expected }) => {
    it("should show the new server list to a mounted consumer", async () => {
      serveStopWords({ url, words });
      const { list } = await loadList(query);

      await run();

      await vi.waitFor(() => expect(list.data.value).toEqual(expected));
    });

    it("should show the new server list once a disabled consumer is enabled again", async () => {
      serveStopWords({ url, words });
      const { list, enabled } = await loadList(query);
      enabled.value = false;
      await run();

      enabled.value = true;

      await vi.waitFor(() => expect(list.data.value).toEqual(expected));
    });

    it("should not reload the other stop word list", async () => {
      serveStopWords({ url, words });
      const { onList: onOtherList } = serveStopWords(other);
      await loadList(query);
      const { list: otherList } = await loadList(other.query);

      await run();
      await waitForSideEffects();

      expect(onOtherList).toHaveBeenCalledOnce();
      expect(otherList.data.value).toEqual(other.words);
    });

    it("should stay pending while the list is reloading", async () => {
      serveStopWords({ url, words });
      await loadList(query);
      const onReload = vi.fn();
      const onDone = vi.fn();
      server.use(
        http.get(url, async () => {
          onReload();
          await delay("infinite");
        }),
      );

      void run().then(onDone);
      await vi.waitFor(() => expect(onReload).toHaveBeenCalledOnce());
      await waitForSideEffects();

      expect(onDone).not.toHaveBeenCalled();
    });

    it("should not reload the list when the server fails", async () => {
      const { onList } = serveStopWords({ url, words });
      server.use(http[method](path, () => new HttpResponse(null, { status: 500 })));
      await loadList(query);

      await Promise.allSettled([run()]);
      await waitForSideEffects();

      expect(onList).toHaveBeenCalledOnce();
    });
  });
});
