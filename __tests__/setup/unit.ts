import { afterEach, vi } from "vitest";
import { cookieJar } from "@/__tests__/mocks/next-headers";

// Route handlers log timings and caught errors; keep test output readable
vi.spyOn(console, "log").mockImplementation(() => {});
vi.spyOn(console, "time").mockImplementation(() => {});
vi.spyOn(console, "timeEnd").mockImplementation(() => {});

afterEach(() => {
  cookieJar.clear();
});
