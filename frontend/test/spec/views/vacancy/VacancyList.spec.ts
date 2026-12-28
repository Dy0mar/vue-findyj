import { delay, http } from "msw";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VacancyDetailOut } from "src/types/models/vacancy/vacancy";
import type { Paginated } from "src/types/models/extra";
import { aMounter } from "test/utils/options";
import { VacancyDetailOutFactory } from "test/utils/factories/vacancy";
import { HttpResponse, server } from "test/utils/server";
import { getButtonByText, getByAriaLabel, getByRole, queryByRole } from "test/utils/selector";
import { VacancyStatus } from "src/constants";
import { vacancyQuery } from "src/api/query/vacancy";
import { bus, EventNames } from "src/bus";
import VacancyCard from "src/views/vacancy/VacancyCard.vue";
import VacancyList from "src/views/vacancy/VacancyList.vue";

const { successMessage } = vi.hoisted(() => ({ successMessage: vi.fn() }));

vi.mock("src/hooks/useMessage", () => ({
  useMessage: () => ({ successMessage, errorMessage: vi.fn() }),
}));

const listUrl = vacancyQuery.client.path.list();
const vacancyLink = "https://jobs.example.com/companies/testcorp/vacancies/99/";
const exportUrl = "https://jobs.example.com/companies/testcorp/vacancies/export/";

function createVacancies(count: number, override: Partial<VacancyDetailOut> = {}) {
  return new VacancyDetailOutFactory((n) => ({
    v_id: n,
    title: `Vacancy ${n} title`,
    status: VacancyStatus.NEW,
    read: true,
    full_description: "<p>Full</p>",
    ...override,
  })).batch(count);
}

function page(items: VacancyDetailOut[], count = items.length): Paginated<VacancyDetailOut> {
  return { count, items };
}

function getCardByTitle(wrapper: VueWrapper, title: string) {
  const cards = wrapper.findAllComponents(VacancyCard).filter((card) => card.text().includes(title));
  if (cards.length !== 1) {
    throw new Error(`Expected one card with title "${title}", found ${cards.length}`);
  }
  return cards[0]!;
}

function onPatchOf(vacancy: VacancyDetailOut) {
  const onPatch = vi.fn();
  server.use(
    http.patch(vacancyQuery.client.path.detail({ v_id: vacancy.v_id }), async ({ request }) => {
      onPatch(await request.json());
      return HttpResponse.json({});
    }),
  );
  return onPatch;
}

