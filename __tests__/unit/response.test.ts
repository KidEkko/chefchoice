import { describe, expect, it } from "vitest";
import { GenericHandler } from "@/utils/api/response";
import { ApiError } from "@/utils/types/api";
import { ErrorMessages } from "@/serverConfig";

const req = () => new Request("http://localhost/api/test", { method: "POST" });

describe("GenericHandler", () => {
  it("returns the handler's data as JSON with a 200", async () => {
    const res = await GenericHandler(req(), (_req, resp) => resp.setData({ hello: "world" }), "test");
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/json");
    expect(await res.json()).toEqual({ hello: "world" });
  });

  it("returns an ApiError's status and message", async () => {
    const res = await GenericHandler(req(), () => {
      throw new ApiError("Nope", { status: 409, code: "TAKEN" });
    }, "test");
    expect(res.status).toBe(409);
    // The client (utils/api/request.ts) reads `message` from the body to show the user
    expect(await res.json()).toMatchObject({ message: "Nope", code: "TAKEN" });
  });

  it("defaults an ApiError without a status to 500", async () => {
    const res = await GenericHandler(req(), () => {
      throw new ApiError("Broken");
    }, "test");
    expect(res.status).toBe(500);
  });

  it("turns an unexpected error into a generic 500 without leaking details", async () => {
    const res = await GenericHandler(req(), async () => {
      throw new Error("connection string postgres://secret@host");
    }, "test");
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({ message: ErrorMessages.Server.GENERIC });
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("adds CDN cache headers when asked", async () => {
    const res = await GenericHandler(req(), (_req, resp) => {
      resp.cacheResponse(60);
      resp.setData([]);
    }, "test");
    expect(res.headers.get("CDN-Cache-Control")).toBe("max-age=60");
  });
});
