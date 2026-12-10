import { http } from "msw";
import { ref, unref } from "vue";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Pages } from "src/api/query/types";
import type { VacancyDetailOut } from "src/types/models/vacancy/vacancy";
import { queryClient } from "src/queryClient";
import { vacancyQuery } from "src/api/query/vacancy";
import { VacancyStatus } from "src/constants";
import { HttpResponse, server } from "test/utils/server";
import { callQueryFn } from "test/utils/misc";
import { VacancyDetailOutFactory } from "test/utils/factories/vacancy";

describe("vacancyQuery", () => {
  const query = vacancyQuery;
  const vacancies = new VacancyDetailOutFactory().paginated(2);
  const vacancyId = vacancies.items[0]!.v_id;

  const status = ref<VacancyDetailOut["status"]>(VacancyStatus.NEW);
  const category = ref<VacancyDetailOut["category"]>("Python");
  const search = ref<string>();

  const restoreQueryParams = () => {
    status.value = VacancyStatus.NEW;
    category.value = "Python";
    search.value = undefined;
  };

  beforeEach(() => {
    server.use(
      http.get(query.client.path.list(), () => {
        return HttpResponse.json(vacancies);
      }),
    );
  });

  describe("vacancies", () => {
    beforeEach(restoreQueryParams);

    it("should have an initialPageParam", () => {
      expect(query.vacanciesList(status, category, search).initialPageParam).toBe(0);
    });

    it("should return vacancies", async () => {
      const data = await callQueryFn(query.vacanciesList(status, category, search));
      expect(data).toStrictEqual(vacancies);
    });

    it("should use reactive query key", async () => {
      const listQuery = query.vacanciesList(status, category, search);

      expect(listQuery.queryKey.map(unref)).toEqual(expect.arrayContaining([VacancyStatus.NEW, "Python", undefined]));

      status.value = VacancyStatus.BANNED;
      category.value = "Front-end";
      search.value = "foo";

      expect(listQuery.queryKey.map(unref)).toEqual(expect.arrayContaining([VacancyStatus.BANNED, "Front-end", "foo"]));
    });

    it("calculates next offset based on fetched page", () => {
      expect(query.vacanciesList(status, category, search).getNextPageParam(vacancies, [vacancies])).toBe(
        query.PER_PAGE,
      );
    });

    it("calculates next offset based on fetched pages", () => {
      expect(query.vacanciesList(status, category, search).getNextPageParam(vacancies, [vacancies, vacancies])).toBe(
        query.PER_PAGE * 2,
      );
    });

    it("ignores empty pages when calculates the offset", () => {
      expect(
        query
          .vacanciesList(status, category, search)
          .getNextPageParam(vacancies, [vacancies, { ...vacancies, items: [] }]),
      ).toBe(query.PER_PAGE);
    });
  });

  describe("patchVacancy", () => {
    beforeEach(restoreQueryParams);
    afterEach(() => {
      queryClient.clear();
    });

    beforeEach(() => {
      server.use(
        http.patch(query.client.path.detail({ v_id: vacancyId }), async ({ request }) => {
          const data = await request.json();
          return HttpResponse.json(data);
        }),
      );
    });

    it("correct response patch vacancy data", async () => {
      const data = { v_id: vacancyId, status: VacancyStatus.BANNED };
      const result = await query.patchVacancy().mutationFn(data);
      expect(result.data).toStrictEqual({ status: VacancyStatus.BANNED });
    });

    it("should mark entry as read and set full_description by id", async () => {
      const vacancies = new VacancyDetailOutFactory({ read: false, full_description: null }).paginated(2);
      const pages = {
        pages: [vacancies],
        pageParams: [0],
      } satisfies Pages<VacancyDetailOut>;
      queryClient.setQueryData(query.vacanciesList(status, category, search).queryKey, pages);

      await query
        .patchVacancy()
        .onMutate({ v_id: vacancies.items[0]!.v_id, read: true, full_description: "<p>desc</p>" });
      const data = queryClient.getQueryData<Pages<VacancyDetailOut>>(
        query.vacanciesList(status, category, search).queryKey,
      );
      expect(data?.pages[0]?.items[0]).toStrictEqual(
        expect.objectContaining({ read: true, full_description: "<p>desc</p>" }),
      );
    });

    it("should not override full_description in cache when not provided", async () => {
      const vacancies = new VacancyDetailOutFactory({ read: false, full_description: "<p>existing</p>" }).paginated(2);
      const pages = {
        pages: [vacancies],
        pageParams: [0],
      } satisfies Pages<VacancyDetailOut>;
      queryClient.setQueryData(query.vacanciesList(status, category, search).queryKey, pages);

      await query.patchVacancy().onMutate({ v_id: vacancies.items[0]!.v_id, read: true });
      const data = queryClient.getQueryData<Pages<VacancyDetailOut>>(
        query.vacanciesList(status, category, search).queryKey,
      );
      expect(data?.pages[0]?.items[0]).toStrictEqual(
        expect.objectContaining({ read: true, full_description: "<p>existing</p>" }),
      );
    });

    it("should mark entry as read by id", async () => {
      const vacancies = new VacancyDetailOutFactory({ read: false }).paginated(2);
      const pages = {
        pages: [vacancies],
        pageParams: [0],
      } satisfies Pages<VacancyDetailOut>;
      queryClient.setQueryData(query.vacanciesList(status, category, search).queryKey, pages);

      await query.patchVacancy().onMutate({ v_id: vacancies.items[0]!.v_id, read: true });
      const data = queryClient.getQueryData<Pages<VacancyDetailOut>>(
        query.vacanciesList(status, category, search).queryKey,
      );
      expect(data?.pages[0]?.items[0]).toStrictEqual(expect.objectContaining({ read: true }));
    });

    it.each([
      { action: "read", data: { read: true } },
      { action: "status", data: { status: VacancyStatus.BANNED } },
    ])("should return early if oldData is undefined when change $action", async ({ data }) => {
      queryClient.setQueryData(query.vacanciesList(status, category, search).queryKey, undefined);
      const result = await query.patchVacancy().onMutate({ v_id: 1, ...data });
      expect(result).toBeUndefined();
    });

    it.each([
      { action: "read", data: { read: true } },
      { action: "status", data: { status: VacancyStatus.BANNED } },
    ])("should return early if oldData.pages is undefined when change $action", async ({ data }) => {
      queryClient.setQueryData(query.vacanciesList(status, category, search).queryKey, {});
      const result = await query.patchVacancy().onMutate({ v_id: 1, ...data });
      expect(result).toBeUndefined();
    });

    it("should remove from cache entries by id", async () => {
      const vacancies = new VacancyDetailOutFactory({ status: VacancyStatus.NEW }).paginated(2);
      const v_id = vacancies.items[0]!.v_id;
      const pages = {
        pages: [vacancies],
        pageParams: [0],
      } satisfies Pages<VacancyDetailOut>;
      queryClient.setQueryData(query.vacanciesList(status, category, search).queryKey, pages);

      await query.patchVacancy().onMutate({ v_id, status: VacancyStatus.BANNED });
      const data = queryClient.getQueryData<Pages<VacancyDetailOut>>(
        query.vacanciesList(status, category, search).queryKey,
      );
      expect(data?.pages[0]?.items).toStrictEqual(expect.not.arrayContaining([expect.objectContaining({ v_id })]));
    });

    it("should shift the first item of the second page to the first page", async () => {
      const factory = new VacancyDetailOutFactory((sequence) => ({ v_id: sequence, status: VacancyStatus.NEW }));
      const items = factory.batch(12);
      const pages = {
        pages: [
          { count: 12, items: items.slice(0, 10) },
          { count: 12, items: items.slice(10) },
        ],
        pageParams: [0, 10],
      } satisfies Pages<VacancyDetailOut>;
      queryClient.setQueryData(query.vacanciesList(status, category, search).queryKey, pages);

      await query.patchVacancy().onMutate({ v_id: 1, status: VacancyStatus.BANNED });

      const data = queryClient.getQueryData<Pages<VacancyDetailOut>>(
        query.vacanciesList(status, category, search).queryKey,
      );
      expect({
        pages: data?.pages.map(({ count, items }) => ({ count, v_ids: items.map(({ v_id }) => v_id) })),
        pageParams: data?.pageParams,
      }).toStrictEqual({
        pages: [
          { count: 11, v_ids: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
          { count: 11, v_ids: [12] },
        ],
        pageParams: [0, 10],
      });
    });

    it("If there are no items left in the cache, return an empty state", async () => {
      const page1 = new VacancyDetailOutFactory({ status: VacancyStatus.NEW }).paginated(1);

      const v_id = page1.items[0]!.v_id;
      const pages = {
        pages: [page1],
        pageParams: [0],
      } satisfies Pages<VacancyDetailOut>;

      queryClient.setQueryData(query.vacanciesList(status, category, search).queryKey, pages);

      await query.patchVacancy().onMutate({ v_id, status: VacancyStatus.BANNED });

      const data = queryClient.getQueryData<Pages<VacancyDetailOut>>(
        query.vacanciesList(status, category, search).queryKey,
      );
      expect(data?.pages.length).toBe(0);
      expect(data?.pageParams.length).toBe(0);
    });

    it("should keep the cache untouched when neither read nor status is provided", async () => {
      const vacancies = new VacancyDetailOutFactory({ status: VacancyStatus.NEW }).paginated(2);
      const pages = {
        pages: [vacancies],
        pageParams: [0],
      } satisfies Pages<VacancyDetailOut>;
      queryClient.setQueryData(query.vacanciesList(status, category, search).queryKey, pages);

      const result = await query.patchVacancy().onMutate({ v_id: vacancies.items[0]!.v_id });

      expect(result).toBeUndefined();
      expect(queryClient.getQueryData(query.vacanciesList(status, category, search).queryKey)).toStrictEqual(pages);
    });

    it("should not remove from cache entries by id if not found", async () => {
      const vacancies = new VacancyDetailOutFactory({ status: VacancyStatus.NEW }).paginated(2);
      const pages = {
        pages: [vacancies],
        pageParams: [0],
      } satisfies Pages<VacancyDetailOut>;
      queryClient.setQueryData(query.vacanciesList(status, category, search).queryKey, pages);

      await query.patchVacancy().onMutate({ v_id: 0, status: VacancyStatus.BANNED });
      const data = queryClient.getQueryData<Pages<VacancyDetailOut>>(
        query.vacanciesList(status, category, search).queryKey,
      );
      expect(data?.pages[0]?.items.length).toBe(2);
    });
  });
});
