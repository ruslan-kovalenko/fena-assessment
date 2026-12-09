import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { INestApplication } from "@nestjs/common";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./http/http-exception.filter";
import { AppValidationPipe } from "./http/validation.pipe";

export async function createApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, {
    logger: process.env.JEST_WORKER_ID ? false : ["error", "warn", "log"],
  });
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalPipes(new AppValidationPipe());
  app.enableCors({
    origin: "*",
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["content-type"],
  });
  return app;
}

async function bootstrap(): Promise<void> {
  const app = await createApp();
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`api listening on ${port}`);
}

if (require.main === module) {
  void bootstrap();
}
