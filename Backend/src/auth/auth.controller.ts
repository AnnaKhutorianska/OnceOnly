import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';

import type { Env } from '../config/env.js';
import type { UserResponse } from '../users/user.response.js';
import { AUTH_COOKIE, authCookieOptions } from './auth-cookie.js';
import {
  loginSchema,
  registerSchema,
  type LoginBody,
  type RegisterBody,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './current-user.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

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

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: UserResponse) {
    return user;
  }

  // Unguarded so a user whose token already expired can still clear the cookie.
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE, authCookieOptions);
  }
}
