import { describe, expect, it } from "vitest";
import { vacancyClient } from "src/api/client/vacancy";
import { VacancyStatus } from "src/constants";
import { serveEndpoint } from "test/utils/endpoint";

describe("vacancyClient", () => {
  it("should GET the vacancies with the given parameters and return the page", async () => {
    const page = { count: 1, items: [{ v_id: 7, title: "Django developer" }] };
    const onRequest = serveEndpoint("get", "/v1/api/vacancies", page);

    const response = await vacancyClient.vacanciesList({
      data: { status: VacancyStatus.NEW, category: "Python", offset: 0, limit: 10 },
    });

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/v1/api/vacancies",
      query: { status: "new", category: "Python", offset: "0", limit: "10" },
      body: undefined,
    });
    expect(response.data).toEqual(page);
  });

  it("should add the search to the query parameters", async () => {
    const onRequest = serveEndpoint("get", "/v1/api/vacancies", { count: 0, items: [] });

    await vacancyClient.vacanciesList({
      data: { status: VacancyStatus.NEW, category: "Python", offset: 20, limit: 10, search: "django rest" },
    });

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/v1/api/vacancies",
      query: { status: "new", category: "Python", offset: "20", limit: "10", search: "django rest" },
      body: undefined,
    });
  });

  it.each([
    { field: "status", data: { status: VacancyStatus.BANNED }, body: { status: "banned" } },
    { field: "read", data: { read: true }, body: { read: true } },
  ])("should PATCH only the given $field to the vacancy URL and return the answer", async ({ data, body }) => {
    const onRequest = serveEndpoint("patch", "/v1/api/vacancies/7", { v_id: 7 });

    const response = await vacancyClient.patchVacancy({ params: { v_id: 7 }, data });

    expect(onRequest).toHaveBeenCalledExactlyOnceWith({
      method: "PATCH",
      path: "/v1/api/vacancies/7",
      query: {},
      contentType: "application/json",
      body,
    });
    expect(response.data).toEqual({ v_id: 7 });
  });
});
