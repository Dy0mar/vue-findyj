import { delay, http } from "msw";
import { enableAutoUnmount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick } from "vue";
import { getRouter } from "vue-router-mock";
import Toast from "primevue/toast";
import { HttpResponse, server } from "test/utils/server";
import { aMounter } from "test/utils/options";
import { waitForSideEffects } from "test/utils/misc";
import { getButtonByText, getByLabel, getByRole, queryAllDialogHeaders, queryByRole } from "test/utils/selector";
import { bus, EventNames } from "src/bus";
import AddTitleStopWordDialog from "src/components/settings/AddTitleStopWordDialog.vue";

enableAutoUnmount(afterEach);

describe("AddTitleStopWordDialog", () => {
  const Page = defineComponent({
    inheritAttrs: false,
    props: { visible: { type: Boolean, required: true } },
    setup(props, { attrs }) {
      return () => [h(AddTitleStopWordDialog, { ...attrs, visible: props.visible }), h(Toast)];
    },
  });
  const render = aMounter(Page, { props: { visible: true } }, async (wrapper) => {
    if (wrapper) {
      await nextTick();
    }
  });
  const log = vi.fn();

  const create = { method: "POST", path: "/v1/api/stop-words/title", body: { word: "remote" } };
  const apply = { method: "GET", path: "/v1/api/stop-words/title/apply", query: {} };

  type Wrapper = Awaited<ReturnType<typeof render>>;

  async function save(wrapper: Wrapper, word: string, button: string) {
    await getByLabel(wrapper, "Name").setValue(word);
    await getButtonByText(wrapper, button).trigger("click");
  }

  async function waitForSuccess(wrapper: Wrapper) {
    await vi.waitFor(() => getByRole(wrapper, "alert"));
  }

  beforeEach(() => {
    log.mockReset();
    bus.all.clear();
    bus.on(EventNames.REFETCH_VACANCIES, () => log("refetch vacancies"));
    server.use(
      http.post("/v1/api/stop-words/title", async ({ request }) => {
        log({ method: request.method, path: new URL(request.url).pathname, body: await request.json() });
        return HttpResponse.json({}, { status: 201 });
      }),
      http.get("/v1/api/stop-words/title/apply", ({ request }) => {
        const url = new URL(request.url);
        log({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams) });
        return HttpResponse.json({});
      }),
    );
  });

  it("should show nothing when it is not visible", async () => {
    const wrapper = await render({ props: { visible: false } });

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual([]);
  });

  it("should show the add dialog when visible", async () => {
    const wrapper = await render();

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Add title stop word"]);
  });

  it("should open the add dialog when it becomes visible", async () => {
    const wrapper = await render({ props: { visible: false } });

    await wrapper.setProps({ visible: true });

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Add title stop word"]);
  });

  it("should tell the parent to close when Cancel is clicked", async () => {
    const onClose = vi.fn();
    const wrapper = await render({ attrs: { "onUpdate:visible": onClose } });

    await getButtonByText(wrapper, "Cancel").trigger("click");

    expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("should only create the word when Save is clicked", async () => {
    const wrapper = await render();

    await save(wrapper, "remote", "Save");
    await waitForSuccess(wrapper);

    expect(log.mock.calls).toStrictEqual([[create]]);
  });

  it("should create the word, apply it and then ask to refetch vacancies on Save and apply", async () => {
    const wrapper = await render();

    await save(wrapper, "remote", "Save and apply");
    await waitForSuccess(wrapper);

    expect(log.mock.calls).toStrictEqual([[create], [apply], ["refetch vacancies"]]);
  });

  it("should apply without a query when the URL has a category", async () => {
    await getRouter().setQuery({ category: "QA" });
    const wrapper = await render();

    await save(wrapper, "remote", "Save and apply");
    await waitForSuccess(wrapper);

    expect(log.mock.calls).toStrictEqual([[create], [apply], ["refetch vacancies"]]);
  });

  it("should not apply before the word is created", async () => {
    server.use(
      http.post("/v1/api/stop-words/title", async () => {
        await delay("infinite");
        return HttpResponse.json({});
      }),
    );
    const wrapper = await render();

    await save(wrapper, "remote", "Save and apply");
    await waitForSideEffects();

    expect(log).not.toHaveBeenCalled();
    expect(queryByRole(wrapper, "alert").exists()).toBe(false);
    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Add title stop word"]);
  });

  it("should not ask to refetch vacancies before apply is finished", async () => {
    server.use(
      http.get("/v1/api/stop-words/title/apply", async () => {
        await delay("infinite");
        return HttpResponse.json({});
      }),
    );
    const wrapper = await render();

    await save(wrapper, "remote", "Save and apply");
    await waitForSideEffects();

    expect(log.mock.calls).toStrictEqual([[create]]);
    expect(queryByRole(wrapper, "alert").exists()).toBe(false);
    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Add title stop word"]);
  });

  it.each(["Save", "Save and apply"])("should show the success message after %s", async (button) => {
    const wrapper = await render();

    await save(wrapper, "remote", button);
    await waitForSuccess(wrapper);

    expect(getByRole(wrapper, "alert").text()).toBe("Title stop wordTitle stop word added successfully");
  });

  it.each(["Save", "Save and apply"])("should close the dialog after %s", async (button) => {
    const wrapper = await render();

    await save(wrapper, "remote", button);

    await vi.waitFor(() => expect(queryAllDialogHeaders(wrapper)).toStrictEqual([]));
  });

  it.each(["Save", "Save and apply"])("should send nothing for an empty word on %s", async (button) => {
    const wrapper = await render();

    await save(wrapper, "", button);
    await waitForSideEffects();

    expect(log).not.toHaveBeenCalled();
  });

  it.each(["Save", "Save and apply"])("should stay open without a message for an empty word on %s", async (button) => {
    const wrapper = await render();

    await save(wrapper, "", button);
    await waitForSideEffects();

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Add title stop word"]);
    expect(queryByRole(wrapper, "alert").exists()).toBe(false);
  });
});
