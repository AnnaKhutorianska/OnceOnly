import { Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';

import type { Env } from '../config/env.js';
import { AUTH_COOKIE, authCookieOptions } from './auth-cookie.js';
import {
  loginSchema,
  registerSchema,
  type LoginBody,
  type RegisterBody,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Post('register')
  register(@Body({ schema: registerSchema }) body: RegisterBody) {
    return this.auth.register(body);
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema }) body: LoginBody,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, token } = await this.auth.login(body);
    res.cookie(AUTH_COOKIE, token, {
      ...authCookieOptions,
      maxAge: this.config.get('JWT_EXPIRES_IN', { infer: true }) * 1000,
    });
    return user;
  }
}
