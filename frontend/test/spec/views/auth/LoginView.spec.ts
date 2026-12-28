import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import Toast from "primevue/toast";
import { sMounter } from "test/utils/options";
import { getButtonByText, getByLabel, getByRole, queryByRole } from "test/utils/selector";
import LoginView from "src/views/auth/LoginView.vue";

const signIn = vi.hoisted(() => vi.fn());

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { signInWithPassword: signIn } }),
}));

enableAutoUnmount(afterEach);

describe("LoginView", () => {
  const Page = defineComponent({ render: () => [h(LoginView), h(Toast)] });
  const render = sMounter(Page, { attachTo: document.body });
  const assign = vi.fn();

  type Wrapper = ReturnType<typeof render>;

  async function fill(wrapper: Wrapper, email: string, password: string) {
    await getByLabel(wrapper, "Email").setValue(email);
    await getByLabel(wrapper, "Password").setValue(password);
  }

  async function submit(wrapper: Wrapper) {
    await getButtonByText(wrapper, "Sign In").trigger("click");
    await flushPromises();
  }

  function deferSignIn() {
    let resolve!: (response: { error: { name: string; message: string } | null }) => void;
    signIn.mockReturnValue(new Promise((done) => (resolve = done)));
    return resolve;
  }

  beforeEach(() => {
    signIn.mockReset();
    signIn.mockResolvedValue({ error: null });
    assign.mockReset();
    vi.stubGlobal("location", { href: "http://localhost:3000/auth/login", assign });
  });

  it("should let the user fill the form and sign in at first", () => {
    const wrapper = render();

    expect(getByLabel(wrapper, "Email").attributes("disabled")).toBeUndefined();
    expect(getByLabel(wrapper, "Password").attributes("disabled")).toBeUndefined();
    expect(getButtonByText(wrapper, "Sign In").attributes("disabled")).toBeUndefined();
  });

  it("should sign in with the typed email and password", async () => {
    const wrapper = render();
    await fill(wrapper, "test@example.com", "password123");

    await submit(wrapper);

    expect(signIn).toHaveBeenCalledExactlyOnceWith({ email: "test@example.com", password: "password123" });
  });

  it("should stop the browser from submitting the form itself", async () => {
    const submitted = vi.fn();
    document.addEventListener("submit", (event) => submitted(event.defaultPrevented), { once: true });
    const wrapper = render();
    await fill(wrapper, "test@example.com", "password123");

    await submit(wrapper);

    expect(submitted).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("should navigate to the home page after a successful sign in", async () => {
    const wrapper = render();
    await fill(wrapper, "test@example.com", "password123");

    await submit(wrapper);

    expect(assign).toHaveBeenCalledExactlyOnceWith("/");
    expect(queryByRole(wrapper, "alert").exists()).toBe(false);
  });

  it("should show the error name and text when sign in fails", async () => {
    signIn.mockResolvedValue({ error: { name: "AuthApiError", message: "Invalid login credentials" } });
    const wrapper = render();
    await fill(wrapper, "test@example.com", "wrong");

    await submit(wrapper);

    expect(getByRole(wrapper, "alert").text()).toContain("AuthApiError");
    expect(getByRole(wrapper, "alert").text()).toContain("Invalid login credentials");
  });

  it("should not navigate when sign in fails", async () => {
    signIn.mockResolvedValue({ error: { name: "AuthApiError", message: "Invalid login credentials" } });
    const wrapper = render();
    await fill(wrapper, "test@example.com", "wrong");

    await submit(wrapper);

    expect(assign).not.toHaveBeenCalled();
  });

  it("should disable the button and the fields while sign in is pending", async () => {
    deferSignIn();
    const wrapper = render();
    await fill(wrapper, "test@example.com", "password123");

    await submit(wrapper);

    expect(getByLabel(wrapper, "Email").attributes("disabled")).toBeDefined();
    expect(getByLabel(wrapper, "Password").attributes("disabled")).toBeDefined();
    expect(getButtonByText(wrapper, "Sign In").attributes("disabled")).toBeDefined();
  });

  it.each([
    { result: "succeeds", error: null },
    { result: "fails", error: { name: "AuthApiError", message: "Invalid login credentials" } },
  ])("should enable the button and the fields again after sign in $result", async ({ error }) => {
    const resolveSignIn = deferSignIn();
    const wrapper = render();
    await fill(wrapper, "test@example.com", "password123");
    await submit(wrapper);

    resolveSignIn({ error });
    await flushPromises();

    expect(getByLabel(wrapper, "Email").attributes("disabled")).toBeUndefined();
    expect(getByLabel(wrapper, "Password").attributes("disabled")).toBeUndefined();
    expect(getButtonByText(wrapper, "Sign In").attributes("disabled")).toBeUndefined();
  });

  it.each([
    { empty: "the email is empty", email: "", password: "password123" },
    { empty: "the password is empty", email: "test@example.com", password: "" },
    { empty: "both fields are empty", email: "", password: "" },
  ])("should not sign in when $empty", async ({ email, password }) => {
    const wrapper = render();
    await fill(wrapper, email, password);

    await submit(wrapper);

    expect(signIn).not.toHaveBeenCalled();
  });
});
