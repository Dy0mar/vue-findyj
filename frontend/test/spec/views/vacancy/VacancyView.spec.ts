import { http } from "msw";
import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRouter } from "vue-router-mock";
import type { VacancyDetailOut } from "src/types/models/vacancy/vacancy";
import { aMounter } from "test/utils/options";
import { VacancyDetailOutFactory } from "test/utils/factories/vacancy";
import { HttpResponse, server } from "test/utils/server";
import {
  getButtonByText,
  getByRole,
  getDialogBackdrop,
  getLinkByText,
  getParagraphByText,
  getSectionByHeading,
  queryAllHeadingTexts,
  queryAllMarkedTexts,
  queryByRole,
} from "test/utils/selector";
import { VacancyStatus } from "src/constants";
import { vacancyQuery } from "src/api/query/vacancy";
import { bus } from "src/bus";
import VacancyView from "src/views/vacancy/VacancyView.vue";

const listUrl = vacancyQuery.client.path.list();

enableAutoUnmount(afterEach);

function createVacancy(override: Partial<VacancyDetailOut> = {}) {
  return new VacancyDetailOutFactory({
    v_id: 1,
    title: "Django developer",
    description: "Django card text",
    full_description: "<p>Build the billing service</p>",
    date: "12 December",
    link: "https://jobs.example.com/vacancies/1/",
    status: VacancyStatus.NEW,
    read: true,
    ...override,
  }).create();
}

function createSecondVacancy() {
  return createVacancy({
    v_id: 2,
    title: "Vue developer",
    description: "Vue card text",
    full_description: "<p>Build the dashboard</p>",
    date: "13 December",
    link: "https://jobs.example.com/vacancies/2/",
  });
}

function serveList(...items: VacancyDetailOut[]) {
  server.use(http.get(listUrl, () => HttpResponse.json({ count: items.length, items })));
}

