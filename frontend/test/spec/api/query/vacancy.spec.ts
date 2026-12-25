import { http } from "msw";
import { effectScope, ref } from "vue";
import { range } from "lodash";
import { useInfiniteQuery, useMutation } from "@tanstack/vue-query";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import type { Pages } from "src/api/query/types";
import type { VacancyDetailOut, VacancyStatusType } from "src/types/models/vacancy/vacancy";
import { queryClient } from "src/queryClient";
import { vacancyQuery } from "src/api/query/vacancy";
import { VacancyStatus } from "src/constants";
import { HttpResponse, server } from "test/utils/server";
import { VacancyDetailOutFactory } from "test/utils/factories/vacancy";

type Filters = { status: VacancyStatusType; category: string; search?: string };
type PatchVariables = { v_id: number; status?: VacancyStatusType; read?: boolean; full_description?: string | null };

const listUrl = vacancyQuery.client.path.list();
const newPython: Filters = { status: VacancyStatus.NEW, category: "Python" };
const newPythonDjango: Filters = { status: VacancyStatus.NEW, category: "Python", search: "django" };
const appliedPython: Filters = { status: VacancyStatus.APPLIED, category: "Python" };

function createVacancy(v_id: number, override: Partial<VacancyDetailOut> = {}) {
  return new VacancyDetailOutFactory().create({
    v_id,
    status: VacancyStatus.NEW,
    category: "Python",
    read: false,
    full_description: null,
    ...override,
  });
}

function createVacancies(ids: number[]) {
  return ids.map((v_id) => createVacancy(v_id));
}

function ids(from: number, to: number) {
  return range(from, to + 1);
}

function listKey(filters: Filters) {
  return vacancyQuery.vacanciesList(ref(filters.status), ref(filters.category), ref(filters.search)).queryKey;
}

function seedList(filters: Filters, pages: VacancyDetailOut[][], count = pages.flat().length) {
  queryClient.setQueryData<Pages<VacancyDetailOut>>(listKey(filters), {
    pages: pages.map((items) => ({ count, items })),
    pageParams: pages.map((_, index) => index * 10),
  });
}

function cachedList(filters: Filters) {
  return queryClient.getQueryData<Pages<VacancyDetailOut>>(listKey(filters));
}

function cachedIds(filters: Filters) {
  return cachedList(filters)?.pages.map((page) => page.items.map((item) => item.v_id));
}

function serveVacancies(vacancies: VacancyDetailOut[]) {
  const onRequest = vi.fn();
  server.use(
    http.get(listUrl, ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams);
      onRequest(params);
      const offset = Number(params.offset);
      return HttpResponse.json({
        count: vacancies.length,
        items: vacancies.slice(offset, offset + Number(params.limit)),
      });
    }),
  );
  return onRequest;
}

function onPatchOf(v_id: number) {
  const onPatch = vi.fn();
  server.use(
    http.patch(vacancyQuery.client.path.detail({ v_id }), async ({ request }) => {
      onPatch(await request.json());
      return HttpResponse.json({});
    }),
  );
  return onPatch;
}

async function loadVacancyList(filters: Filters) {
  const status = ref(filters.status);
  const category = ref(filters.category);
  const search = ref(filters.search);
  const scope = effectScope();
  const query = scope.run(() => useInfiniteQuery(vacancyQuery.vacanciesList(status, category, search), queryClient))!;
  onTestFinished(() => scope.stop());
  await query.suspense();
  return { query, status, category, search };
}

async function patchVacancy(variables: PatchVariables) {
  const scope = effectScope();
  const { mutateAsync } = scope.run(() => useMutation(vacancyQuery.patchVacancy(), queryClient))!;
  onTestFinished(() => scope.stop());
  return await mutateAsync(variables);
}

