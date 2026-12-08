import { createServer } from "./http/server";

const port = Number(process.env.PORT ?? 3000);
createServer().listen(port, () => {
  console.log(`api listening on ${port}`);
});
