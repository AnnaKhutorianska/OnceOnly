import {
  StandardSchemaValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import cookieParser from 'cookie-parser';

export type AppSetupOptions = {
  appUrl: string;
};

export const configureApp = (
  app: INestApplication,
  { appUrl }: AppSetupOptions,
) => {
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableCors({
    // An explicit origin, never `true`: with credentials, a reflected origin lets any site call the API as the user.
    origin: [appUrl],
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });
};