describe("vacancyQuery", () => {
  describe("vacanciesList", () => {
    it("should request the first page with the list filters", async () => {
      const onRequest = serveVacancies([]);

      await loadVacancyList(newPythonDjango);

      expect(onRequest).toHaveBeenCalledExactlyOnceWith({
        status: VacancyStatus.NEW,
        category: "Python",
        search: "django",
        offset: "0",
        limit: "10",
      });
    });

    it("should return the first page from the server", async () => {
      serveVacancies(createVacancies(ids(1, 12)));

      const { query } = await loadVacancyList(newPython);

      expect(query.data.value?.pages.map((page) => page.items.map((item) => item.v_id))).toEqual([ids(1, 10)]);
      expect(query.data.value?.pages[0]?.count).toBe(12);
    });

    it("should request the second page from offset 10", async () => {
      const onRequest = serveVacancies(createVacancies(ids(1, 25)));
      const { query } = await loadVacancyList(newPython);

      await query.fetchNextPage();

      expect(onRequest).toHaveBeenLastCalledWith({
        status: VacancyStatus.NEW,
        category: "Python",
        offset: "10",
        limit: "10",
      });
      expect(cachedIds(newPython)).toEqual([ids(1, 10), ids(11, 20)]);
    });

    it("should request the third page from offset 20", async () => {
      const onRequest = serveVacancies(createVacancies(ids(1, 25)));
      const { query } = await loadVacancyList(newPython);
      await query.fetchNextPage();

      await query.fetchNextPage();

      expect(onRequest).toHaveBeenLastCalledWith({
        status: VacancyStatus.NEW,
        category: "Python",
        offset: "20",
        limit: "10",
      });
      expect(cachedIds(newPython)).toEqual([ids(1, 10), ids(11, 20), ids(21, 25)]);
    });

    it.each([
      {
        filter: "status",
        change: (list: Awaited<ReturnType<typeof loadVacancyList>>) => (list.status.value = VacancyStatus.APPLIED),
        expected: { status: VacancyStatus.APPLIED, category: "Python", offset: "0", limit: "10" },
      },
      {
        filter: "category",
        change: (list: Awaited<ReturnType<typeof loadVacancyList>>) => (list.category.value = "Front-end"),
        expected: { status: VacancyStatus.NEW, category: "Front-end", offset: "0", limit: "10" },
      },
      {
        filter: "search",
        change: (list: Awaited<ReturnType<typeof loadVacancyList>>) => (list.search.value = "vue"),
        expected: { status: VacancyStatus.NEW, category: "Python", search: "vue", offset: "0", limit: "10" },
      },
    ])("should request the first page again when the $filter filter changes", async ({ change, expected }) => {
      const onRequest = serveVacancies([]);
      const list = await loadVacancyList(newPython);

      change(list);

      await vi.waitFor(() => expect(onRequest).toHaveBeenCalledTimes(2));
      expect(onRequest).toHaveBeenLastCalledWith(expected);
    });
  });

  describe("patchVacancy", () => {
    it("should send the change to the vacancy without its v_id", async () => {
      const onPatch = onPatchOf(7);

      await patchVacancy({ v_id: 7, status: VacancyStatus.APPLIED });

      expect(onPatch).toHaveBeenCalledExactlyOnceWith({ status: VacancyStatus.APPLIED });
    });

    describe("read mark", () => {
      it("should mark the vacancy read and keep it in the list", async () => {
        onPatchOf(2);
        seedList(newPython, [createVacancies([1, 2, 3])]);

        await patchVacancy({ v_id: 2, read: true });

        expect(cachedList(newPython)?.pages[0]?.items.map(({ v_id, read }) => ({ v_id, read }))).toEqual([
          { v_id: 1, read: false },
          { v_id: 2, read: true },
          { v_id: 3, read: false },
        ]);
      });

      it("should store the full description sent with the read mark", async () => {
        onPatchOf(2);
        seedList(newPython, [[createVacancy(2, { full_description: null })]]);

        await patchVacancy({ v_id: 2, read: true, full_description: "<p>Full</p>" });

        expect(cachedList(newPython)?.pages[0]?.items[0]?.full_description).toBe("<p>Full</p>");
      });

      it("should keep the cached full description when none is sent", async () => {
        onPatchOf(2);
        seedList(newPython, [[createVacancy(2, { full_description: "<p>Existing</p>" })]]);

        await patchVacancy({ v_id: 2, read: true });

        expect(cachedList(newPython)?.pages[0]?.items[0]?.full_description).toBe("<p>Existing</p>");
      });

      it("should mark the vacancy read in every cached list", async () => {
        onPatchOf(2);
        seedList(newPython, [createVacancies([1, 2])]);
        seedList(newPythonDjango, [createVacancies([2, 3])]);

        await patchVacancy({ v_id: 2, read: true });

        expect(cachedList(newPython)?.pages[0]?.items[1]?.read).toBe(true);
        expect(cachedList(newPythonDjango)?.pages[0]?.items[0]?.read).toBe(true);
      });
    });

    describe("status change", () => {
      it("should remove the vacancy from the current list", async () => {
        onPatchOf(2);
        seedList(newPython, [createVacancies([1, 2, 3])]);

        await patchVacancy({ v_id: 2, status: VacancyStatus.APPLIED });

        expect(cachedIds(newPython)).toEqual([[1, 3]]);
      });

      it("should decrease the total count on every page", async () => {
        onPatchOf(3);
        seedList(newPython, [createVacancies(ids(1, 10)), createVacancies(ids(11, 15))], 15);

        await patchVacancy({ v_id: 3, status: VacancyStatus.APPLIED });

        expect(cachedList(newPython)?.pages.map((page) => page.count)).toEqual([14, 14]);
      });

      it("should move the first vacancy of the next page to the current page", async () => {
        onPatchOf(3);
        seedList(newPython, [createVacancies(ids(1, 10)), createVacancies(ids(11, 15))], 15);

        await patchVacancy({ v_id: 3, status: VacancyStatus.APPLIED });

        expect(cachedIds(newPython)).toEqual([[1, 2, 4, 5, 6, 7, 8, 9, 10, 11], ids(12, 15)]);
        expect(cachedList(newPython)?.pageParams).toEqual([0, 10]);
      });

      it("should leave an empty list when the last vacancy is removed", async () => {
        onPatchOf(5);
        seedList(newPython, [[createVacancy(5)]]);

        await patchVacancy({ v_id: 5, status: VacancyStatus.APPLIED });

        expect(cachedList(newPython)).toEqual({ pages: [], pageParams: [] });
      });

      it("should keep an emptied list when another vacancy changes status", async () => {
        onPatchOf(2);
        seedList(newPython, []);

        await patchVacancy({ v_id: 2, status: VacancyStatus.APPLIED });

        expect(cachedList(newPython)).toEqual({ pages: [], pageParams: [] });
      });

      it("should remove the vacancy from every cached list of another status", async () => {
        onPatchOf(2);
        seedList(newPython, [createVacancies([1, 2])]);
        seedList(newPythonDjango, [createVacancies([2, 3])]);

        await patchVacancy({ v_id: 2, status: VacancyStatus.APPLIED });

        expect(cachedIds(newPython)).toEqual([[1]]);
        expect(cachedIds(newPythonDjango)).toEqual([[3]]);
      });

      it("should keep the vacancy in a list of the same status", async () => {
        onPatchOf(2);
        seedList(newPython, [createVacancies([1, 2])]);

        await patchVacancy({ v_id: 2, status: VacancyStatus.NEW });

        expect(cachedIds(newPython)).toEqual([[1, 2]]);
      });

      it("should keep the list and its count when the vacancy is not in it", async () => {
        onPatchOf(99);
        seedList(newPython, [createVacancies([1, 2])], 2);

        await patchVacancy({ v_id: 99, status: VacancyStatus.APPLIED });

        expect(cachedIds(newPython)).toEqual([[1, 2]]);
        expect(cachedList(newPython)?.pages[0]?.count).toBe(2);
      });

      it("should mark the cached list of the new status for reload", async () => {
        onPatchOf(2);
        seedList(newPython, [createVacancies([1, 2])]);
        seedList(appliedPython, [[createVacancy(8, { status: VacancyStatus.APPLIED })]]);

        await patchVacancy({ v_id: 2, status: VacancyStatus.APPLIED });

        expect(queryClient.getQueryState(listKey(appliedPython))?.isInvalidated).toBe(true);
      });

      it("should keep the vacancy removed when a list reload in flight finishes", async () => {
        onPatchOf(2);
        serveVacancies(createVacancies([1, 2]));
        const { query } = await loadVacancyList(newPython);
        const { promise: serverReplied, resolve: replyFromServer } = Promise.withResolvers<void>();
        server.use(
          http.get(listUrl, async () => {
            await serverReplied;
            return HttpResponse.json({ count: 2, items: createVacancies([1, 2]) });
          }),
        );
        const reload = query.refetch();

        await patchVacancy({ v_id: 2, status: VacancyStatus.APPLIED });

        replyFromServer();
        await reload;
        expect(cachedIds(newPython)).toEqual([[1]]);
      });
    });

    it.each([
      { change: "read mark", variables: { v_id: 2, read: true }, body: { read: true } },
      { change: "status", variables: { v_id: 2, status: VacancyStatus.APPLIED }, body: { status: "applied" } },
    ])("should send the $change when the list has failed to load", async ({ variables, body }) => {
      const onPatch = onPatchOf(2);
      server.use(http.get(listUrl, () => new HttpResponse(null, { status: 500 })));
      await loadVacancyList(newPython);

      await patchVacancy(variables);

      expect(onPatch).toHaveBeenCalledExactlyOnceWith(body);
    });
  });
});
