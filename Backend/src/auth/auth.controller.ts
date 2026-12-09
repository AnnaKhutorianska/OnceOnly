import { Body, Controller, Post } from '@nestjs/common';

import { registerSchema, type RegisterBody } from './auth.schemas.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body({ schema: registerSchema }) body: RegisterBody) {
    return this.auth.register(body);
  }
}