describe("VacancyList", () => {
  const options = {
    props: { status: VacancyStatus.NEW, category: "Python" },
    global: { stubs: { "transition-group": true } },
  };
  const render = aMounter(VacancyList, options, async (wrapper) => {
    if (wrapper) {
      await flushPromises();
    }
  });

  beforeEach(() => {
    bus.all.clear();
  });

  describe("loading", () => {
    it("should show only the spinner while vacancies are loading", async () => {
      server.use(
        http.get(listUrl, async () => {
          await delay("infinite");
          return HttpResponse.json(page([]));
        }),
      );

      const wrapper = await render();

      expect(getByRole(wrapper, "progressbar").exists()).toBe(true);
      expect(wrapper.findAllComponents(VacancyCard)).toHaveLength(0);
      expect(wrapper.text()).not.toContain("No items");
    });

    it("should hide the spinner when vacancies are loaded", async () => {
      server.use(http.get(listUrl, () => HttpResponse.json(page(createVacancies(1)))));

      const wrapper = await render();

      expect(queryByRole(wrapper, "progressbar").exists()).toBe(false);
    });

    it("should request the first page with the list filters", async () => {
      const onRequest = vi.fn();
      server.use(
        http.get(listUrl, ({ request }) => {
          onRequest(Object.fromEntries(new URL(request.url).searchParams));
          return HttpResponse.json(page([]));
        }),
      );

      await render({ props: { search: "django" } });

      expect(onRequest).toHaveBeenCalledExactlyOnceWith({
        status: VacancyStatus.NEW,
        category: "Python",
        search: "django",
        offset: "0",
        limit: "10",
      });
    });

    it.each([
      { prop: "status", value: VacancyStatus.APPLIED },
      { prop: "category", value: "Go" },
      { prop: "search", value: "vue" },
    ])("should request the first page again when the $prop filter changes", async ({ prop, value }) => {
      const onRequest = vi.fn();
      server.use(
        http.get(listUrl, ({ request }) => {
          onRequest(Object.fromEntries(new URL(request.url).searchParams));
          return HttpResponse.json(page([]));
        }),
      );
      const wrapper = await render();

      await wrapper.setProps({ [prop]: value });
      await flushPromises();

      const initial = { status: VacancyStatus.NEW, category: "Python", offset: "0", limit: "10" };
      expect(onRequest.mock.calls).toStrictEqual([[initial], [{ ...initial, [prop]: value }]]);
    });

    it("should report the total count on the bus", async () => {
      server.use(http.get(listUrl, () => HttpResponse.json(page(createVacancies(2), 12))));
      const onCount = vi.fn();
      bus.on(EventNames.COUNT_VACANCIES, onCount);

      await render();

      expect(onCount).toHaveBeenCalledExactlyOnceWith(12);
    });
  });

  describe("list", () => {
    it("should show cards with vacancies from the server", async () => {
      server.use(http.get(listUrl, () => HttpResponse.json(page(createVacancies(2)))));

      const wrapper = await render();

      expect(wrapper.text()).toContain("Vacancy 1 title");
      expect(wrapper.text()).toContain("Vacancy 2 title");
      expect(wrapper.text()).not.toContain("No items");
    });

    it("should show the empty message when there are no vacancies", async () => {
      server.use(http.get(listUrl, () => HttpResponse.json(page([]))));

      const wrapper = await render();

      expect(wrapper.text()).toContain("No items");
    });
  });

  describe("load more", () => {
    it("should hide load more when all vacancies are loaded", async () => {
      server.use(http.get(listUrl, () => HttpResponse.json(page(createVacancies(2)))));

      const wrapper = await render();

      expect(wrapper.text()).not.toContain("Load more");
    });

    it("should show load more when the server has more vacancies", async () => {
      server.use(http.get(listUrl, () => HttpResponse.json(page(createVacancies(10), 12))));

      const wrapper = await render();

      expect(wrapper.text()).toContain("Load more");
    });

    it("should append the next page when load more is clicked", async () => {
      const vacancies = createVacancies(12);
      server.use(
        http.get(listUrl, ({ request }) => {
          const offset = Number(new URL(request.url).searchParams.get("offset"));
          return HttpResponse.json(page(vacancies.slice(offset, offset + 10), 12));
        }),
      );
      const wrapper = await render();

      await getButtonByText(wrapper, "Load more").trigger("click");
      await flushPromises();

      expect(wrapper.findAllComponents(VacancyCard)).toHaveLength(12);
      expect(wrapper.text()).toContain("Vacancy 12 title");
      expect(wrapper.text()).not.toContain("Load more");
    });

    it("should hide load more while the next page is loading", async () => {
      const vacancies = createVacancies(12);
      server.use(
        http.get(listUrl, async ({ request }) => {
          const offset = Number(new URL(request.url).searchParams.get("offset"));
          if (offset > 0) {
            await delay("infinite");
          }
          return HttpResponse.json(page(vacancies.slice(0, 10), 12));
        }),
      );
      const wrapper = await render();

      await getButtonByText(wrapper, "Load more").trigger("click");

      expect(wrapper.text()).not.toContain("Load more");
    });
  });

  describe("card click", () => {
    it("should mark only the clicked card as current", async () => {
      server.use(http.get(listUrl, () => HttpResponse.json(page(createVacancies(2)))));
      const wrapper = await render();

      await getCardByTitle(wrapper, "Vacancy 2 title").trigger("click");

      expect(getCardByTitle(wrapper, "Vacancy 1 title").attributes("aria-current")).toBeUndefined();
      expect(getCardByTitle(wrapper, "Vacancy 2 title").attributes("aria-current")).toBe("true");
    });

    it("should emit selected with the vacancy without updating it or requesting export when it has full description", async () => {
      const [vacancy] = createVacancies(1, { link: vacancyLink });
      const onPatch = onPatchOf(vacancy!);
      const onExport = vi.fn();
      server.use(
        http.get(listUrl, () => HttpResponse.json(page([vacancy!]))),
        http.get(exportUrl, () => {
          onExport();
          return HttpResponse.json([]);
        }),
      );
      const wrapper = await render();

      await getCardByTitle(wrapper, "Vacancy 1 title").trigger("click");
      await flushPromises();

      expect(onPatch).not.toHaveBeenCalled();
      expect(onExport).not.toHaveBeenCalled();
      expect(wrapper.emitted("selected")).toStrictEqual([[vacancy]]);
    });
  });

  describe("card click without full description", () => {
    function createUnloaded() {
      return createVacancies(1, {
        v_id: 99,
        title: "Unloaded title",
        read: false,
        full_description: null,
        link: vacancyLink,
      })[0]!;
    }

    it("should load the description from export, mark the vacancy read and emit it", async () => {
      const unloaded = createUnloaded();
      const onPatch = vi.fn();
      server.use(
        http.get(listUrl, () => HttpResponse.json(page([unloaded]))),
        http.get(exportUrl, () => HttpResponse.json([{ link: vacancyLink, description: "<p>Exported</p>" }])),
        http.patch(vacancyQuery.client.path.detail({ v_id: 99 }), async ({ request }) => {
          onPatch(await request.json());
          return HttpResponse.json({});
        }),
      );
      const wrapper = await render();

      await getCardByTitle(wrapper, "Unloaded title").trigger("click");
      await flushPromises();

      expect(onPatch).toHaveBeenCalledExactlyOnceWith({ read: true, full_description: "<p>Exported</p>" });
      expect(wrapper.emitted("selected")).toStrictEqual([
        [{ ...unloaded, read: true, full_description: "<p>Exported</p>" }],
      ]);
    });

    it("should show the description marker on the card after export", async () => {
      const unloaded = createUnloaded();
      onPatchOf(unloaded);
      server.use(
        http.get(listUrl, () => HttpResponse.json(page([unloaded]))),
        http.get(exportUrl, () => HttpResponse.json([{ link: vacancyLink, description: "<p>Exported</p>" }])),
      );
      const wrapper = await render();

      await getCardByTitle(wrapper, "Unloaded title").trigger("click");
      await flushPromises();

      expect(getByAriaLabel(getCardByTitle(wrapper, "Unloaded title"), "has full description").exists()).toBe(true);
    });

    it("should emit the vacancy as is without updating it when export fails", async () => {
      const unloaded = createUnloaded();
      const onPatch = onPatchOf(unloaded);
      server.use(
        http.get(listUrl, () => HttpResponse.json(page([unloaded]))),
        http.get(exportUrl, () => new HttpResponse(null, { status: 500 })),
      );
      const wrapper = await render();

      await getCardByTitle(wrapper, "Unloaded title").trigger("click");
      await flushPromises();

      expect(onPatch).not.toHaveBeenCalled();
      expect(wrapper.emitted("selected")).toStrictEqual([[unloaded]]);
    });

    it.each([
      { case: "no matching vacancy", item: { link: "https://other.link", description: "<p>Other</p>" } },
      { case: "the vacancy with an empty description", item: { link: vacancyLink, description: "" } },
      { case: "the vacancy without a description", item: { link: vacancyLink } },
    ])("should emit the vacancy as is without updating it when export has $case", async ({ item }) => {
      const unloaded = createUnloaded();
      const onPatch = onPatchOf(unloaded);
      server.use(
        http.get(listUrl, () => HttpResponse.json(page([unloaded]))),
        http.get(exportUrl, () => HttpResponse.json([item])),
      );
      const wrapper = await render();

      await getCardByTitle(wrapper, "Unloaded title").trigger("click");
      await flushPromises();

      expect(onPatch).not.toHaveBeenCalled();
      expect(wrapper.emitted("selected")).toStrictEqual([[unloaded]]);
    });

    it("should emit the vacancy without requesting export when the link has no company", async () => {
      const unloaded = createUnloaded();
      const noCompany = { ...unloaded, link: "https://jobs.example.com/vacancies/99/" };
      const onExport = vi.fn();
      server.use(
        http.get(listUrl, () => HttpResponse.json(page([noCompany]))),
        http.get("https://jobs.example.com/*", () => {
          onExport();
          return HttpResponse.json([]);
        }),
      );
      const wrapper = await render();

      await getCardByTitle(wrapper, "Unloaded title").trigger("click");
      await flushPromises();

      expect(onExport).not.toHaveBeenCalled();
      expect(wrapper.emitted("selected")).toStrictEqual([[noCompany]]);
    });
  });

  describe("status change", () => {
    function setup() {
      const onPatch = vi.fn();
      server.use(
        http.get(listUrl, () => HttpResponse.json(page(createVacancies(2)))),
        http.patch(vacancyQuery.client.path.detail({ v_id: 1 }), async ({ request }) => {
          onPatch(await request.json());
          return HttpResponse.json({});
        }),
      );
      return { onPatch };
    }

    it("should send the new status to the server", async () => {
      const { onPatch } = setup();
      const wrapper = await render();

      await getButtonByText(getCardByTitle(wrapper, "Vacancy 1 title"), "applied").trigger("click");
      await flushPromises();

      expect(onPatch).toHaveBeenCalledExactlyOnceWith({ status: VacancyStatus.APPLIED });
    });

    it("should remove the card from the list", async () => {
      setup();
      const wrapper = await render();

      await getButtonByText(getCardByTitle(wrapper, "Vacancy 1 title"), "applied").trigger("click");
      await flushPromises();

      expect(wrapper.text()).not.toContain("Vacancy 1 title");
      expect(wrapper.text()).toContain("Vacancy 2 title");
    });

    it("should clear the selection", async () => {
      setup();
      const wrapper = await render();

      await getButtonByText(getCardByTitle(wrapper, "Vacancy 1 title"), "applied").trigger("click");
      await flushPromises();

      expect(wrapper.emitted("selected")).toStrictEqual([[undefined]]);
    });

    it("should remove the current mark from the selected card", async () => {
      setup();
      const wrapper = await render();
      await getCardByTitle(wrapper, "Vacancy 2 title").trigger("click");

      await getButtonByText(getCardByTitle(wrapper, "Vacancy 1 title"), "applied").trigger("click");
      await flushPromises();

      expect(getCardByTitle(wrapper, "Vacancy 2 title").attributes("aria-current")).toBeUndefined();
    });

    it("should show a success message", async () => {
      setup();
      const wrapper = await render();

      await getButtonByText(getCardByTitle(wrapper, "Vacancy 1 title"), "applied").trigger("click");
      await flushPromises();

      expect(successMessage).toHaveBeenCalledExactlyOnceWith("Status change", "Vacancy status changed successfully");
    });
  });

  describe("refetch event", () => {
    it("should reload the list", async () => {
      const responses = [page(createVacancies(1)), page(createVacancies(1, { title: "Fresh title" }))];
      server.use(http.get(listUrl, () => HttpResponse.json(responses.shift())));
      const wrapper = await render();

      bus.emit(EventNames.REFETCH_VACANCIES);
      await flushPromises();

      expect(wrapper.text()).toContain("Fresh title");
      expect(wrapper.text()).not.toContain("Vacancy 1 title");
    });

    it.each([
      { message: undefined, expected: "Vacancies refreshed successfully" },
      { message: "Created: 5, Removed: 5", expected: "Created: 5, Removed: 5" },
    ])("should show a success message $expected", async ({ message, expected }) => {
      server.use(http.get(listUrl, () => HttpResponse.json(page(createVacancies(1)))));
      await render();

      bus.emit(EventNames.REFETCH_VACANCIES, message);
      await flushPromises();

      expect(successMessage).toHaveBeenCalledExactlyOnceWith("Refresh success", expected);
    });
  });
});