function onListRequest() {
  const onRequest = vi.fn();
  server.use(
    http.get(listUrl, ({ request }) => {
      onRequest(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json({ count: 0, items: [] });
    }),
  );
  return onRequest;
}

describe("VacancyView", () => {
  const options = { global: { stubs: { "transition-group": true } } };
  const render = aMounter(VacancyView, options, async (wrapper) => {
    if (wrapper) {
      await flushPromises();
    }
  });

  beforeEach(() => {
    bus.all.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("list filters", () => {
    it.each([
      { case: "a known status", query: { status: "applied" }, expected: "applied" },
      { case: "an unknown status", query: { status: "foo" }, expected: "new" },
      { case: "no status", query: {}, expected: "new" },
    ])("should request vacancies with status $expected for $case", async ({ query, expected }) => {
      const onRequest = onListRequest();
      await getRouter().setQuery({ category: "Python", ...query });

      await render();

      expect(onRequest).toHaveBeenCalledExactlyOnceWith({
        category: "Python",
        status: expected,
        offset: "0",
        limit: "10",
      });
    });

    it.each([
      { case: "a single value", search: "django" },
      { case: "repeated values", search: ["django", "vue"] },
    ])("should search by the first value when the URL has $case", async ({ search }) => {
      const onRequest = onListRequest();
      await getRouter().setQuery({ category: "Python", search });

      await render();

      expect(onRequest).toHaveBeenCalledExactlyOnceWith({
        category: "Python",
        status: "new",
        search: "django",
        offset: "0",
        limit: "10",
      });
    });

    it.each([
      { case: "no category", query: {} },
      { case: "several categories", query: { category: ["Python", "Go"] } },
    ])("should not request vacancies when the URL has $case", async ({ query }) => {
      const onRequest = onListRequest();
      await getRouter().setQuery(query);

      await render();

      expect(onRequest).not.toHaveBeenCalled();
    });

    it.each([
      {
        filter: "category",
        query: { category: "Go" },
        expected: { category: "Go", status: "new", offset: "0", limit: "10" },
      },
      {
        filter: "status",
        query: { category: "Python", status: "applied" },
        expected: { category: "Python", status: "applied", offset: "0", limit: "10" },
      },
      {
        filter: "search",
        query: { category: "Python", search: "vue" },
        expected: { category: "Python", status: "new", search: "vue", offset: "0", limit: "10" },
      },
    ])("should request vacancies again when the $filter in the URL changes", async ({ query, expected }) => {
      const onRequest = onListRequest();
      await getRouter().setQuery({ category: "Python" });
      await render();

      await getRouter().setQuery(query);
      await flushPromises();

      const initial = { category: "Python", status: "new", offset: "0", limit: "10" };
      expect(onRequest.mock.calls).toStrictEqual([[initial], [expected]]);
    });
  });

  describe("details panel", () => {
    it("should ask to select a vacancy before any card is clicked", async () => {
      serveList(createVacancy());
      await getRouter().setQuery({ category: "Python" });

      const wrapper = await render();

      expect(wrapper.text()).toContain("Select a vacancy");
      expect(queryAllHeadingTexts(wrapper, 2)).toStrictEqual([]);
    });

    it("should show the title, date and description of the clicked vacancy", async () => {
      serveList(createVacancy());
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      const panel = getSectionByHeading(wrapper, 2, "Django developer");
      expect(panel.text()).toContain("12 December");
      expect(panel.text()).toContain("Build the billing service");
      expect(panel.text()).not.toContain("No description yet");
      expect(wrapper.text()).not.toContain("Select a vacancy");
    });

    it("should link to the original vacancy in a new tab", async () => {
      serveList(createVacancy());
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(getLinkByText(wrapper, "Open original →").attributes()).toMatchObject({
        href: "https://jobs.example.com/vacancies/1/",
        target: "_blank",
        rel: "noopener noreferrer",
      });
    });

    it("should say there is no description when the vacancy has none", async () => {
      serveList(createVacancy({ full_description: null }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");
      await flushPromises();

      expect(getSectionByHeading(wrapper, 2, "Django developer").text()).toContain("No description yet");
    });

    it("should replace the details when another card is clicked", async () => {
      serveList(createVacancy(), createSecondVacancy());
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();
      await getParagraphByText(wrapper, "Django card text").trigger("click");

      await getParagraphByText(wrapper, "Vue card text").trigger("click");

      expect(queryAllHeadingTexts(wrapper, 2)).toStrictEqual(["Vue developer"]);
      expect(getSectionByHeading(wrapper, 2, "Vue developer").text()).toContain("Build the dashboard");
      expect(getLinkByText(wrapper, "Open original →").attributes("href")).toBe(
        "https://jobs.example.com/vacancies/2/",
      );
    });

    it("should keep showing the selected vacancy after its status is changed", async () => {
      serveList(createVacancy());
      server.use(http.patch(vacancyQuery.client.path.detail({ v_id: 1 }), () => HttpResponse.json({})));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();
      await getParagraphByText(wrapper, "Django card text").trigger("click");

      await getButtonByText(wrapper, "applied").trigger("click");
      await flushPromises();

      expect(queryAllHeadingTexts(wrapper, 2)).toStrictEqual(["Django developer"]);
    });
  });

  describe("keyword highlighting", () => {
    it.each([
      { text: "Spoken english required", keyword: "english" },
      { text: "Level: intermediate", keyword: "intermediate" },
      { text: "Level: ADVANCED", keyword: "ADVANCED" },
      { text: "Be fluent here", keyword: "fluent" },
      { text: "Level A2 is enough", keyword: "A2" },
      { text: "Level B1 is enough", keyword: "B1" },
      { text: "Level B2 is enough", keyword: "B2" },
      { text: "Level C1 is enough", keyword: "C1" },
      { text: "Level C2 is enough", keyword: "C2" },
    ])("should highlight $keyword", async ({ text, keyword }) => {
      serveList(createVacancy({ full_description: `<article>${text}</article>` }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(queryAllMarkedTexts(wrapper)).toStrictEqual([keyword]);
      expect(getSectionByHeading(wrapper, 2, "Django developer").text()).toContain(text);
    });

    it("should highlight upper-intermediate as a whole", async () => {
      serveList(createVacancy({ full_description: "<article>Upper-Intermediate level</article>" }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(queryAllMarkedTexts(wrapper)).toContain("Upper-Intermediate");
    });

    it("should highlight the Ukrainian word for military reservation", async () => {
      serveList(createVacancy({ full_description: "<article>Є Бронювання. Офіс</article>" }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(queryAllMarkedTexts(wrapper)).toStrictEqual([expect.stringMatching(/^Бронюванн(я)?$/)]);
    });

    it("should highlight repeated English, Intermediate, Advanced, Fluent and level keywords", async () => {
      const text = "English B2, english C1, Intermediate, intermediate, Fluent, fluent, Advanced, advanced, B2";
      serveList(createVacancy({ full_description: `<article>${text}</article>` }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(queryAllMarkedTexts(wrapper)).toStrictEqual([
        "English",
        "B2",
        "english",
        "C1",
        "Intermediate",
        "intermediate",
        "Fluent",
        "fluent",
        "Advanced",
        "advanced",
        "B2",
      ]);
    });

    it("should highlight repeated upper-intermediate as a whole each time", async () => {
      serveList(createVacancy({ full_description: "<article>upper-intermediate or Upper-Intermediate</article>" }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(queryAllMarkedTexts(wrapper)).toStrictEqual(
        expect.arrayContaining(["upper-intermediate", "Upper-Intermediate"]),
      );
    });

    it("should highlight the repeated Ukrainian word for military reservation", async () => {
      serveList(createVacancy({ full_description: "<article>Бронювання є. Також бронювання.</article>" }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(queryAllMarkedTexts(wrapper)).toStrictEqual([
        expect.stringMatching(/^Бронюванн(я)?$/),
        expect.stringMatching(/^бронюванн(я)?$/),
      ]);
    });

    it.each([
      "Englishman",
      "nonEnglish",
      "upper-intermediates",
      "Intermediates",
      "preIntermediate",
      "Advancedness",
      "unAdvanced",
      "Fluently",
      "affluent",
      "level b2",
      "level A1",
      "level B3",
      "AB2",
      "B22",
    ])("should not highlight anything in %s", async (text) => {
      serveList(createVacancy({ full_description: `<article>${text}</article>` }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(getSectionByHeading(wrapper, 2, "Django developer").text()).toContain(text);
      expect(queryAllMarkedTexts(wrapper)).toStrictEqual([]);
    });

    it("should highlight only the second part of a word glued before upper-intermediate", async () => {
      serveList(createVacancy({ full_description: "<article>superupper-intermediate</article>" }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(queryAllMarkedTexts(wrapper)).toStrictEqual(["intermediate"]);
    });
  });

  describe("mobile drawer", () => {
    it("should stay closed before any card is clicked", async () => {
      vi.stubGlobal("innerWidth", 639);
      serveList(createVacancy());
      await getRouter().setQuery({ category: "Python" });

      const wrapper = await render();

      expect(queryByRole(wrapper, "dialog").exists()).toBe(false);
    });

    it("should not open on a desktop screen", async () => {
      vi.stubGlobal("innerWidth", 640);
      serveList(createVacancy());
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(queryByRole(wrapper, "dialog").exists()).toBe(false);
    });

    it("should show the details of the clicked vacancy", async () => {
      vi.stubGlobal("innerWidth", 639);
      serveList(createVacancy({ full_description: "<article>Requires English</article>" }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      const dialog = getByRole(wrapper, "dialog");
      expect(queryAllHeadingTexts(dialog, 2)).toStrictEqual(["Django developer"]);
      expect(dialog.text()).toContain("12 December");
      expect(dialog.text()).toContain("Requires English");
      expect(dialog.text()).not.toContain("No description yet");
      expect(queryAllMarkedTexts(dialog)).toStrictEqual(["English"]);
      expect(getLinkByText(dialog, "Open original →").attributes()).toMatchObject({
        href: "https://jobs.example.com/vacancies/1/",
        target: "_blank",
        rel: "noopener noreferrer",
      });
    });

    it("should say there is no description when the vacancy has none", async () => {
      vi.stubGlobal("innerWidth", 639);
      serveList(createVacancy({ full_description: null }));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getParagraphByText(wrapper, "Django card text").trigger("click");
      await flushPromises();

      expect(getByRole(wrapper, "dialog").text()).toContain("No description yet");
    });

    it("should close when the backdrop is pressed", async () => {
      vi.stubGlobal("innerWidth", 639);
      serveList(createVacancy());
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();
      await getParagraphByText(wrapper, "Django card text").trigger("click");
      vi.useFakeTimers();

      await getDialogBackdrop(wrapper).trigger("mousedown");
      await vi.runAllTimersAsync();

      expect(queryByRole(wrapper, "dialog").exists()).toBe(false);
    });

    it("should open again when a card is clicked after closing", async () => {
      vi.stubGlobal("innerWidth", 639);
      serveList(createVacancy());
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();
      await getParagraphByText(wrapper, "Django card text").trigger("click");
      vi.useFakeTimers();
      await getDialogBackdrop(wrapper).trigger("mousedown");
      await vi.runAllTimersAsync();

      await getParagraphByText(wrapper, "Django card text").trigger("click");

      expect(queryAllHeadingTexts(getByRole(wrapper, "dialog"), 2)).toStrictEqual(["Django developer"]);
    });

    it("should not open when a status is changed", async () => {
      vi.stubGlobal("innerWidth", 639);
      serveList(createVacancy());
      server.use(http.patch(vacancyQuery.client.path.detail({ v_id: 1 }), () => HttpResponse.json({})));
      await getRouter().setQuery({ category: "Python" });
      const wrapper = await render();

      await getButtonByText(wrapper, "applied").trigger("click");
      await flushPromises();

      expect(queryByRole(wrapper, "dialog").exists()).toBe(false);
    });
  });
});
