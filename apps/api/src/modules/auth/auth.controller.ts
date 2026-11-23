import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import type { UsuarioAutenticado } from '@pedidos/shared';
import { Public, UsuarioAtual } from '../../common/decorators';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get('me')
  me(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return usuario;
  }
}
