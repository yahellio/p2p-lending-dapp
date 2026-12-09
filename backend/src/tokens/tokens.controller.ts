import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { TokensService } from './tokens.service.js';

@Public()
@Controller('tokens')
export class TokensController {
  constructor(private readonly tokens: TokensService) {}

  @Get()
  findAll() {
    return this.tokens.findListed();
  }
}
