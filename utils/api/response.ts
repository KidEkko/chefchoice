import { ApiError } from "@/utils/types";
import { ErrorMessages } from "@/serverConfig";

export class ChefResponse {
  response: Response;
  data: any;
  status: number;

  constructor() {
    this.response = new Response();
    this.data = {};
    this.status = 200;
  }

  setData(data: any) {
    this.data = data;
  }

  setHeader(name: string, value: string) {
    this.response.headers.set(name, value);
  }

  // Use toBody since Error.message isn't enumerable. Prevents a drop on JSON.stringify(err)
  setError(err: ApiError) {
    this.setData(err.toBody());
    this.status = err.status || 500;
  }

  // Add common Verce caching headers when we want to cache a response
  cacheResponse(age: number) {
    this.setHeader("Vercel-CDN-Cache-Control", `max-age=${age}`);
    this.setHeader("CDN-Cache-Control", `max-age=${age}`);
    this.setHeader("Cache-Control", "max-age=10");
  }

  DataResponse() {
    // If we're returning Data, it's going to be in JSON format
    // A more detailed version would involve explicit functions to set what content type we're returning, but this website does not need it
    !!this.data && this.setHeader("Content-Type", "application/json"); 

    return new Response(JSON.stringify(this.data), {
      status: this.status,
      headers: this.response.headers,
    });
  }
}

type Handler = (req: Request, resp: ChefResponse) => void | Promise<void>;

export async function GenericHandler(req: Request, handler: Handler, process: string) {
  console.time(`${process}`);
  const Resp = new ChefResponse();

  try {
    await handler(req, Resp);
  } catch (err) {
    console.log(err);
    // ApiErrors carry a status and a user-facing message. Anything else becomes a
    // generic 500, so the client sees a failure and internal details aren't sent to it.
    Resp.setError(err instanceof ApiError ? err : new ApiError(ErrorMessages.Server.GENERIC, { status: 500 }));
  }

  // Track the runtime for troubleshooting if a query takes longer than it should
  console.timeEnd(`${process}`);
  return await Resp.DataResponse();
}
