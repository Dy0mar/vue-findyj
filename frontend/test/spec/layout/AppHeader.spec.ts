import { delay, http } from "msw";
import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRouter } from "vue-router-mock";
import { HttpResponse, server } from "test/utils/server";
import { sMounter } from "test/utils/options";
import { getButtonByText, getByPlaceholder, queryAllButtonTexts } from "test/utils/selector";
import { categoryClient } from "src/api/client/category";
import { crawlerClient } from "src/api/client/crawler";
import { bus, EventNames } from "src/bus";
import AppHeader from "src/layout/AppHeader.vue";

enableAutoUnmount(afterEach);

const categoriesUrl = categoryClient.path.list();
const parseUrl = crawlerClient.path.runParse();

function onParse(response: () => Response | Promise<Response>) {
  const onRequest = vi.fn();
  server.use(
    http.get(parseUrl, ({ request }) => {
      onRequest(new URL(request.url).search);
      return response();
    }),
  );
  return onRequest;
}

function listenTo(event: EventNames) {
  const listener = vi.fn();
  bus.on(event, listener);
  return listener;
}

describe("AppHeader", () => {
  const render = sMounter(AppHeader);

  async function renderLoaded() {
    const wrapper = render();
    await vi.waitFor(() => getButtonByText(wrapper, "Python"));
    await flushPromises();
    return wrapper;
  }

  beforeEach(() => {
    server.use(
      http.get(categoriesUrl, () =>
        HttpResponse.json([
          { id: 1, name: "Python" },
          { id: 2, name: "Vue" },
        ]),
      ),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    bus.all.clear();
  });

  it("should show the status, category and action buttons", async () => {
    const wrapper = await renderLoaded();

    expect(queryAllButtonTexts(wrapper)).toStrictEqual([
      "New",
      "Interesting",
      "Later",
      "Applied",
      "Python",
      "Vue",
      "Fetch new",
      "settings",
    ]);
  });

  it("should show no category buttons while the categories are loading", async () => {
    server.use(
      http.get(categoriesUrl, async () => {
        await delay("infinite");
        return HttpResponse.json([]);
      }),
    );

    const wrapper = render();
    await flushPromises();

    expect(queryAllButtonTexts(wrapper)).toStrictEqual([
      "New",
      "Interesting",
      "Later",
      "Applied",
      "Fetch new",
      "settings",
    ]);
  });

  it("should hide the action button labels on a mobile screen", async () => {
    vi.stubGlobal("innerWidth", 639);

    const wrapper = await renderLoaded();

    expect(queryAllButtonTexts(wrapper)).toStrictEqual([
      "New",
      "Interesting",
      "Later",
      "Applied",
      "Python",
      "Vue",
      "",
      "",
    ]);
  });

  it("should show the action button labels from 640px", async () => {
    vi.stubGlobal("innerWidth", 640);

    const wrapper = await renderLoaded();

    expect(queryAllButtonTexts(wrapper).slice(-2)).toStrictEqual(["Fetch new", "settings"]);
  });

  describe("search", () => {
    async function renderWithFakeTimers() {
      const wrapper = await renderLoaded();
      vi.useFakeTimers();
      return wrapper;
    }

    it("should keep the search from the URL after mount", async () => {
      await getRouter().setQuery({ search: "django" });
      vi.useFakeTimers();

      await renderLoaded();
      await vi.advanceTimersByTimeAsync(500);

      expect(getRouter().currentRoute.value.query.search).toBe("django");
    });

    it("should not put the search in the URL before 500 ms pass", async () => {
      const wrapper = await renderWithFakeTimers();
      await getByPlaceholder(wrapper, "Search").setValue("django");

      await vi.advanceTimersByTimeAsync(499);

      expect(getRouter().currentRoute.value.query).toStrictEqual({ status: "new", category: "Python" });
    });

    it("should put the search in the URL after 500 ms and keep other parameters", async () => {
      await getRouter().setQuery({ status: "applied", category: "Vue", page: "2" });
      const wrapper = await renderWithFakeTimers();
      await getByPlaceholder(wrapper, "Search").setValue("django");

      await vi.advanceTimersByTimeAsync(500);

      expect(getRouter().currentRoute.value.query).toStrictEqual({
        status: "applied",
        category: "Vue",
        page: "2",
        search: "django",
      });
    });

    it("should restart the delay when the search is typed further", async () => {
      const wrapper = await renderWithFakeTimers();
      await getByPlaceholder(wrapper, "Search").setValue("dj");
      await vi.advanceTimersByTimeAsync(300);
      await getByPlaceholder(wrapper, "Search").setValue("django");

      await vi.advanceTimersByTimeAsync(499);

      expect(getRouter().currentRoute.value.query).toStrictEqual({ status: "new", category: "Python" });
    });

    it("should apply only the last typed value", async () => {
      const wrapper = await renderWithFakeTimers();
      vi.mocked(getRouter().replace).mockClear();
      await getByPlaceholder(wrapper, "Search").setValue("dj");
      await vi.advanceTimersByTimeAsync(300);
      await getByPlaceholder(wrapper, "Search").setValue("django");

      await vi.advanceTimersByTimeAsync(500);

      expect(vi.mocked(getRouter().replace).mock.calls).toStrictEqual([
        [{ query: { status: "new", category: "Python", search: "django" } }],
      ]);
    });

    it("should keep parameters changed while the delay is running", async () => {
      const wrapper = await renderWithFakeTimers();
      await getByPlaceholder(wrapper, "Search").setValue("django");
      await getRouter().setQuery({ status: "applied", category: "Vue" });

      await vi.advanceTimersByTimeAsync(500);

      expect(getRouter().currentRoute.value.query).toStrictEqual({
        status: "applied",
        category: "Vue",
        search: "django",
      });
    });

    it("should remove the search from the URL when the field is cleared", async () => {
      const wrapper = await renderWithFakeTimers();
      await getByPlaceholder(wrapper, "Search").setValue("django");
      await vi.advanceTimersByTimeAsync(500);
      await getByPlaceholder(wrapper, "Search").setValue("");

      await vi.advanceTimersByTimeAsync(500);

      expect(getRouter().currentRoute.value.query).toStrictEqual({ status: "new", category: "Python" });
    });
  });

  describe("fetch new", () => {
    const parsed = () => HttpResponse.json({ created: 2, removed: 5 });

    async function untilFinished(wrapper: ReturnType<typeof render>) {
      await vi.waitFor(() => expect(getButtonByText(wrapper, "Fetch new").attributes("disabled")).toBeUndefined());
    }

    it("should parse the category from the URL", async () => {
      const onRequest = onParse(parsed);
      await getRouter().setQuery({ category: "Vue" });
      const wrapper = await renderLoaded();

      await getButtonByText(wrapper, "Fetch new").trigger("click");
      await untilFinished(wrapper);

      expect(onRequest).toHaveBeenCalledExactlyOnceWith("?category=Vue");
    });

    it("should parse the category chosen after mount", async () => {
      const onRequest = onParse(parsed);
      const wrapper = await renderLoaded();
      await getButtonByText(wrapper, "Vue").trigger("click");
      await flushPromises();

      await getButtonByText(wrapper, "Fetch new").trigger("click");
      await untilFinished(wrapper);

      expect(onRequest).toHaveBeenCalledExactlyOnceWith("?category=Vue");
    });

    it("should parse without a category when there is none", async () => {
      server.use(http.get(categoriesUrl, () => HttpResponse.json([])));
      const onRequest = onParse(parsed);
      const wrapper = render();
      await flushPromises();

      await getButtonByText(wrapper, "Fetch new").trigger("click");
      await untilFinished(wrapper);

      expect(onRequest).toHaveBeenCalledExactlyOnceWith("");
    });

    it("should ask to refetch vacancies with the created and removed counts", async () => {
      onParse(parsed);
      const onRefetch = listenTo(EventNames.REFETCH_VACANCIES);
      const wrapper = await renderLoaded();

      await getButtonByText(wrapper, "Fetch new").trigger("click");
      await untilFinished(wrapper);

      expect(onRefetch).toHaveBeenCalledExactlyOnceWith("Created: 2, Removed: 5");
    });

    it("should not ask to refetch vacancies when the request fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      onParse(() => new HttpResponse(null, { status: 500 }));
      const onRefetch = listenTo(EventNames.REFETCH_VACANCIES);
      const wrapper = await renderLoaded();

      await getButtonByText(wrapper, "Fetch new").trigger("click");
      await untilFinished(wrapper);

      expect(onRefetch).not.toHaveBeenCalled();
    });

    it("should disable the button while the request is running", async () => {
      onParse(async () => {
        await delay("infinite");
        return parsed();
      });
      const wrapper = await renderLoaded();

      await getButtonByText(wrapper, "Fetch new").trigger("click");

      expect(getButtonByText(wrapper, "Fetch new").attributes("disabled")).toBe("");
    });

    it.each([
      { outcome: "succeeds", response: parsed },
      { outcome: "fails", response: () => new HttpResponse(null, { status: 500 }) },
    ])("should enable the button again after the request $outcome", async ({ response }) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      let respond = () => {};
      const pending = new Promise<void>((resolve) => {
        respond = resolve;
      });
      onParse(async () => {
        await pending;
        return response();
      });
      const wrapper = await renderLoaded();
      await getButtonByText(wrapper, "Fetch new").trigger("click");

      respond();
      await untilFinished(wrapper);

      expect(getButtonByText(wrapper, "Fetch new").attributes("disabled")).toBeUndefined();
    });
  });

  it("should ask to open the settings when the settings button is clicked", async () => {
    const onOpen = listenTo(EventNames.OPEN_SETTINGS);
    const wrapper = await renderLoaded();

    await getButtonByText(wrapper, "settings").trigger("click");

    expect(onOpen).toHaveBeenCalledExactlyOnceWith(undefined);
  });
});
