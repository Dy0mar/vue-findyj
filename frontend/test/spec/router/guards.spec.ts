import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.hoisted(() => vi.fn());

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getSession } }),
}));

describe("navigation guards", () => {
  const signedIn = { data: { session: { access_token: "token" } }, error: null };
  const signedOut = { data: { session: null }, error: null };

  async function createAppRouter() {
    const { default: router } = await import("src/router");
    return router;
  }

  beforeEach(() => {
    vi.resetModules();
    getSession.mockReset();
  });

  it.each([
    { user: "a signed out user", answer: signedOut, url: "/", destination: "/auth/login", name: "auth:login" },
    { user: "a signed out user", answer: signedOut, url: "/auth", destination: "/auth/login", name: "auth:login" },
    {
      user: "a signed out user",
      answer: signedOut,
      url: "/auth/login",
      destination: "/auth/login",
      name: "auth:login",
    },
    { user: "a signed in user", answer: signedIn, url: "/", destination: "/", name: "vacancy:index" },
    { user: "a signed in user", answer: signedIn, url: "/auth", destination: "/", name: "vacancy:index" },
    { user: "a signed in user", answer: signedIn, url: "/auth/login", destination: "/", name: "vacancy:index" },
  ])("should take $user from $url to $destination", async ({ answer, url, destination, name }) => {
    getSession.mockResolvedValue(answer);
    const router = await createAppRouter();

    await router.push(url);

    expect(router.currentRoute.value.path).toBe(destination);
    expect(router.currentRoute.value.name).toBe(name);
  });

  it("should take the user to sign in when the session is gone by the next navigation", async () => {
    getSession.mockResolvedValue(signedIn);
    const router = await createAppRouter();
    await router.push("/");
    getSession.mockResolvedValue(signedOut);

    await router.push("/?status=applied");

    expect(router.currentRoute.value.path).toBe("/auth/login");
  });

  it("should take the user from the login page home once the session appears", async () => {
    getSession.mockResolvedValue(signedOut);
    const router = await createAppRouter();
    await router.push("/auth/login");
    getSession.mockResolvedValue(signedIn);

    await router.push("/auth/login?attempt=2");

    expect(router.currentRoute.value.fullPath).toBe("/");
  });

  it("should show the destination in the address bar of the browser", async () => {
    getSession.mockResolvedValue(signedOut);
    window.history.replaceState({}, "", "/");
    const router = await createAppRouter();

    await router.push("/");

    expect(window.location.pathname).toBe("/auth/login");
  });
});
