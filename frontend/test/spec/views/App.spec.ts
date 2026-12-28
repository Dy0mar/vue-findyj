import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { sMounter } from "test/utils/options";
import { getButtonByText, getByRole, getParagraphByText } from "test/utils/selector";
import { useMessage } from "src/hooks/useMessage";
import App from "src/App.vue";

enableAutoUnmount(afterEach);

describe("App", () => {
  const RouterView = defineComponent({
    setup() {
      const { successMessage } = useMessage();
      return () => [
        h("p", "Routed page"),
        h("button", { onClick: () => successMessage("Saved", "Changes are stored") }, "Save"),
      ];
    },
  });
  const render = sMounter(App, { global: { stubs: { RouterView } } });

  it("should show the routed page", () => {
    const wrapper = render();

    expect(getParagraphByText(wrapper, "Routed page").text()).toBe("Routed page");
  });

  it("should show a toast message added by the routed page", async () => {
    const wrapper = render();

    await getButtonByText(wrapper, "Save").trigger("click");
    await flushPromises();

    expect(getByRole(wrapper, "alert").text()).toContain("Saved");
    expect(getByRole(wrapper, "alert").text()).toContain("Changes are stored");
  });
});
